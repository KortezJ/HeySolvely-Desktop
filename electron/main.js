import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildOverlayPrompt, isOverlayResponseStyle, MAX_CUSTOM_INSTRUCTIONS_CHARS } from './overlayPrompts.js';
import { createDesktopAuthPkcePair, parseDesktopAuthCode } from './authHandoff.js';
import { generateOverlayAnswer } from './geminiOverlay.js';
import { AssistantSessionManager } from './sessionManager.js';
import { ActiveRequestRegistry } from './aiRequestRegistry.js';
import {
  normalizeScreenIndex,
  resolveDesktopAudio,
  selectScreenSource,
} from './capturePolicy.js';
import {
  RELAUNCH_EXIT_CODE,
  needsRestart,
  resolveWindowChrome,
  shouldHideWindowChrome,
} from './visibilityPolicy.js';
import {
  SESSION_COMMANDS,
  SESSION_EVENTS,
} from '../shared/sessionProtocol.js';
import { isTranscriptionLanguage } from '../shared/transcriptionLanguages.js';
import { compareVersions, releaseVersion } from '../shared/appVersion.js';
import { isResponseLanguage } from '../shared/responseLanguages.js';
import {
  checkForUpdates,
  downloadUpdate,
  installUpdate,
} from './updateManager.js';

const require = createRequire(import.meta.url);
const {
  app,
  BrowserWindow,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  screen,
  session,
  shell,
  Tray,
} = require('electron');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadLocalEnv() {
  for (const envName of ['.env.local', '.env']) {
    const envPath = path.join(__dirname, '..', envName);
    try {
      const contents = fs.readFileSync(envPath, 'utf8');
      for (const rawLine of contents.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const equals = line.indexOf('=');
        if (equals <= 0) continue;
        const key = line.slice(0, equals).trim();
        let value = line.slice(equals + 1).trim();
        if (
          value.length >= 2 &&
          ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'")))
        ) {
          value = value.slice(1, -1);
        }
        if (key && !process.env[key]) process.env[key] = value;
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn(`[env] Could not load local ${envName}:`, error?.message || error);
      }
    }
  }
}

loadLocalEnv();

// Launch-time preferences have to be read before app.whenReady(). Hardware
// acceleration can only be changed before the app starts, so toggling it uses
// the same restart prompt as the launch-time window chrome.
const initialSettings = loadSettingsPreference();
let responsePreferences = normalizeResponsePreferences(initialSettings.responsePreferences);
let hardwareAcceleration = initialSettings.hardwareAcceleration !== false;
let appliedHardwareAcceleration = hardwareAcceleration;
let transcriptionLanguage = isTranscriptionLanguage(initialSettings.transcriptionLanguage)
  ? initialSettings.transcriptionLanguage
  : null;
if (!hardwareAcceleration) {
  app.disableHardwareAcceleration();
}

// These switches are useful as a manual fallback for GPU troubleshooting, but
// some Windows Electron runtimes crash before the first window when they are
// enabled by default. Opt in only when explicitly requested.
if (process.env.ELECTRON_DISABLE_GPU === '1') {
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-gpu-compositing');
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.quit();

const DESKTOP_AUTH_PROTOCOLS = new Set(['heysolvely:', 'heysolvely-dev:']);
const DEFAULT_AUTH_WEB_URL = 'https://www.heysolvely.com/desktop-auth';
// Local auth pages are allowed only for the Vite development ports used by the
// website and local auth pages. Packaged builds still fall back to the production
// auth page unless an explicitly configured HTTPS HeySolvely URL is supplied.
const LOCAL_AUTH_WEB_HOSTS = new Set([
  'localhost:5173',
  'localhost:5174',
  'localhost:5175',
  'localhost:5176',
  '127.0.0.1:5173',
  '127.0.0.1:5174',
  '127.0.0.1:5175',
  '127.0.0.1:5176',
]);
// Auth bypass is opt-in for local debugging only. Never enable it in packaged builds.
const AUTH_BYPASS_ENABLED = process.env.ELECTRON_AUTH_BYPASS === '1' && !app.isPackaged;

const devServerUrl = process.env.VITE_DEV_SERVER_URL;
const OVERLAY_MIN_REQUEST_GAP_MS = 750;
const OVERLAY_MAX_REQUESTS_PER_MINUTE = 120;
const AUTO_SCAN_MIN_REQUEST_GAP_MS = 5_000;
const AUTO_SCAN_MAX_REQUESTS_PER_HOUR = 60;
const MAX_ASSISTANT_TEXT_CHARS = 250_000;
const MAX_ASSISTANT_IMAGE_CHARS = 12_000_000;

const overlayRequestState = new Map();
let pendingUpdateManifest = null;
let downloadedUpdate = null;

function updateContext() {
  let executablePath = process.execPath;
  try {
    executablePath = app.getPath('exe');
  } catch {
    // Electron exposes the executable path after startup on supported builds;
    // process.execPath remains a safe fallback for development diagnostics.
  }
  return {
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    tempDirectory: app.getPath('temp'),
    executablePath,
  };
}

async function stageUpdateInBackground() {
  if (!app.isPackaged || process.platform !== 'win32' || downloadedUpdate) return;
  try {
    const result = await checkForUpdates(updateContext());
    if (!result.ok || !result.available || !result.canInstall) return;
    pendingUpdateManifest = result.manifest;
    downloadedUpdate = await downloadUpdate({
      manifest: result.manifest,
      tempDirectory: app.getPath('temp'),
    });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:update-ready', { version: downloadedUpdate.version });
    }
  } catch (error) {
    console.warn('[update] Background update check failed:', error?.message || error);
  }
}

if (hasSingleInstanceLock) {
  app.on('second-instance', (_event, commandLine) => {
    const deepLink = commandLine.find((argument) => isDesktopAuthUrl(argument));
    if (deepLink) handleDesktopAuthDeepLink(deepLink);
    showMainWindow();
  });
}

app.on('open-url', (event, url) => {
  event.preventDefault();
  handleDesktopAuthDeepLink(url);
});

function enforceOverlayRequestLimit(senderId, isAutoScan) {
  const key = String(senderId ?? 'unknown');
  const now = Date.now();
  const state = overlayRequestState.get(key) || {
    lastRequestAt: 0,
    requestTimestamps: [],
    autoScanTimestamps: [],
  };

  state.requestTimestamps = state.requestTimestamps.filter((timestamp) => now - timestamp < 60_000);
  state.autoScanTimestamps = state.autoScanTimestamps.filter((timestamp) => now - timestamp < 3_600_000);

  if (now - state.lastRequestAt < OVERLAY_MIN_REQUEST_GAP_MS) {
    throw new Error('Please wait a moment before sending another AI request.');
  }
  if (state.requestTimestamps.length >= OVERLAY_MAX_REQUESTS_PER_MINUTE) {
    throw new Error('AI request limit reached for this app session.');
  }
  if (isAutoScan && state.autoScanTimestamps.length >= AUTO_SCAN_MAX_REQUESTS_PER_HOUR) {
    throw new Error('Auto answer scan reached its hourly safety limit.');
  }
  if (
    isAutoScan &&
    state.autoScanTimestamps.some((timestamp) => now - timestamp < AUTO_SCAN_MIN_REQUEST_GAP_MS)
  ) {
    throw new Error('Auto answer scan is checking too frequently.');
  }

  state.lastRequestAt = now;
  state.requestTimestamps.push(now);
  if (isAutoScan) state.autoScanTimestamps.push(now);
  overlayRequestState.set(key, state);
}

// Minimum time the splash stays up, even if the app is ready sooner — a splash
// that flashes for 200ms reads as a glitch.
const MIN_SPLASH_MS = 2200;
const SPLASH_FADE_MS = 300;

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {BrowserWindow | null} */
let overlayWindow = null;
/** @type {ReturnType<typeof normalizeDesktopAuthSession> | null} */
let desktopAuthSession = null;
/** @type {ReturnType<typeof normalizeDesktopAuthSession> | null} */
let pendingDesktopAuthSession = null;
let pendingDesktopAuthCode = null;
let pendingDesktopAuthVerifier = null;
let pendingDesktopAuthChallenge = null;
let desktopSupabaseConfig = null;
let desktopAuthExchangeInFlight = false;
let restarting = false;
let relaunching = false;
let allowOverlayHardClose = false;
let stealthModeEnabled = true;
let appliedHideFromSystem = false;
let restartRequired = false;
// The tray icon is the recovery path when the window is hidden from the
// taskbar and Alt-Tab. If it cannot be created, window hiding is disabled.
let trayAvailable = false;
let selectedScreenIndex = 0;
const assistantSessionManager = new AssistantSessionManager();
const activeAiRequests = new ActiveRequestRegistry();

function applyContentProtection(win, enabled) {
  if (!win || win.isDestroyed()) return;
  try {
    win.setContentProtection(Boolean(enabled));
  } catch (err) {
    console.warn('[overlay] Failed to apply setContentProtection:', err?.message || err);
  }
}

function currentVisibilityState() {
  return {
    undetectable: stealthModeEnabled,
    hiddenFromSystemUi: shouldHideWindowChrome({
      undetectable: stealthModeEnabled,
      trayAvailable,
    }),
    trayAvailable,
    restartRequired,
  };
}

function broadcastVisibilityState() {
  const state = currentVisibilityState();
  for (const win of [mainWindow, overlayWindow]) {
    if (!win || win.isDestroyed()) continue;
    try {
      win.webContents.send('privacy:visibility-changed', state);
    } catch (error) {
      console.warn('[privacy] Could not broadcast visibility state:', error?.message || error);
    }
  }
}

function refreshVisibilityState({ broadcast = true } = {}) {
  const nextHideFromSystem = shouldHideWindowChrome({
    undetectable: stealthModeEnabled,
    trayAvailable,
  });
  // Both window chrome and hardware acceleration are fixed for the lifetime
  // of this process, so they share one restart prompt.
  restartRequired = needsRestart({
    appliedHiddenChrome: appliedHideFromSystem,
    hiddenChrome: nextHideFromSystem,
    appliedHardwareAcceleration,
    hardwareAcceleration,
  });
  if (broadcast) broadcastVisibilityState();
  return currentVisibilityState();
}

function setStealthMode(enabled) {
  const next = Boolean(enabled);
  const changed = next !== stealthModeEnabled;
  stealthModeEnabled = next;
  if (changed) savePrivacyPreference();
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    applyContentProtection(overlayWindow, stealthModeEnabled);
    overlayWindow.webContents.send('privacy:sync-from-main', stealthModeEnabled);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('privacy:sync-from-main', stealthModeEnabled);
    mainWindow.webContents.send('overlay:protection-changed', stealthModeEnabled);
  }
  refreshVisibilityState();
}

function getPrivacyPreferencePath() {
  try {
    return path.join(app.getPath('userData'), 'heysolvely-privacy.json');
  } catch {
    return path.join(__dirname, '..', 'heysolvely-privacy.json');
  }
}

function loadSavedPrivacyPreference() {
  try {
    const filePath = getPrivacyPreferencePath();
    if (!fs.existsSync(filePath)) return;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (typeof data?.undetectable === 'boolean') {
      stealthModeEnabled = data.undetectable;
    }
  } catch (err) {
    console.error('[privacy] Failed to load screen-share protection:', err);
  }
}

function savePrivacyPreference() {
  try {
    const filePath = getPrivacyPreferencePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(
      filePath,
      JSON.stringify({ undetectable: stealthModeEnabled }, null, 2),
      'utf8',
    );
  } catch (err) {
    console.error('[privacy] Failed to save screen-share protection:', err);
  }
}

function getSettingsPreferencePath() {
  try {
    return path.join(app.getPath('userData'), 'heysolvely-settings.json');
  } catch {
    return path.join(__dirname, '..', 'heysolvely-settings.json');
  }
}

function loadSettingsPreference() {
  try {
    const filePath = getSettingsPreferencePath();
    if (!fs.existsSync(filePath)) return {};
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch (err) {
    console.error('[settings] Failed to load preferences:', err);
    return {};
  }
}

function saveSettingsPreference(patch = {}) {
  try {
    const filePath = getSettingsPreferencePath();
    const current = loadSettingsPreference();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify({ ...current, ...patch }, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('[settings] Failed to save preferences:', err);
    return false;
  }
}

function normalizeResponsePreferences(values) {
  const preferences = {};
  if (isOverlayResponseStyle(values?.responseStyle)) {
    preferences.responseStyle = values.responseStyle;
  }
  if (typeof values?.customInstructions === 'string') {
    preferences.customInstructions = values.customInstructions.slice(0, MAX_CUSTOM_INSTRUCTIONS_CHARS);
  }
  if (isResponseLanguage(values?.responseLanguage)) {
    preferences.responseLanguage = values.responseLanguage;
  }
  return preferences;
}

function assistantSnapshot() {
  return assistantSessionManager.getSnapshot();
}

function sendToAssistantWindows(channel, payload) {
  for (const win of [mainWindow, overlayWindow]) {
    if (!win || win.isDestroyed()) continue;
    try {
      win.webContents.send(channel, payload);
    } catch (error) {
      console.warn(`[assistant] Could not send ${channel}:`, error?.message || error);
    }
  }
}

function broadcastAssistantState() {
  sendToAssistantWindows(SESSION_EVENTS.STATE, assistantSnapshot());
}

function emitAssistantEvent(channel, payload = {}) {
  sendToAssistantWindows(channel, {
    ...payload,
    snapshot: assistantSnapshot(),
  });
  broadcastAssistantState();
}

function isAssistantWindow(sender) {
  const senderWindow = BrowserWindow.fromWebContents(sender);
  return senderWindow === mainWindow || senderWindow === overlayWindow;
}

function ensureAssistantSession(options = {}) {
  const current = assistantSnapshot();
  if (['active', 'capturing', 'thinking', 'responding'].includes(current.status)) {
    broadcastAssistantState();
    return current;
  }

  const started = assistantSessionManager.start({
    clientSessionId: typeof options.clientSessionId === 'string'
      ? options.clientSessionId
      : null,
    sessionId: typeof options.sessionId === 'string'
      ? options.sessionId
      : null,
    title: typeof options.title === 'string' ? options.title : null,
  });
  emitAssistantEvent(SESSION_EVENTS.STARTED, { phase: 'starting' });

  let active = started;
  if (active.status === 'starting') {
    active = assistantSessionManager.activate();
    emitAssistantEvent(SESSION_EVENTS.STARTED, { phase: 'active' });
  }
  return active;
}

function transitionAssistant(nextStatus, patch = {}) {
  try {
    const snapshot = assistantSessionManager.transition(nextStatus, patch);
    broadcastAssistantState();
    return snapshot;
  } catch (error) {
    console.warn(`[assistant] ${error?.message || error}`);
    return assistantSnapshot();
  }
}

function stopAssistantSession(error = null) {
  for (const [requestId, request] of activeAiRequests) {
    request.controller.abort();
    activeAiRequests.delete(requestId);
  }
  const snapshot = assistantSessionManager.stop({ error });
  emitAssistantEvent(error ? SESSION_EVENTS.ERROR : SESSION_EVENTS.STOPPED, {
    error: error ? String(error) : undefined,
  });
  return snapshot;
}

function clampOverlayBounds(win, x, y, width = win.getSize()[0], height = win.getSize()[1]) {
  const displays = screen.getAllDisplays();
  const display = displays.find((candidate) => {
    const area = candidate.workArea;
    return x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;
  }) || screen.getDisplayNearestPoint({ x, y });
  const area = display.workArea;
  const maxX = area.x + Math.max(0, area.width - width);
  const maxY = area.y + Math.max(0, area.height - height);
  return {
    x: Math.min(Math.max(Math.round(x), area.x), maxX),
    y: Math.min(Math.max(Math.round(y), area.y), maxY),
  };
}

function showOverlayWindow() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return false;
  applyContentProtection(overlayWindow, stealthModeEnabled);
  overlayWindow.show();
  overlayWindow.focus();
  overlayWindow.webContents.send('overlay-visible');
  sendSessionToOverlay();
  broadcastAssistantState();
  return true;
}

function hideOverlayWindow() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return false;
  overlayWindow.hide();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  return true;
}

/** @type {{ source: string, deviceId?: string }} */
let lectureAudioSource = ['system', 'microphone'].includes(initialSettings.lectureAudioSource)
  ? initialSettings.lectureAudioSource
  : null;

const DEFAULT_OVERLAY_KEYBINDS = {
  toggleOverlay: 'CommandOrControl+Shift+Space',
  askAi: 'CommandOrControl+Enter',
  clearChat: 'CommandOrControl+R',
  scrollUp: 'CommandOrControl+Shift+Up',
  scrollDown: 'CommandOrControl+Shift+Down',
  moveUp: 'CommandOrControl+Up',
  moveDown: 'CommandOrControl+Down',
  moveLeft: 'CommandOrControl+Left',
  moveRight: 'CommandOrControl+Right',
};

let activeKeybinds = { ...DEFAULT_OVERLAY_KEYBINDS };
let tray = null;
let quitting = false;

function isDesktopAuthUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    return DESKTOP_AUTH_PROTOCOLS.has(new URL(value).protocol);
  } catch {
    return false;
  }
}

function normalizeDesktopAuthSession(rawSession) {
  if (!rawSession || typeof rawSession !== 'object') return null;

  const accessToken = String(rawSession.access_token || rawSession.accessToken || '').trim();
  const refreshToken = String(rawSession.refresh_token || rawSession.refreshToken || '').trim();
  if (!accessToken || !refreshToken) return null;

  const expiresIn = Number(rawSession.expires_in);
  const expiresAt = Number(rawSession.expires_at);
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: String(rawSession.token_type || 'bearer'),
    ...(Number.isFinite(expiresIn) ? { expires_in: expiresIn } : {}),
    ...(Number.isFinite(expiresAt) ? { expires_at: expiresAt } : {}),
    user: rawSession.user && typeof rawSession.user === 'object'
      ? {
          id: typeof rawSession.user.id === 'string' ? rawSession.user.id : undefined,
          email: typeof rawSession.user.email === 'string' ? rawSession.user.email : undefined,
        }
      : undefined,
  };
}

function normalizeSupabaseConfig(rawConfig) {
  if (!rawConfig || typeof rawConfig !== 'object') return null;
  try {
    const url = new URL(String(rawConfig.url || ''));
    const publishableKey = String(rawConfig.publishableKey || '').trim();
    const allowedHost = url.hostname.endsWith('.supabase.co')
      || ['localhost', '127.0.0.1'].includes(url.hostname);
    if (!['https:', 'http:'].includes(url.protocol) || !allowedHost || publishableKey.length < 20) return null;
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return null;
    return { url: url.origin, publishableKey };
  } catch {
    return null;
  }
}

async function exchangePendingDesktopAuthCode() {
  if (desktopAuthExchangeInFlight || !pendingDesktopAuthCode || !pendingDesktopAuthVerifier || !desktopSupabaseConfig) return false;
  desktopAuthExchangeInFlight = true;
  const code = pendingDesktopAuthCode;
  const verifier = pendingDesktopAuthVerifier;
  try {
    const response = await net.fetch(`${desktopSupabaseConfig.url}/functions/v1/desktop-auth-handoff`, {
      method: 'POST',
      headers: {
        apikey: desktopSupabaseConfig.publishableKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'exchange', code, verifier }),
    });
    const payload = await response.json().catch(() => null);
    const nextSession = response.ok ? normalizeDesktopAuthSession(payload?.session) : null;
    if (!nextSession) {
      pendingDesktopAuthCode = null;
      pendingDesktopAuthVerifier = null;
      pendingDesktopAuthChallenge = null;
      console.warn('[auth] Secure desktop sign-in could not be completed.', response.status || 'invalid_handoff');
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('auth:deep-link-error');
      return false;
    }

    pendingDesktopAuthCode = null;
    pendingDesktopAuthVerifier = null;
    pendingDesktopAuthChallenge = null;
    desktopAuthSession = nextSession;
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isLoading()) {
      mainWindow.webContents.send('auth:deep-link', nextSession);
    } else {
      pendingDesktopAuthSession = nextSession;
    }
    sendSessionToOverlay();
    if (app.isReady()) showMainWindow();
    return true;
  } catch (error) {
    console.warn('[auth] Secure desktop sign-in request failed.', error?.name || 'network_error');
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('auth:deep-link-error');
    return false;
  } finally {
    desktopAuthExchangeInFlight = false;
  }
}

function sendSessionToOverlay() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  if (desktopAuthSession) {
    overlayWindow.webContents.send('auth:session', desktopAuthSession);
  } else {
    overlayWindow.webContents.send('auth:signed-out');
  }
}

function handleDesktopAuthDeepLink(rawUrl) {
  const handoffCode = parseDesktopAuthCode(rawUrl);
  if (!handoffCode) {
    console.warn('[auth] Ignored an invalid desktop auth link.');
    return false;
  }

  pendingDesktopAuthCode = handoffCode;
  void exchangePendingDesktopAuthCode();
  if (app.isReady()) showMainWindow();
  return true;
}

function registerDesktopAuthProtocols() {
  for (const protocol of ['heysolvely', 'heysolvely-dev']) {
    try {
      if (process.defaultApp && process.argv[1]) {
        app.setAsDefaultProtocolClient(protocol, process.execPath, [path.resolve(process.argv[1])]);
      } else {
        app.setAsDefaultProtocolClient(protocol);
      }
    } catch (error) {
      console.warn(`[auth] Could not register ${protocol}://:`, error?.message || error);
    }
  }
}

function normalizeAuthProvider(provider) {
  return provider === 'apple' ? 'apple' : 'google';
}

function buildAuthWebUrl(view = 'sign-in', provider = 'google', codeChallenge = '') {
  const configuredEnvValue = String(process.env.VITE_AUTH_WEB_URL || '').trim();
  const configuredValue = configuredEnvValue || DEFAULT_AUTH_WEB_URL;
  const isLocalConfiguredUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(configuredValue);
  const isDesktopRendererTarget = (() => {
    if (!devServerUrl || !isLocalConfiguredUrl) return false;
    try {
      return new URL(configuredValue).origin === new URL(devServerUrl).origin;
    } catch {
      return false;
    }
  })();
  // Packaged builds must never send users to a local Vite server that may not
  // be running. A local auth URL that points at the desktop renderer itself is
  // also invalid, because it would load the desktop dashboard in the browser.
  const configured = isLocalConfiguredUrl && (app.isPackaged || isDesktopRendererTarget)
    ? DEFAULT_AUTH_WEB_URL
    : configuredValue;
  let url;
  try {
    url = new URL(configured);
  } catch {
    url = new URL(DEFAULT_AUTH_WEB_URL);
  }

  const allowedProductionHost = url.hostname === 'www.heysolvely.com'
    || url.hostname === 'heysolvely.com'
    || url.hostname.endsWith('.vercel.app');
  const allowed = url.protocol === 'https:'
    && allowedProductionHost
    || url.protocol === 'http:' && LOCAL_AUTH_WEB_HOSTS.has(url.host);
  if (!allowed) url = new URL(DEFAULT_AUTH_WEB_URL);
  if (!url.pathname || url.pathname === '/') url.pathname = '/desktop-auth';

  url.searchParams.set('product', 'heysolvely');
  url.searchParams.set('protocol', url.protocol === 'http:' ? 'heysolvely-dev' : 'heysolvely');
  url.searchParams.set('provider', normalizeAuthProvider(provider));
  if (codeChallenge) url.searchParams.set('code_challenge', codeChallenge);
  else url.searchParams.delete('code_challenge');
  if (view === 'sign-up') url.searchParams.set('view', 'sign-up');
  else url.searchParams.delete('view');
  return url.toString();
}

function normalizeElectronAccelerator(accelerator) {
  if (typeof accelerator !== 'string') return accelerator;
  return accelerator
    .replace(/ArrowUp/g, 'Up')
    .replace(/ArrowDown/g, 'Down')
    .replace(/ArrowLeft/g, 'Left')
    .replace(/ArrowRight/g, 'Right');
}

function getKeybindsFilePath() {
  try {
    return path.join(app.getPath('userData'), 'heysolvely-keybinds.json');
  } catch {
    return path.join(__dirname, '..', 'heysolvely-keybinds.json');
  }
}

function loadSavedKeybinds() {
  try {
    const filePath = getKeybindsFilePath();
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      activeKeybinds = { ...DEFAULT_OVERLAY_KEYBINDS, ...data };
    }
  } catch (err) {
    console.error('[keybinds] Failed to load keybinds:', err);
  }
}

function saveKeybindsToFile(binds) {
  try {
    activeKeybinds = { ...DEFAULT_OVERLAY_KEYBINDS, ...binds };
    const filePath = getKeybindsFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(activeKeybinds, null, 2), 'utf8');
  } catch (err) {
    console.error('[keybinds] Failed to save keybinds:', err);
  }
}

function toggleOverlayVisibility() {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    ensureAssistantSession();
    createOverlayWindow({ undetectable: stealthModeEnabled });
    return;
  }
  if (overlayWindow.isVisible()) {
    hideOverlayWindow();
  } else {
    showOverlayWindow();
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    void boot();
    return;
  }
  // With the taskbar entry removed the tray is the way back, so make sure a
  // minimized window is actually restored instead of merely focused.
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function updateTrayMenu() {
  if (!tray) return;
  tray.setToolTip('HeySolvely');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open HeySolvely', click: showMainWindow },
      { type: 'separator' },
      {
        label: 'Quit HeySolvely',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function createTray() {
  if (tray && !tray.isDestroyed()) return true;
  let created = null;
  try {
    const iconPath = path.join(__dirname, 'assets', 'heysolvely-mark.png');
    const sourceIcon = nativeImage.createFromPath(iconPath);
    if (sourceIcon.isEmpty()) {
      console.warn('[tray] Tray icon asset is missing; keeping the window in the taskbar.');
      return false;
    }
    created = new Tray(sourceIcon.resize({ width: 16, height: 16 }));
    tray = created;
    tray.on('double-click', showMainWindow);
    updateTrayMenu();
    return true;
  } catch (error) {
    console.warn('[tray] System tray is unavailable:', error?.message || error);
    if (created && !created.isDestroyed()) created.destroy();
    tray = null;
    return false;
  }
}

function registerGlobalKeybinds() {
  try {
    globalShortcut.unregisterAll();
    const toggleAcc = normalizeElectronAccelerator(activeKeybinds.toggleOverlay);
    if (toggleAcc && typeof toggleAcc === 'string') {
      const registered = globalShortcut.register(toggleAcc, () => {
        toggleOverlayVisibility();
      });
      if (!registered) {
        console.warn('[keybinds] Failed to register global shortcut:', toggleAcc);
      }
    }

    const scrollUpAcc = normalizeElectronAccelerator(activeKeybinds.scrollUp);
    if (scrollUpAcc && typeof scrollUpAcc === 'string') {
      const registered = globalShortcut.register(scrollUpAcc, () => {
        if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
          overlayWindow.webContents.send('overlay:scroll', { direction: 'up', amount: 100 });
        }
      });
      if (!registered) {
        console.warn('[keybinds] Failed to register global shortcut for scrollUp:', scrollUpAcc);
      }
    }

    const scrollDownAcc = normalizeElectronAccelerator(activeKeybinds.scrollDown);
    if (scrollDownAcc && typeof scrollDownAcc === 'string') {
      const registered = globalShortcut.register(scrollDownAcc, () => {
        if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
          overlayWindow.webContents.send('overlay:scroll', { direction: 'down', amount: 100 });
        }
      });
      if (!registered) {
        console.warn('[keybinds] Failed to register global shortcut for scrollDown:', scrollDownAcc);
      }
    }
  } catch (err) {
    console.error('[keybinds] Error registering global shortcut:', err);
  }
}

function createSplash() {
  const splash = new BrowserWindow({
    width: 320,
    height: 400,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
  });

  splash.loadFile(path.join(__dirname, 'splash.html'));
  splash.once('ready-to-show', () => splash.show());
  return splash;
}

function createMainWindow({ hideFromSystem: hideChrome = false } = {}) {
  const chrome = resolveWindowChrome({
    platform: process.platform,
    hideFromSystem: hideChrome,
  });
  const win = new BrowserWindow({
    width: 960,
    height: 680,
    minWidth: 640,
    minHeight: 480,
    resizable: true,
    maximizable: true,
    minimizable: true,
    frame: false,
    title: 'HeySolvely',
    backgroundColor: '#0b0b0e',
    show: false,
    center: true,
    skipTaskbar: chrome.skipTaskbar,
    ...(chrome.type ? { type: chrome.type } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.removeMenu();
  // Any legacy window.open calls from the renderer must leave Electron too.
  // This keeps checkout, pricing, and account pages in the user's default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  win.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    win.hide();
  });

  return win;
}

function loadRenderer(win) {
  return devServerUrl
    ? win.loadURL(devServerUrl)
    : win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Puts the splash up, waits for the renderer and the minimum display time,
 * then fades the splash out and reveals the window. Used for both cold boot
 * and the in-app restart.
 *
 * @param {BrowserWindow} win
 * @param {Promise<unknown>} rendererReady resolves when the window can paint
 */
async function runSplashCycle(win, rendererReady) {
  const splash = createSplash();

  await Promise.all([rendererReady, wait(MIN_SPLASH_MS)]);

  // Any extra startup work (config load, auth check, migrations) goes here —
  // await it before the splash comes down.

  if (!splash.isDestroyed()) {
    await splash.webContents
      .executeJavaScript("document.getElementById('splash')?.classList.add('is-exiting');")
      .catch(() => {});
    await wait(SPLASH_FADE_MS);
  }

  if (!win.isDestroyed()) win.show();
  if (!splash.isDestroyed()) splash.destroy();
}

async function boot() {
  // A freshly created window applies the current preference, so any pending
  // "restart required" state is resolved by this launch. Without a working
  // tray icon the window stays in the taskbar so it cannot become unreachable.
  appliedHideFromSystem = shouldHideWindowChrome({
    undetectable: stealthModeEnabled,
    trayAvailable,
  });
  const win = createMainWindow({ hideFromSystem: appliedHideFromSystem });
  mainWindow = win;
  refreshVisibilityState();

  const ready = new Promise((resolve) => win.webContents.once('did-finish-load', resolve));
  loadRenderer(win);

  await runSplashCycle(win, ready);
  broadcastAssistantState();

  if (pendingDesktopAuthSession && !win.isDestroyed()) {
    const pendingSession = pendingDesktopAuthSession;
    pendingDesktopAuthSession = null;
    win.webContents.send('auth:deep-link', pendingSession);
  }
}

/**
 * Soft restart: hide the window, reload the renderer, and play the splash
 * again. Deliberately not a process relaunch — that would tear down the Vite
 * dev server this window is loaded from.
 */
async function restart() {
  const win = mainWindow;
  if (!win || win.isDestroyed() || restarting) return;

  restarting = true;
  try {
    // Listener has to be attached before the reload is kicked off.
    const ready = new Promise((resolve) => win.webContents.once('did-finish-load', resolve));
    win.hide();
    win.reload();
    await runSplashCycle(win, ready);
  } finally {
    restarting = false;
  }
}

ipcMain.handle('app:restart', () => restart());

ipcMain.handle('app:get-version', () => app.getVersion());

ipcMain.handle('app:update-check', async () => {
  if (downloadedUpdate) {
    return {
      ok: true,
      available: true,
      ready: true,
      canInstall: true,
      currentVersion: app.getVersion(),
      remoteVersion: downloadedUpdate.version,
      manifest: pendingUpdateManifest,
    };
  }
  const result = await checkForUpdates(updateContext());
  pendingUpdateManifest = result.ok && result.available ? result.manifest : null;
  downloadedUpdate = null;
  return result;
});

ipcMain.handle('app:update-download', async () => {
  if (downloadedUpdate) return downloadedUpdate;
  let manifest = pendingUpdateManifest;
  if (!manifest) {
    const check = await checkForUpdates(updateContext());
    if (!check.ok || !check.available) return check;
    if (!check.canInstall) {
      return { ...check, ok: false, error: 'Updates can only be installed from a packaged Windows build.' };
    }
    manifest = check.manifest;
    pendingUpdateManifest = manifest;
  }

  const context = updateContext();
  if (!context.isPackaged || context.platform !== 'win32') {
    return { ok: false, error: 'Updates can only be installed from a packaged Windows build.' };
  }

  try {
    downloadedUpdate = await downloadUpdate({
      manifest,
      tempDirectory: context.tempDirectory,
    });
    return downloadedUpdate;
  } catch (error) {
    downloadedUpdate = null;
    return {
      ok: false,
      error: error?.message || 'Could not download the update.',
    };
  }
});

ipcMain.handle('app:update-install', () => {
  const context = updateContext();
  const result = installUpdate({
    downloadedPath: downloadedUpdate?.path,
    targetPath: context.executablePath,
    isPackaged: context.isPackaged,
    platform: context.platform,
    pid: process.pid,
  });
  if (result.ok) {
    downloadedUpdate = null;
    pendingUpdateManifest = null;
    setTimeout(() => app.quit(), 120);
  }
  return result;
});

// Full process relaunch. Window chrome such as `type` and `skipTaskbar` is
// fixed at construction, so changes to it only apply on a clean start.
ipcMain.handle('app:relaunch', () => {
  if (relaunching) return { ok: false, error: 'A restart is already in progress.' };
  relaunching = true;

  // Give the invoke response time to reach the renderer before the process exits.
  setTimeout(() => {
    if (devServerUrl) {
      // scripts/dev.mjs watches for this code, respawns Electron, and keeps Vite alive.
      app.exit(RELAUNCH_EXIT_CODE);
      return;
    }
    app.relaunch();
    app.exit(0);
  }, 80);

  return { ok: true };
});

function loginItemOptions() {
  if (app.isPackaged) return {};
  // In development there is no packaged executable, so register Electron with
  // the project path instead of trying to point at electron.exe on its own.
  return { path: process.execPath, args: [app.getAppPath()] };
}

ipcMain.handle('settings:get-hardware-acceleration', () => ({
  ok: true,
  enabled: hardwareAcceleration,
  restartRequired,
}));

ipcMain.handle('settings:set-hardware-acceleration', (_e, enabled) => {
  hardwareAcceleration = Boolean(enabled);
  saveSettingsPreference({ hardwareAcceleration });
  return {
    ok: true,
    enabled: hardwareAcceleration,
    ...refreshVisibilityState(),
  };
});

ipcMain.handle('settings:get-auto-launch', () => {
  if (process.platform !== 'win32') {
    return { ok: false, enabled: false, error: 'Auto-launch is only supported on Windows.' };
  }
  try {
    return {
      ok: true,
      enabled: app.getLoginItemSettings(loginItemOptions()).openAtLogin,
    };
  } catch (error) {
    return {
      ok: false,
      enabled: false,
      error: error?.message || 'Could not read the startup setting.',
    };
  }
});

ipcMain.handle('settings:set-auto-launch', (_e, enabled) => {
  if (process.platform !== 'win32') {
    return { ok: false, enabled: false, error: 'Auto-launch is only supported on Windows.' };
  }
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      ...loginItemOptions(),
    });
    return {
      ok: true,
      enabled: app.getLoginItemSettings(loginItemOptions()).openAtLogin,
    };
  } catch (error) {
    return {
      ok: false,
      enabled: false,
      error: error?.message || 'Could not update the startup setting.',
    };
  }
});

// Window controls for the custom title bar.
ipcMain.on('window:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('window:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
ipcMain.on('window:set-dashboard-size-locked', (event, locked) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win !== mainWindow || typeof locked !== 'boolean' || win.isResizable() === !locked) return;

  if (locked) {
    if (win.isMaximized()) win.unmaximize();
    const bounds = win.getBounds();
    const { workArea } = screen.getDisplayMatching(bounds);
    const width = Math.min(960, workArea.width);
    const height = Math.min(636, workArea.height);
    win.setBounds({
      x: Math.max(workArea.x, Math.min(bounds.x, workArea.x + workArea.width - width)),
      y: Math.max(workArea.y, Math.min(bounds.y, workArea.y + workArea.height - height)),
      width,
      height,
    });
  }

  win.setResizable(!locked);
  win.setMaximizable(!locked);
  win.setFullScreenable(!locked);
});
ipcMain.on('window:toggle-maximize', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win?.isResizable()) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});

/**
 * Built study overlay (copied into this repo as overlay-src → study-overlay).
 * Not linked to any other project path.
 */
function studyOverlayPaths() {
  const root = path.join(__dirname, '..', 'study-overlay');
  const html = path.join(root, 'renderer', 'index.html');
  const preload = path.join(root, 'preload', 'index.cjs');
  return { html, preload, root };
}

/**
 * Frameless transparent always-on-top panel loading the local study-overlay build.
 *
 * @param {{ undetectable?: boolean }} [opts]
 */
function createOverlayWindow(opts = {}) {
  const paths = studyOverlayPaths();
  if (!fs.existsSync(paths.html) || !fs.existsSync(paths.preload)) {
    console.error(
      '[overlay] study-overlay build missing. Run: npm run build:overlay\nExpected:',
      paths.html,
    );
    return false;
  }

  if (typeof opts?.undetectable === 'boolean' && opts.undetectable !== stealthModeEnabled) {
    setStealthMode(opts.undetectable);
  }

  if (overlayWindow && !overlayWindow.isDestroyed()) {
    showOverlayWindow();
    return true;
  }

  const displays = screen.getAllDisplays();
  selectedScreenIndex = normalizeScreenIndex(selectedScreenIndex, displays.length);
  const display = displays[selectedScreenIndex] || screen.getPrimaryDisplay();
  const { workArea } = display;
  const overlayWidth = 460;
  const overlayHeight = 560;

  const win = new BrowserWindow({
    width: overlayWidth,
    height: overlayHeight,
    x: Math.round(workArea.x + workArea.width - overlayWidth - 20),
    y: Math.round(workArea.y + workArea.height - overlayHeight - 20),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
    acceptFirstMouse: true,
    resizable: true,
    movable: true,
    minWidth: 300,
    minHeight: 380,
    maxWidth: 700,
    maxHeight: 820,
    hasShadow: false,
    webPreferences: {
      preload: paths.preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  overlayWindow = win;
  allowOverlayHardClose = false;
  win.setAlwaysOnTop(true, 'screen-saver');
  try {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch {
    /* not supported on all platforms */
  }

  // Apply content protection immediately
  applyContentProtection(win, stealthModeEnabled);

  // When a window is hidden and reshown on Windows, DWM resets window display affinity.
  // Re-apply content protection on every show event to ensure it remains invisible to screenshares.
  win.on('show', () => {
    applyContentProtection(win, stealthModeEnabled);
  });

  win.on('close', (e) => {
    if (!allowOverlayHardClose) {
      e.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    if (overlayWindow === win) overlayWindow = null;
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  });

  win.on('blur', () => {
    if (win.isDestroyed()) return;
    if (!win.isAlwaysOnTop()) win.setAlwaysOnTop(true, 'screen-saver');
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void win.loadURL(pathToFileURL(paths.html).href);

  win.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
    applyContentProtection(win, stealthModeEnabled);
    win.show();
    win.focus();
    applyContentProtection(win, stealthModeEnabled);
    win.webContents.send('overlay-visible');
    sendSessionToOverlay();
    broadcastAssistantState();
  });

  return true;
}

function endOverlaySession() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  allowOverlayHardClose = true;
  overlayWindow.destroy();
  overlayWindow = null;
}

function registerAuthIpc() {
  ipcMain.handle('settings:check-for-updates', async () => {
    try {
      const response = await net.fetch('https://api.github.com/repos/KortezJ/HeySolvely-Desktop/releases/tags/latest', {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return { status: 'unavailable' };
      const version = releaseVersion(await response.json());
      const comparison = version ? compareVersions(version, app.getVersion()) : null;
      if (comparison === null) return { status: 'unavailable' };
      return { status: comparison > 0 ? 'available' : 'current', version };
    } catch {
      return { status: 'unavailable' };
    }
  });
  ipcMain.handle('settings:open-release', () => shell.openExternal('https://github.com/KortezJ/HeySolvely-Desktop/releases/tag/latest'));
  ipcMain.handle('auth:configure', (event, rawConfig) => {
    if (mainWindow && BrowserWindow.fromWebContents(event.sender) !== mainWindow) return false;
    desktopSupabaseConfig = normalizeSupabaseConfig(rawConfig);
    if (!desktopSupabaseConfig) return false;
    void exchangePendingDesktopAuthCode();
    return true;
  });

  ipcMain.handle('auth:open-web', async (_event, options = {}) => {
    const view = options?.view === 'sign-up' ? 'sign-up' : 'sign-in';
    const pkce = createDesktopAuthPkcePair();
    pendingDesktopAuthVerifier = pkce.verifier;
    pendingDesktopAuthChallenge = pkce.challenge;
    const url = buildAuthWebUrl(view, options?.provider, pendingDesktopAuthChallenge);
    await shell.openExternal(url);
    return { ok: true };
  });

  ipcMain.handle('auth:sync-session', (event, rawSession) => {
    if (mainWindow && BrowserWindow.fromWebContents(event.sender) !== mainWindow) {
      return { ok: false, error: 'Only the desktop shell can sync its auth session.' };
    }

    const nextSession = normalizeDesktopAuthSession(rawSession);
    desktopAuthSession = nextSession;
    if (nextSession) sendSessionToOverlay();
    else if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.webContents.send('auth:signed-out');
    return { ok: Boolean(nextSession) };
  });

  ipcMain.handle('auth:clear-session', (event) => {
    if (mainWindow && BrowserWindow.fromWebContents(event.sender) !== mainWindow) {
      return { ok: false, error: 'Only the desktop shell can clear its auth session.' };
    }

    desktopAuthSession = null;
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.webContents.send('auth:signed-out');
    return { ok: true };
  });

  ipcMain.on('auth:session-updated', (event, rawSession) => {
    if (!overlayWindow || BrowserWindow.fromWebContents(event.sender) !== overlayWindow) return;

    const nextSession = normalizeDesktopAuthSession(rawSession);
    desktopAuthSession = nextSession;
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (nextSession) mainWindow.webContents.send('auth:session-updated', nextSession);
      else mainWindow.webContents.send('auth:signed-out');
    }
  });

  ipcMain.handle('auth:get-session', (event) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender);
    if (senderWindow !== mainWindow && senderWindow !== overlayWindow) return null;
    return desktopAuthSession;
  });
}

function registerOverlayIpc() {
  ipcMain.handle('overlay:open', (_e, opts) => {
    const undetectable = typeof opts?.undetectable === 'boolean' ? opts.undetectable : stealthModeEnabled;
    ensureAssistantSession({
      clientSessionId: typeof opts?.resumeSessionId === 'string' ? opts.resumeSessionId : null,
      sessionId: typeof opts?.sessionId === 'string' ? opts.sessionId : null,
    });
    return {
      ok: createOverlayWindow({ undetectable }),
      error: undefined,
    };
  });

  ipcMain.handle('overlay:close', () => {
    hideOverlayWindow();
    return { ok: true };
  });

  // Study-overlay preload uses send('close-overlay')
  ipcMain.on('close-overlay', (event) => {
    if (!isAssistantWindow(event.sender)) return;
    hideOverlayWindow();
  });

  ipcMain.on(SESSION_COMMANDS.STOP, (event) => {
    if (!isAssistantWindow(event.sender)) return;
    stopAssistantSession();
  });

  ipcMain.on('set-detectable', (_e, detectable) => {
    setStealthMode(!detectable);
  });

  ipcMain.on('overlay:set-protection', (_e, enabled) => {
    setStealthMode(Boolean(enabled));
  });

  ipcMain.handle('overlay:get-protection', () => stealthModeEnabled);

  ipcMain.handle('privacy:setUndetectable', (_e, enabled) => {
    setStealthMode(Boolean(enabled));
    return { ok: true, ...currentVisibilityState() };
  });

  ipcMain.handle('privacy:getUndetectable', () => stealthModeEnabled);

  ipcMain.handle('privacy:get-visibility', () => currentVisibilityState());

  ipcMain.on('move-overlay-window', (e, payload) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win || win.isDestroyed()) return;
    const distance = Math.min(400, Math.max(1, Number(payload?.distance) || 40));
    const [x, y] = win.getPosition();
    let nextX = x;
    let nextY = y;
    switch (payload?.direction) {
      case 'left':
        nextX = x - distance;
        break;
      case 'right':
        nextX = x + distance;
        break;
      case 'up':
        nextY = y - distance;
        break;
      case 'down':
        nextY = y + distance;
        break;
      default:
        break;
    }
    const clamped = clampOverlayBounds(win, nextX, nextY);
    win.setPosition(clamped.x, clamped.y);
  });

  ipcMain.on('resize-overlay', (e, scale) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win || win.isDestroyed()) return;
    const s = typeof scale === 'number' && Number.isFinite(scale) ? Math.min(1.5, Math.max(0.65, scale)) : 1;
    const baseW = 460;
    const baseH = 560;
    const nextWidth = Math.round(baseW * s);
    const nextHeight = Math.round(baseH * s);
    const [x, y] = win.getPosition();
    win.setSize(nextWidth, nextHeight);
    const clamped = clampOverlayBounds(win, x, y, nextWidth, nextHeight);
    win.setPosition(clamped.x, clamped.y);
  });

  ipcMain.on('switch-screen', (e, screenIndex) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const displays = screen.getAllDisplays();
    if (!win || win.isDestroyed() || displays.length === 0) return;
    selectedScreenIndex = normalizeScreenIndex(screenIndex, displays.length);
    const display = displays[selectedScreenIndex];
    const [width, height] = win.getSize();
    const clamped = clampOverlayBounds(
      win,
      display.workArea.x + display.workArea.width - width - 20,
      display.workArea.y + display.workArea.height - height - 20,
      width,
      height,
    );
    win.setPosition(clamped.x, clamped.y);
  });

  ipcMain.handle('get-screen-count', () => screen.getAllDisplays().length);

  ipcMain.handle('keybinds:get', () => ({ ...activeKeybinds }));

  ipcMain.handle('keybinds:set', (_e, newBinds) => {
    if (newBinds && typeof newBinds === 'object') {
      saveKeybindsToFile(newBinds);
      registerGlobalKeybinds();
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.webContents.send('keybinds:updated', activeKeybinds);
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('keybinds:updated', activeKeybinds);
      }
    }
    return { ok: true, keybinds: activeKeybinds };
  });

  ipcMain.handle('keybinds:reset', () => {
    saveKeybindsToFile(DEFAULT_OVERLAY_KEYBINDS);
    registerGlobalKeybinds();
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.send('keybinds:updated', activeKeybinds);
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('keybinds:updated', activeKeybinds);
    }
    return { ok: true, keybinds: activeKeybinds };
  });

  ipcMain.handle('keybinds:setOverlayToggle', (_e, shortcut) => {
    if (typeof shortcut === 'string') {
      saveKeybindsToFile({ ...activeKeybinds, toggleOverlay: shortcut });
      registerGlobalKeybinds();
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.webContents.send('keybinds:updated', activeKeybinds);
      }
    }
    return { ok: true };
  });

  ipcMain.handle('overlay:getDevFlags', () => ({
    unlockPremium: process.env.ELECTRON_PREMIUM_UNLOCK === '1' && !app.isPackaged,
    bypassAuth: AUTH_BYPASS_ENABLED,
  }));

  ipcMain.handle('open:external', async (_e, url) => {
    if (typeof url === 'string' && (url.startsWith('https:') || url.startsWith('http:'))) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.on('open-external-url', async (_e, url) => {
    if (typeof url === 'string' && (url.startsWith('https:') || url.startsWith('http:'))) {
      try {
        await shell.openExternal(url);
      } catch (err) {
        console.warn('[open-external-url] Failed:', err);
      }
    }
  });

  ipcMain.handle('lectureAudio:getPrefs', (event) =>
    isAssistantWindow(event.sender) ? { source: lectureAudioSource } : null,
  );
  ipcMain.handle('settings:get-response-preferences', (event) =>
    mainWindow?.webContents === event.sender ? responsePreferences : null,
  );
  ipcMain.handle('settings:set-response-preferences', (event, values) => {
    const fromDashboard = mainWindow?.webContents === event.sender;
    if (!fromDashboard && overlayWindow?.webContents !== event.sender) return { ok: false };
    if (values?.responseLanguage !== undefined && !isResponseLanguage(values.responseLanguage)) {
      return { ok: false, error: 'Choose a supported response language.' };
    }
    const incoming = normalizeResponsePreferences(values);
    // The overlay can import its old local settings, but dashboard edits take precedence.
    const next = fromDashboard
      ? { ...responsePreferences, ...incoming }
      : { ...incoming, ...responsePreferences };
    if (Object.keys(next).some((key) => next[key] !== responsePreferences[key])) {
      if (!saveSettingsPreference({ responsePreferences: next })) {
        return { ok: false, error: 'Could not save response preferences.' };
      }
      responsePreferences = next;
    }
    return { ok: true };
  });
  ipcMain.handle('lectureAudio:getLanguage', (event) =>
    isAssistantWindow(event.sender) ? transcriptionLanguage : null,
  );
  ipcMain.handle('lectureAudio:setLanguage', (event, language) => {
    if (mainWindow?.webContents !== event.sender || !isTranscriptionLanguage(language)) return { ok: false };
    if (transcriptionLanguage === language) return { ok: true };
    if (!saveSettingsPreference({ transcriptionLanguage: language })) {
      return { ok: false, error: 'Could not save the transcript language.' };
    }
    transcriptionLanguage = language;
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.send('lectureAudio:languageChanged', language);
    }
    return { ok: true };
  });
  ipcMain.handle('lectureAudio:setPrefs', (event, prefs) => {
    const source = prefs?.source;
    if (!isAssistantWindow(event.sender) || !['system', 'microphone'].includes(source)) return { ok: false };
    if (lectureAudioSource === source) return { ok: true };
    if (!saveSettingsPreference({ lectureAudioSource: source })) {
      return { ok: false, error: 'Could not save the transcript audio source.' };
    }
    lectureAudioSource = source;
    sendToAssistantWindows('lectureAudio:sync-from-main', source);
    return { ok: true };
  });

  ipcMain.handle('capture-screen', async (_event, options = {}) => {
    const displays = screen.getAllDisplays();
    const requestedIndex = Number.isInteger(options?.screenIndex) ? options.screenIndex : selectedScreenIndex;
    const screenIndex = normalizeScreenIndex(requestedIndex, displays.length, selectedScreenIndex);
    const display = displays[screenIndex] || screen.getPrimaryDisplay();
    const previousStatus = assistantSnapshot().status;
    if (previousStatus === 'active') transitionAssistant('capturing');
    assistantSessionManager.recordUsage('screenCaptures');
    const shouldRestoreOverlay = Boolean(
      options?.excludeOverlay &&
      overlayWindow &&
      !overlayWindow.isDestroyed() &&
      overlayWindow.isVisible(),
    );

    if (shouldRestoreOverlay) {
      overlayWindow.hide();
      await new Promise((resolve) => setTimeout(resolve, 80));
    }

    try {
      const scaleFactor = Number(display.scaleFactor) || 1;
      const rawWidth = Math.max(1, Math.round(display.size.width * scaleFactor));
      const rawHeight = Math.max(1, Math.round(display.size.height * scaleFactor));
      // Keep the screen context detailed enough for on-screen assistance while avoiding
      // oversized base64 uploads that noticeably slow each AI response.
      const maxWidth = 1_920;
      const resizeFactor = Math.min(1, maxWidth / rawWidth);
      const thumbnailSize = {
        width: Math.max(1, Math.round(rawWidth * resizeFactor)),
        height: Math.max(1, Math.round(rawHeight * resizeFactor)),
      };

      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize,
        fetchWindowIcons: false,
      });
      const source = selectScreenSource(sources, display.id, screenIndex);

      if (!source?.thumbnail || source.thumbnail.isEmpty()) return null;
      const dataUrl = source.thumbnail.toDataURL();
      emitAssistantEvent(SESSION_EVENTS.SCREEN_CAPTURED, {
        screenIndex,
        excludedOverlay: Boolean(options?.excludeOverlay),
      });
      return dataUrl;
    } finally {
      if (shouldRestoreOverlay && overlayWindow && !overlayWindow.isDestroyed()) {
        if (typeof overlayWindow.showInactive === 'function') overlayWindow.showInactive();
        else overlayWindow.show();
      }
      if (previousStatus === 'active' && assistantSnapshot().status === 'capturing') {
        transitionAssistant('active');
      }
    }
  });

  const runAssistantAiRequest = async (event, request = {}, source = 'overlay') => {
    if (!isAssistantWindow(event.sender)) {
      return { ok: false, error: 'Unauthorized assistant request.', message: 'Unauthorized assistant request.' };
    }

    const requestId = typeof request?.requestId === 'string' && request.requestId.trim().length <= 120
      ? request.requestId.trim()
      : crypto.randomUUID();
    if (activeAiRequests.has(requestId)) {
      return { ok: false, duplicate: true, requestId, message: 'This AI request is already running.' };
    }

    try {
      enforceOverlayRequestLimit(event.sender.id, Boolean(request.autoScan));
    } catch (error) {
      const message = error?.message || 'AI request rate limit reached.';
      emitAssistantEvent(SESSION_EVENTS.ERROR, { requestId, error: message });
      return { ok: false, error: message, message, text: '', requestId };
    }

    const text = String(request.text || request.question || '').trim().slice(0, MAX_ASSISTANT_TEXT_CHARS);
    if (!text) {
      return { ok: false, error: 'An assistant question is required.', message: 'An assistant question is required.', requestId };
    }
    if (request.imageBase64 != null && (
      typeof request.imageBase64 !== 'string' ||
      request.imageBase64.length > MAX_ASSISTANT_IMAGE_CHARS
    )) {
      return { ok: false, error: 'The captured screen image is too large.', message: 'The captured screen image is too large.', requestId };
    }

    const accessToken = desktopAuthSession?.access_token;
    const publishableKey = typeof request.publishableKey === 'string' ? request.publishableKey.trim() : '';
    if (!accessToken || !publishableKey) {
      return { ok: false, error: 'Sign in to use HeySolvely.', message: 'Sign in to use HeySolvely.', requestId };
    }

    ensureAssistantSession({
      clientSessionId: typeof request.clientSessionId === 'string' ? request.clientSessionId : null,
      sessionId: typeof request.sessionId === 'string' ? request.sessionId : null,
    });
    assistantSessionManager.recordUsage('aiRequests');
    if (assistantSnapshot().status === 'active') transitionAssistant('thinking');
    assistantSessionManager.addMessage('user', text, { source, requestId });

    const controller = new AbortController();
    activeAiRequests.set(requestId, { controller, senderId: event.sender.id });
    emitAssistantEvent(SESSION_EVENTS.AI_STARTED, { requestId, source, text });

    const requestContext = Array.isArray(request.messages)
      ? request.messages.slice(-20).map((message) => `${message.role || 'user'}: ${String(message.content || '')}`).join('\n')
      : '';
    const preparedPrompt = buildOverlayPrompt({
      ...request,
      ...(source === 'overlay' ? responsePreferences : {}),
      responseLanguage: responsePreferences.responseLanguage ?? 'auto',
      text,
      transcriptData: [request.transcriptData, requestContext].filter(Boolean).join('\n').slice(-MAX_ASSISTANT_TEXT_CHARS),
    });
    if (process.env.DEBUG_OVERLAY_PROMPTS === '1') {
      console.debug('[assistant] prompt prepared', {
        mode: preparedPrompt.mode,
        hasImage: preparedPrompt.hasImage,
        hasTranscript: preparedPrompt.hasTranscript,
        source,
      });
    }

    let streamedText = '';
    try {
      const aiResult = await generateOverlayAnswer({
        accessToken,
        publishableKey,
        requestId,
        autoScan: Boolean(request.autoScan),
        feature: request.imageBase64 ? 'screen_help' : 'homework_help',
        system: preparedPrompt.system,
        user: preparedPrompt.user,
        imageBase64: request.imageBase64,
        thinkingLevel: request.thinkingLevel === 'medium' ? 'medium' : 'minimal',
        isAnswerOnly: Boolean(request.isAnswerOnly),
        responseStyle: preparedPrompt.responseStyle,
        fetchImpl: net.fetch.bind(net),
        signal: controller.signal,
        stream: true,
        onDelta: (delta) => {
          streamedText += delta;
          if (assistantSnapshot().status === 'thinking') transitionAssistant('responding');
          emitAssistantEvent(SESSION_EVENTS.AI_DELTA, { requestId, delta });
        },
      });

      const answer = aiResult.answer;
      const finalAnswer = String(answer || streamedText || '').trim();
      assistantSessionManager.addMessage('assistant', finalAnswer, {
        source,
        requestId,
        hasImage: Boolean(request.imageBase64),
      });
      emitAssistantEvent(SESSION_EVENTS.AI_RESPONSE, { requestId, answer: finalAnswer });
      if (assistantSnapshot().status === 'thinking') transitionAssistant('responding');
      if (assistantSnapshot().status === 'responding') transitionAssistant('active');
      emitAssistantEvent(SESSION_EVENTS.AI_COMPLETED, { requestId, ok: true });
      return { ok: true, answer: finalAnswer, requestId, usage: aiResult.usage };
    } catch (error) {
      const message = error?.message || 'The AI request failed.';
      const cancelled = /cancelled|canceled/i.test(message);
      console.error(`[${source}:askAI] Gemini request failed:`, message);
      if (assistantSnapshot().status !== 'stopped') {
        if (cancelled && ['thinking', 'responding'].includes(assistantSnapshot().status)) {
          transitionAssistant('active');
        } else {
          assistantSessionManager.markError(message);
          emitAssistantEvent(SESSION_EVENTS.ERROR, { requestId, error: message });
        }
      }
      return {
        ok: false,
        cancelled,
        error: message,
        message,
        text: '',
        requestId,
      };
    } finally {
      activeAiRequests.delete(requestId);
    }
  };

  ipcMain.handle('overlay:askAI', (event, request = {}) => runAssistantAiRequest(event, request, 'overlay'));

  ipcMain.on(SESSION_COMMANDS.CANCEL_AI, (event, request = {}) => {
    if (!isAssistantWindow(event.sender)) return;
    const requestId = typeof request?.requestId === 'string' ? request.requestId : null;
    if (!requestId) return;
    activeAiRequests.get(requestId)?.controller.abort();
  });

  ipcMain.handle(SESSION_COMMANDS.GET, (event) => {
    if (!isAssistantWindow(event.sender)) return null;
    return assistantSnapshot();
  });

  ipcMain.handle(SESSION_COMMANDS.START, (event, options = {}) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant session request.' };
    const snapshot = ensureAssistantSession(options);
    return { ok: true, snapshot };
  });

  ipcMain.handle(SESSION_COMMANDS.PAUSE, (event) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant session request.' };
    if (!['active', 'capturing', 'thinking', 'responding'].includes(assistantSnapshot().status)) {
      return { ok: false, error: 'The assistant session cannot be paused right now.', snapshot: assistantSnapshot() };
    }
    const snapshot = assistantSessionManager.pause();
    emitAssistantEvent(SESSION_EVENTS.PAUSED);
    return { ok: true, snapshot };
  });

  ipcMain.handle(SESSION_COMMANDS.RESUME, (event, options = {}) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant session request.' };
    const snapshot = ensureAssistantSession(options);
    const resumed = snapshot.status === 'active' ? snapshot : assistantSessionManager.resume();
    emitAssistantEvent(SESSION_EVENTS.RESUMED);
    return { ok: true, snapshot: resumed };
  });

  ipcMain.handle(SESSION_COMMANDS.STOP, (event) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant session request.' };
    return { ok: true, snapshot: stopAssistantSession() };
  });

  ipcMain.on(SESSION_COMMANDS.TRANSCRIPT, (event, payload = {}) => {
    if (!isAssistantWindow(event.sender)) return;
    const text = String(payload?.text || '').trim();
    if (!text) return;
    const snapshot = assistantSessionManager.appendTranscript(text, {
      time: typeof payload.time === 'string' ? payload.time : new Date().toISOString(),
      text,
      isFinal: payload.isFinal !== false,
    });
    emitAssistantEvent(SESSION_EVENTS.AUDIO_TRANSCRIPT, {
      text,
      isFinal: payload.isFinal !== false,
      snapshot,
    });
  });

  ipcMain.handle(SESSION_COMMANDS.CLEAR_CHAT, (event) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant session request.' };
    const snapshot = assistantSessionManager.clearMessages();
    broadcastAssistantState();
    return { ok: true, snapshot };
  });

  ipcMain.handle(SESSION_COMMANDS.ASK, (event, request = {}) => runAssistantAiRequest(event, {
    ...request,
    text: request.question || request.text,
    imageBase64: undefined,
    isAnswerOnly: false,
  }, 'dashboard'));

  ipcMain.handle(SESSION_COMMANDS.REGENERATE_SUMMARY, async (event, request = {}) => {
    const text = String(request?.transcript || '').trim();
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Unauthorized assistant request.' };
    if (!text) return { ok: false, error: 'There is no transcript to summarize.' };
    const result = await runAssistantAiRequest(event, {
      ...request,
      text: 'Create a concise summary with 3-5 key takeaways from this session.',
      transcriptData: text.slice(-MAX_ASSISTANT_TEXT_CHARS),
      imageBase64: undefined,
      isAnswerOnly: false,
      responseStyle: 'steps',
    }, 'dashboard');
    return result?.ok ? { ok: true, summary: result.answer, requestId: result.requestId } : result;
  });

  ipcMain.handle('lecture:ask', async () => ({
    ok: false,
    error: 'Lecture AI not wired yet.',
  }));

  ipcMain.handle('lecture:summarizeTranscript', async () => ({
    ok: false,
    summary: '',
  }));

  ipcMain.handle('overlay:get-session-active', () =>
    Boolean(overlayWindow && !overlayWindow.isDestroyed()),
  );

}

function registerDisplayMediaHandler() {
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    if (!request.audioRequested && !request.videoRequested) {
      callback(null);
      return;
    }

    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 1, height: 1 },
        fetchWindowIcons: false,
      });
      const source = sources[0];

      if (request.videoRequested && !source) {
        callback(null);
        return;
      }

      callback({
        ...(request.videoRequested && source ? { video: source } : {}),
        ...(resolveDesktopAudio({ requested: request.audioRequested, platform: process.platform })
          ? { audio: 'loopback' }
          : {}),
      });
    } catch (error) {
      console.warn('[media] Could not prepare desktop audio capture:', error?.message || error);
      callback(null);
    }
  });
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  registerDesktopAuthProtocols();
  registerDisplayMediaHandler();
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'media');
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media');
  });
  trayAvailable = createTray();
  loadSavedKeybinds();
  loadSavedPrivacyPreference();
  assistantSessionManager.setStoragePath(path.join(app.getPath('userData'), 'heysolvely-assistant-session.json'));
  assistantSessionManager.load();
  registerGlobalKeybinds();
  registerAuthIpc();
  registerOverlayIpc();
  const startupDeepLink = process.argv.find((argument) => isDesktopAuthUrl(argument));
  void boot().then(() => {
    if (startupDeepLink) handleDesktopAuthDeepLink(startupDeepLink);
    // Download updates quietly after the first window is ready. The user only
    // needs to restart from Settings; they never need to visit a download page.
    setTimeout(() => {
      void stageUpdateInBackground();
    }, 10_000);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void boot();
    else showMainWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  trayAvailable = false;
  tray?.destroy();
  tray = null;
});

app.on('before-quit', () => {
  quitting = true;
  allowOverlayHardClose = true;
});

app.on('window-all-closed', () => {
  // HeySolvely stays available from the system tray until the user explicitly quits.
});
