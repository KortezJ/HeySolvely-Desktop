import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildOverlayPrompt, isOverlayResponseStyle, MAX_CUSTOM_INSTRUCTIONS_CHARS } from './overlayPrompts.js';
import {
  extractDocumentText,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_TEXT_CHARS,
  SUPPORTED_DOCUMENT_EXTENSIONS,
} from './documentText.js';
import { createDesktopAuthPkcePair, parseDesktopAuthCode, resolveDesktopProtocolTarget } from './authHandoff.js';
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
  isLiveSessionState,
  SESSION_COMMANDS,
  SESSION_EVENTS,
} from '../shared/sessionProtocol.js';
import { isTranscriptionLanguage } from '../shared/transcriptionLanguages.js';
import { compareVersions, releaseVersion } from '../shared/appVersion.js';
import { isResponseLanguage } from '../shared/responseLanguages.js';
import { APP_LANGUAGE_OPTIONS, resolveAppLanguage } from '../shared/appLanguage.js';
import {
  checkForUpdates,
  downloadUpdate,
  installUpdate,
  UPDATE_INSTALLER_ASSET_URL,
  resolveUpdateTargetPath,
} from './updateManager.js';
import { shouldUseWindowsGpuSandboxFallback } from './windowsStartup.js';
import { prepareAudioCapture } from './audioPermissions.js';

const require = createRequire(import.meta.url);
const {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  screen,
  session,
  shell,
  systemPreferences,
  Tray,
} = require('electron');
const { autoUpdater } = require('electron-updater');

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

// Keep local development separate from the installed/portable production app.
// This gives development its own settings, auth storage, and single-instance
// lock so both builds can be open at the same time.
if (!app.isPackaged && process.env.ELECTRON_LOCAL_DEV === '1') {
  const previewUserData = path.join(
    process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || path.dirname(__dirname), 'AppData', 'Local'),
    'HeySolvely-Local-Preview',
  );
  app.setPath('userData', previewUserData);
  console.log('[startup] Local development profile:', previewUserData);
}

const DEFAULT_RESPONSE_MODE_ID = 'general';
const MAX_RESPONSE_MODES = 20;
const MAX_RESPONSE_MODE_NAME_CHARS = 48;
const MAX_RESPONSE_MODE_ATTACHMENTS = 5;
const MAX_RESPONSE_MODE_ATTACHMENT_NAME_CHARS = 120;
const MODE_ATTACHMENT_DIRECTORY_NAME = 'mode-context';
const BILLING_WEB_ORIGIN = String(process.env.VITE_BILLING_WEB_URL || 'https://www.heysolvely.com').replace(/\/+$/, '');
const PRO_ACCESS_CACHE_MS = 60_000;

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

// Windows 25H2/26H2 builds have a Chromium GPU-sandbox startup regression on
// some machines. Keep the renderer sandbox enabled and relax only the GPU
// process sandbox for those builds. ELECTRON_DISABLE_GPU_SANDBOX=0 can be used
// to opt out when testing a machine that does not need the compatibility path.
const useWindowsGpuSandboxFallback = shouldUseWindowsGpuSandboxFallback({
  platform: process.platform,
  systemVersion: typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : '',
  envValue: process.env.ELECTRON_DISABLE_GPU_SANDBOX,
});
if (useWindowsGpuSandboxFallback) {
  app.commandLine.appendSwitch('disable-gpu-sandbox');
  console.warn('[startup] Enabled the Windows GPU-sandbox compatibility fallback.');
}

// These switches are useful as a manual fallback for GPU troubleshooting, but
// some Windows Electron runtimes crash before the first window when they are
// enabled by default. Opt in only when explicitly requested.
if (process.env.ELECTRON_DISABLE_GPU === '1') {
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-gpu-compositing');
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (process.env.ELECTRON_LOCAL_PREVIEW === '1') {
  console.log('[startup] Local preview instance lock:', hasSingleInstanceLock);
}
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
const DEFAULT_ASSISTANT_SESSION_TITLE = 'New session';
const ASSISTANT_SESSION_TITLE_MAX_CHARS = 72;

function deriveAssistantSessionTitle(rawText) {
  const normalized = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return null;
  const cleaned = normalized
    .replace(/^(?:please\s+|can you\s+|could you\s+|help me\s+(?:to\s+)?)/i, '')
    .trim() || normalized;
  const sentenceEnd = cleaned.search(/[.!?](?:\s|$)/);
  const title = sentenceEnd >= 0 ? cleaned.slice(0, sentenceEnd + 1).trim() : cleaned;
  if (title.length <= ASSISTANT_SESSION_TITLE_MAX_CHARS) return title;
  return `${title.slice(0, ASSISTANT_SESSION_TITLE_MAX_CHARS - 1).trimEnd()}…`;
}

function isGenericSessionTitle(title) {
  return /^(?:new session|chat|lecture|analyze my screen|answer every question on screen|help me solve this|auto-scan the selected screen|no_new_question)(?:[.!?…]|$)/i.test(String(title || ''))
    || /^auto-scan the selected screen/i.test(String(title || ''));
}

function splitSessionTitle(answer) {
  const text = String(answer || '').trim();
  const match = text.match(/\n\s*<session_title>([^\n<>]+)<\/session_title>\s*$/i);
  if (!match) return { answer: text, title: null };
  return {
    answer: text.slice(0, match.index).trim(),
    title: deriveAssistantSessionTitle(match[1]),
  };
}

const overlayRequestState = new Map();
let pendingUpdateManifest = null;
let downloadedUpdate = null;
let macUpdateInfo = null;
let macUpdateDownloaded = false;
let macUpdateDownloadStarted = false;
let macUpdateCheckPromise = null;

function sendUpdateStatus(status, detail = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('app:update-status', { status, ...detail });
}

function isPackagedMacBuild() {
  return app.isPackaged && process.platform === 'darwin';
}

function configureMacAutoUpdater() {
  if (!isPackagedMacBuild()) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;

  autoUpdater.on('update-available', (info) => {
    macUpdateInfo = info;
    macUpdateDownloaded = false;
    macUpdateDownloadStarted = true;
    sendUpdateStatus('downloading', { version: info?.version || null, percent: 0 });
  });
  autoUpdater.on('update-not-available', () => {
    macUpdateInfo = null;
    macUpdateDownloaded = false;
    macUpdateDownloadStarted = false;
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus('downloading', {
      version: macUpdateInfo?.version || null,
      percent: Number.isFinite(progress?.percent) ? Math.round(progress.percent) : null,
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    macUpdateInfo = info || macUpdateInfo;
    macUpdateDownloaded = true;
    const version = macUpdateInfo?.version || null;
    sendUpdateStatus('ready', { version });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:update-ready', { version });
    }
  });
  autoUpdater.on('error', (error) => {
    macUpdateDownloadStarted = false;
    console.warn('[update] macOS updater failed:', error?.message || error);
    sendUpdateStatus('error', { message: error?.message || 'The macOS update could not be downloaded.' });
  });
}

function checkMacAutoUpdate() {
  if (!isPackagedMacBuild()) return Promise.resolve(null);
  if (macUpdateDownloaded || macUpdateDownloadStarted) {
    return Promise.resolve({
      isUpdateAvailable: true,
      updateInfo: macUpdateInfo,
    });
  }
  if (macUpdateCheckPromise) return macUpdateCheckPromise;

  const check = autoUpdater.checkForUpdates();
  macUpdateCheckPromise = Promise.resolve(check)
    .then((result) => {
      macUpdateInfo = result?.updateInfo || macUpdateInfo;
      if (result?.isUpdateAvailable) macUpdateDownloadStarted = true;
      return result;
    })
    .finally(() => {
      const activeCheck = macUpdateCheckPromise;
      setTimeout(() => {
        if (macUpdateCheckPromise === activeCheck) macUpdateCheckPromise = null;
      }, 30_000).unref?.();
    });
  return macUpdateCheckPromise;
}

function updateContext() {
  let runtimeExecutablePath = process.execPath;
  try {
    runtimeExecutablePath = app.getPath('exe');
  } catch {
    // Electron exposes the executable path after startup on supported builds;
    // process.execPath remains a safe fallback for development diagnostics.
  }
  const portableExecutableFile = process.env.PORTABLE_EXECUTABLE_FILE;
  const portableTargetExists = app.isPackaged
    && process.platform === 'win32'
    && typeof portableExecutableFile === 'string'
    && path.win32.isAbsolute(portableExecutableFile)
    && fs.existsSync(portableExecutableFile);
  const executablePath = resolveUpdateTargetPath({
    portableExecutableFile: portableTargetExists ? portableExecutableFile : '',
    executablePath: runtimeExecutablePath,
    isPackaged: app.isPackaged,
    platform: process.platform,
  });
  return {
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    tempDirectory: app.getPath('temp'),
    executablePath,
    updateMode: portableTargetExists ? 'portable' : 'installer',
    portableParentPid: portableTargetExists && Number.isInteger(process.ppid) ? process.ppid : 0,
  };
}

async function stageUpdateInBackground() {
  if (!app.isPackaged || process.platform !== 'win32' || downloadedUpdate) return;
  const context = updateContext();
  let downloadStarted = false;
  try {
    const result = await checkForUpdates({ ...context, fetchImpl: net.fetch.bind(net) });
    if (!result.ok || !result.available || !result.canInstall) return;
    pendingUpdateManifest = result.manifest;
    downloadStarted = true;
    sendUpdateStatus('downloading', { version: result.remoteVersion, percent: 0 });
    downloadedUpdate = await downloadUpdate({
      manifest: result.manifest,
      tempDirectory: app.getPath('temp'),
      fetchImpl: net.fetch.bind(net),
      ...(context.updateMode === 'installer'
        ? { assetUrl: UPDATE_INSTALLER_ASSET_URL, assetName: 'HeySolvely-Setup.exe' }
        : {}),
      onProgress: (progress) => sendUpdateStatus('downloading', { version: result.remoteVersion, ...progress }),
    });
    sendUpdateStatus('ready', { version: downloadedUpdate.version });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:update-ready', { version: downloadedUpdate.version });
    }
  } catch (error) {
    console.warn('[update] Background update check failed:', error?.message || error);
    if (downloadStarted) sendUpdateStatus('error', { message: error?.message || 'The update could not be downloaded.' });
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
// Global shortcuts are registered at app startup, but they should not be able
// to summon the overlay before the desktop shell has finished opening.
let desktopShellReady = false;
const dashboardSizeLockedWindows = new WeakSet();
/** @type {BrowserWindow | null} */
let overlayWindow = null;
let overlayDrag = null;
let overlayReady = false;
let overlayRequestedVisible = false;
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
    // Undetectable mode covers both windows: the overlay and the dashboard.
    applyContentProtection(mainWindow, stealthModeEnabled);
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

function normalizeResponseModeAttachment(values) {
  if (!values || typeof values !== 'object') return null;
  const id = typeof values.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/i.test(values.id)
    ? values.id
    : null;
  if (!id) return null;
  const rawName = typeof values.name === 'string' ? values.name : 'Reference file';
  const name = rawName.replace(/[\\/\0]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_RESPONSE_MODE_ATTACHMENT_NAME_CHARS);
  if (!name) return null;
  const extension = typeof values.extension === 'string'
    ? values.extension.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 12)
    : '';
  const size = Number.isFinite(values.size) ? Math.max(0, Math.min(MAX_DOCUMENT_BYTES, Math.floor(values.size))) : 0;
  const characters = Number.isFinite(values.characters)
    ? Math.max(0, Math.min(MAX_DOCUMENT_TEXT_CHARS + 64, Math.floor(values.characters)))
    : 0;
  return {
    id,
    name,
    extension,
    size,
    characters,
    truncated: values.truncated === true,
  };
}

function normalizeResponseModeAttachments(values, fallback = []) {
  const source = Array.isArray(values) ? values : (Array.isArray(fallback) ? fallback : []);
  const seen = new Set();
  const attachments = [];
  for (const rawAttachment of source) {
    const attachment = normalizeResponseModeAttachment(rawAttachment);
    if (!attachment || seen.has(attachment.id)) continue;
    seen.add(attachment.id);
    attachments.push(attachment);
    if (attachments.length >= MAX_RESPONSE_MODE_ATTACHMENTS) break;
  }
  return attachments;
}

function normalizeResponseMode(values, fallback = {}) {
  const id = typeof values?.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(values.id)
    ? values.id
    : fallback.id || `mode-${Date.now().toString(36)}`;
  const rawName = typeof values?.name === 'string' ? values.name : fallback.name;
  const name = String(rawName || 'Custom mode').replace(/\s+/g, ' ').trim().slice(0, MAX_RESPONSE_MODE_NAME_CHARS) || 'Custom mode';
  return {
    id,
    name: id === DEFAULT_RESPONSE_MODE_ID ? 'General' : name,
    responseStyle: isOverlayResponseStyle(values?.responseStyle)
      ? values.responseStyle
      : (isOverlayResponseStyle(fallback.responseStyle) ? fallback.responseStyle : 'adaptive'),
    customInstructions: typeof values?.customInstructions === 'string'
      ? values.customInstructions.replace(/\u0000/g, '').slice(0, MAX_CUSTOM_INSTRUCTIONS_CHARS)
      : (typeof fallback.customInstructions === 'string' ? fallback.customInstructions.slice(0, MAX_CUSTOM_INSTRUCTIONS_CHARS) : ''),
    attachments: normalizeResponseModeAttachments(values?.attachments, fallback.attachments),
  };
}

function normalizeResponseModes(values, legacy = {}) {
  const rawModes = Array.isArray(values) ? values : [];
  const modes = [];
  const seen = new Set();
  for (const rawMode of rawModes) {
    const mode = normalizeResponseMode(rawMode);
    if (seen.has(mode.id)) continue;
    seen.add(mode.id);
    modes.push(mode);
    if (modes.length >= MAX_RESPONSE_MODES) break;
  }

  const generalIndex = modes.findIndex((mode) => mode.id === DEFAULT_RESPONSE_MODE_ID);
  const general = generalIndex >= 0
    ? normalizeResponseMode(modes[generalIndex], {
      id: DEFAULT_RESPONSE_MODE_ID,
      name: 'General',
      responseStyle: legacy.responseStyle,
      customInstructions: legacy.customInstructions,
    })
    : normalizeResponseMode({
      id: DEFAULT_RESPONSE_MODE_ID,
      name: 'General',
      responseStyle: legacy.responseStyle,
      customInstructions: legacy.customInstructions,
    });

  const customModes = modes.filter((mode) => mode.id !== DEFAULT_RESPONSE_MODE_ID);
  return [general, ...customModes].slice(0, MAX_RESPONSE_MODES);
}

function normalizeResponsePreferences(values = {}) {
  const legacy = {
    responseStyle: isOverlayResponseStyle(values?.responseStyle) ? values.responseStyle : 'adaptive',
    customInstructions: typeof values?.customInstructions === 'string'
      ? values.customInstructions.replace(/\u0000/g, '').slice(0, MAX_CUSTOM_INSTRUCTIONS_CHARS)
      : '',
  };
  const modes = normalizeResponseModes(values?.modes, legacy);
  const requestedModeId = typeof values?.activeModeId === 'string' ? values.activeModeId : DEFAULT_RESPONSE_MODE_ID;
  const activeMode = modes.find((mode) => mode.id === requestedModeId) || modes[0];
  return {
    responseStyle: activeMode.responseStyle,
    customInstructions: activeMode.customInstructions,
    responseLanguage: isResponseLanguage(values?.responseLanguage) ? values.responseLanguage : 'auto',
    modes,
    activeModeId: activeMode.id,
  };
}

function updateResponsePreferences(current, values = {}) {
  const base = normalizeResponsePreferences(current);
  const modes = normalizeResponseModes(
    Array.isArray(values?.modes) ? values.modes : base.modes,
    base,
  );
  const requestedModeId = typeof values?.activeModeId === 'string' ? values.activeModeId : base.activeModeId;
  const activeModeId = modes.some((mode) => mode.id === requestedModeId)
    ? requestedModeId
    : DEFAULT_RESPONSE_MODE_ID;
  const hasStylePatch = isOverlayResponseStyle(values?.responseStyle);
  const hasInstructionsPatch = typeof values?.customInstructions === 'string';
  const patchedModes = (hasStylePatch || hasInstructionsPatch)
    ? modes.map((mode) => mode.id === activeModeId
      ? normalizeResponseMode({
        ...mode,
        responseStyle: hasStylePatch ? values.responseStyle : mode.responseStyle,
        customInstructions: hasInstructionsPatch ? values.customInstructions : mode.customInstructions,
      }, mode)
      : mode)
    : modes;
  return normalizeResponsePreferences({
    modes: patchedModes,
    activeModeId,
    responseLanguage: isResponseLanguage(values?.responseLanguage)
      ? values.responseLanguage
      : base.responseLanguage,
  });
}

function getResponseModeAttachmentDirectory() {
  try {
    return path.join(app.getPath('userData'), MODE_ATTACHMENT_DIRECTORY_NAME);
  } catch {
    return path.join(__dirname, '..', MODE_ATTACHMENT_DIRECTORY_NAME);
  }
}

function getResponseModeAttachmentPath(modeId, attachmentId) {
  if (
    typeof modeId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(modeId) ||
    typeof attachmentId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(attachmentId)
  ) return null;
  return path.join(getResponseModeAttachmentDirectory(), `${modeId}-${attachmentId}.txt`);
}

function readResponseModeReferenceContext(mode) {
  const attachments = Array.isArray(mode?.attachments) ? mode.attachments : [];
  const sections = [];
  let totalCharacters = 0;
  const maxCharacters = 60_000;

  for (const attachment of attachments) {
    const filePath = getResponseModeAttachmentPath(mode.id, attachment.id);
    if (!filePath || totalCharacters >= maxCharacters) continue;
    try {
      const remaining = maxCharacters - totalCharacters;
      const content = fs.readFileSync(filePath, 'utf8').replace(/\u0000/g, '').slice(0, remaining);
      if (!content.trim()) continue;
      const section = `File: ${attachment.name}\n${content}`;
      sections.push(section);
      totalCharacters += section.length;
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn('[mode-context] Could not read reference file:', error?.message || error);
      }
    }
  }

  return sections.join('\n\n');
}

function removeResponseModeAttachmentFile(modeId, attachmentId) {
  const filePath = getResponseModeAttachmentPath(modeId, attachmentId);
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    if (error?.code !== 'ENOENT') console.warn('[mode-context] Could not remove reference file:', error?.message || error);
  }
}

let proAccessCache = { accessToken: '', value: false, expiresAt: 0 };

async function hasDesktopProAccess() {
  if (process.env.ELECTRON_PREMIUM_UNLOCK === '1' && !app.isPackaged) return true;
  const accessToken = desktopAuthSession?.access_token;
  if (!accessToken) return false;
  if (proAccessCache.accessToken === accessToken && proAccessCache.expiresAt > Date.now()) {
    return proAccessCache.value;
  }

  try {
    const response = await net.fetch(`${BILLING_WEB_ORIGIN}/api/pass-status`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    const payload = await response.json().catch(() => ({}));
    const pass = payload?.pass;
    const plan = String(pass?.plan || pass?.tier || '').trim().toLowerCase();
    const value = response.ok && pass?.status === 'active' && plan !== '' && !['free', 'basic'].includes(plan);
    proAccessCache = { accessToken, value, expiresAt: Date.now() + PRO_ACCESS_CACHE_MS };
    return value;
  } catch (error) {
    console.warn('[billing] Could not verify Pro access for mode files:', error?.message || error);
    proAccessCache = { accessToken, value: false, expiresAt: Date.now() + 10_000 };
    return false;
  }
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
  if (!sender) return false;
  const senderWindow = BrowserWindow.fromWebContents(sender);
  return senderWindow === mainWindow || senderWindow === overlayWindow;
}

function ensureAssistantSession(options = {}) {
  const current = assistantSnapshot();
  if (['active', 'capturing', 'thinking', 'responding', 'paused'].includes(current.status)) {
    const requestedTitle = typeof options.title === 'string' ? options.title.trim().slice(0, 200) : '';
    if (requestedTitle && (!current.title || current.title === DEFAULT_ASSISTANT_SESSION_TITLE)) {
      const titled = assistantSessionManager.patch({ title: requestedTitle });
      broadcastAssistantState();
      return titled;
    }
    broadcastAssistantState();
    return current;
  }

  const started = assistantSessionManager.start({
    ownerUserId: desktopAuthSession?.user?.id,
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

function restoreAssistantSessionContext(options = {}) {
  const restore = options?.restore;
  if (!restore || typeof restore !== 'object') return assistantSnapshot();

  const messages = Array.isArray(restore.messages)
    ? restore.messages.slice(-500).map((message, index) => ({
        id: typeof message?.id === 'string' && message.id.trim() ? message.id.trim() : crypto.randomUUID(),
        sequence: Number.isFinite(Number(message?.sequence)) ? Number(message.sequence) : index,
        role: message?.role === 'assistant' || message?.role === 'system' ? message.role : 'user',
        content: String(message?.content || '').slice(0, 100_000),
        metadata: message?.metadata && typeof message.metadata === 'object' ? message.metadata : {},
        createdAt: typeof message?.createdAt === 'string'
          ? message.createdAt
          : (typeof message?.created_at === 'string' ? message.created_at : new Date().toISOString()),
      }))
    : [];
  const nextMessageSequence = Math.max(
    -1,
    ...messages.map((message) => Number(message.sequence) || 0),
  ) + 1;

  return assistantSessionManager.patch({
    ...(typeof restore.title === 'string' && restore.title.trim()
      ? { title: restore.title.trim().slice(0, 200) }
      : {}),
    ...(typeof restore.transcript === 'string'
      ? { transcript: restore.transcript.slice(-MAX_ASSISTANT_TEXT_CHARS) }
      : {}),
    ...(Array.isArray(restore.transcriptSegments)
      ? { transcriptSegments: restore.transcriptSegments.slice(-500) }
      : {}),
    messages,
    _nextMessageSequence: nextMessageSequence,
    lastError: null,
  });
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

function showOverlayWindow() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return false;
  if (!hasOverlayAccess()) {
    showMainWindow();
    return false;
  }
  overlayRequestedVisible = true;
  if (!overlayReady) return true;
  const dashboardVisible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
  if (overlayWindow.isVisible()) {
    if (dashboardVisible) mainWindow.hide();
    overlayWindow.focus();
    return true;
  }
  overlayWindow.show();
  if (dashboardVisible) mainWindow.hide();
  overlayWindow.webContents.send('overlay-visible');
  sendSessionToOverlay();
  broadcastAssistantState();
  return true;
}

function hideOverlayWindow() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return false;
  overlayRequestedVisible = false;
  overlayWindow.hide();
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
  toggleSession: 'CommandOrControl+Shift+\\',
  scrollUp: 'CommandOrControl+Shift+Up',
  scrollDown: 'CommandOrControl+Shift+Down',
  moveUp: 'CommandOrControl+Up',
  moveDown: 'CommandOrControl+Down',
  moveLeft: 'CommandOrControl+Left',
  moveRight: 'CommandOrControl+Right',
};

let activeKeybinds = { ...DEFAULT_OVERLAY_KEYBINDS };
let recordingKeybind = false;
let tray = null;
let quitting = false;
let localOverlayBuildWatcher = null;
let localOverlayReloadTimer = null;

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

function hasOverlayAccess() {
  return Boolean(desktopAuthSession || AUTH_BYPASS_ENABLED);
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
  const target = resolveDesktopProtocolTarget({
    platform: process.platform,
    portableExecutableFile: process.env.PORTABLE_EXECUTABLE_FILE,
    defaultApp: Boolean(process.defaultApp),
    execPath: process.execPath,
    appPath: process.argv[1] ? path.resolve(process.argv[1]) : '',
  });
  for (const protocol of ['heysolvely', 'heysolvely-dev']) {
    try {
      if (target.executablePath) {
        app.setAsDefaultProtocolClient(protocol, target.executablePath, target.args);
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
  if (!desktopShellReady) return;
  if (!hasOverlayAccess()) {
    showMainWindow();
    return;
  }
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    if (createOverlayWindow({ undetectable: stealthModeEnabled })) ensureAssistantSession();
    return;
  }
  if (overlayRequestedVisible) {
    hideOverlayWindow();
  } else {
    showOverlayWindow();
  }
}

function showMainWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed() && hasOverlayAccess()) {
    showOverlayWindow();
    return;
  }
  overlayRequestedVisible = false;
  if (!mainWindow || mainWindow.isDestroyed()) {
    void boot();
    return;
  }
  // With the taskbar entry removed the tray is the way back, so make sure a
  // minimized window is actually restored instead of merely focused.
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (mainWindow.isVisible()) mainWindow.focus();
  else mainWindow.show();
  if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) overlayWindow.hide();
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
    if (recordingKeybind) return;
    const toggleAcc = normalizeElectronAccelerator(activeKeybinds.toggleOverlay);
    if (toggleAcc && typeof toggleAcc === 'string') {
      const registered = globalShortcut.register(toggleAcc, () => {
        toggleOverlayVisibility();
      });
      if (!registered) {
        console.warn('[keybinds] Failed to register global shortcut:', toggleAcc);
      }
    }

    const sessionAcc = normalizeElectronAccelerator(activeKeybinds.toggleSession);
    if (sessionAcc) {
      globalShortcut.register(sessionAcc, () => {
        if (!desktopShellReady) return;
        if (!desktopAuthSession) return showMainWindow();
        if (isLiveSessionState(assistantSnapshot().status)) {
          stopAssistantSession();
          endOverlaySession();
          return;
        }
        if (createOverlayWindow({ undetectable: stealthModeEnabled })) ensureAssistantSession();
      });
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
  win.webContents.on('render-process-gone', () => {
    if (win !== mainWindow || !recordingKeybind) return;
    recordingKeybind = false;
    registerGlobalKeybinds();
  });
  win.on('maximize', () => win.webContents.send('window:maximized', true));
  win.on('unmaximize', () => win.webContents.send('window:maximized', false));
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

  // Undetectable mode also keeps the dashboard out of screen sharing. DWM
  // resets window display affinity whenever a window is hidden and shown
  // again, so re-apply it on each show.
  applyContentProtection(win, stealthModeEnabled);
  win.on('show', () => {
    applyContentProtection(win, stealthModeEnabled);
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
  if (isPackagedMacBuild()) {
    try {
      const result = await checkMacAutoUpdate();
      const info = result?.updateInfo || macUpdateInfo;
      const remoteVersion = info?.version || null;
      const available = Boolean(remoteVersion && compareVersions(remoteVersion, app.getVersion()) > 0);
      return {
        ok: true,
        available,
        ready: macUpdateDownloaded,
        canInstall: available || macUpdateDownloaded,
        platform: 'darwin',
        currentVersion: app.getVersion(),
        remoteVersion,
      };
    } catch (error) {
      return { ok: false, available: false, platform: 'darwin', error: error?.message || 'Could not check for macOS updates.' };
    }
  }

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
  const result = await checkForUpdates({ ...updateContext(), fetchImpl: net.fetch.bind(net) });
  pendingUpdateManifest = result.ok && result.available ? result.manifest : null;
  downloadedUpdate = null;
  return result;
});

ipcMain.handle('app:update-download', async () => {
  if (isPackagedMacBuild()) {
    try {
      const check = await checkMacAutoUpdate();
      const info = check?.updateInfo || macUpdateInfo;
      const version = info?.version || macUpdateInfo?.version || null;
      if (!version || compareVersions(version, app.getVersion()) <= 0) {
        return { ok: false, error: 'No macOS update is available.' };
      }
      if (!macUpdateDownloaded) await autoUpdater.downloadUpdate();
      return { ok: true, status: macUpdateDownloaded ? 'ready' : 'downloading', version };
    } catch (error) {
      return { ok: false, error: error?.message || 'Could not download the macOS update.' };
    }
  }

  if (downloadedUpdate) return downloadedUpdate;
  let manifest = pendingUpdateManifest;
  if (!manifest) {
    const check = await checkForUpdates({ ...updateContext(), fetchImpl: net.fetch.bind(net) });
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
    sendUpdateStatus('downloading', { version: manifest.version, percent: 0 });
    downloadedUpdate = await downloadUpdate({
      manifest,
      tempDirectory: context.tempDirectory,
      fetchImpl: net.fetch.bind(net),
      ...(context.updateMode === 'installer'
        ? { assetUrl: UPDATE_INSTALLER_ASSET_URL, assetName: 'HeySolvely-Setup.exe' }
        : {}),
      onProgress: (progress) => sendUpdateStatus('downloading', { version: manifest.version, ...progress }),
    });
    sendUpdateStatus('ready', { version: downloadedUpdate.version });
    return downloadedUpdate;
  } catch (error) {
    downloadedUpdate = null;
    sendUpdateStatus('error', { message: error?.message || 'Could not download the update.' });
    return {
      ok: false,
      error: error?.message || 'Could not download the update.',
    };
  }
});

ipcMain.handle('app:update-install', () => {
  if (isPackagedMacBuild()) {
    if (!macUpdateDownloaded) return { ok: false, error: 'The macOS update is still downloading.' };
    setTimeout(() => {
      // Squirrel closes windows before Electron emits before-quit. Let those
      // windows close instead of hiding them in the tray during installation.
      quitting = true;
      allowOverlayHardClose = true;
      autoUpdater.quitAndInstall();
    }, 120);
    return { ok: true, status: 'restarting' };
  }

  const context = updateContext();
  const result = installUpdate({
    downloadedPath: downloadedUpdate?.path,
    targetPath: context.executablePath,
    parentPid: context.portableParentPid,
    isPackaged: context.isPackaged,
    platform: context.platform,
    pid: process.pid,
    installer: context.updateMode === 'installer',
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
    if (isLiveSessionState(assistantSnapshot().status)) stopAssistantSession();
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
  if (!win || win !== mainWindow || typeof locked !== 'boolean' || dashboardSizeLockedWindows.has(win) === locked) return;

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
    dashboardSizeLockedWindows.add(win);
  } else {
    dashboardSizeLockedWindows.delete(win);
  }

  win.setFullScreenable(!locked);
});
ipcMain.on('window:toggle-maximize', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win?.isMaximizable()) return;
  if (win.isMaximized()) {
    win.unmaximize();
    return;
  }
  win.maximize();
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

function watchLocalOverlayBuilds() {
  if (!AUTH_BYPASS_ENABLED || localOverlayBuildWatcher) return;
  const rendererRoot = path.join(studyOverlayPaths().root, 'renderer');
  try {
    localOverlayBuildWatcher = fs.watch(rendererRoot, { recursive: true }, () => {
      clearTimeout(localOverlayReloadTimer);
      localOverlayReloadTimer = setTimeout(() => {
        if (!overlayWindow || overlayWindow.isDestroyed() || overlayWindow.webContents.isLoading()) return;
        overlayWindow.webContents.reloadIgnoringCache();
      }, 350);
    });
  } catch (error) {
    console.warn('[overlay] Could not watch local overlay builds:', error?.message || error);
  }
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
  overlayReady = false;
  overlayRequestedVisible = true;
  allowOverlayHardClose = false;
  win.on('hide', () => { overlayDrag = null; });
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

  win.on('close', () => {
    if (!allowOverlayHardClose && !quitting) stopAssistantSession();
  });

  win.on('closed', () => {
    if (overlayWindow !== win) return;
    const restoreDashboard = !quitting && !restarting;
    overlayWindow = null;
    overlayDrag = null;
    overlayReady = false;
    overlayRequestedVisible = false;
    if (isLiveSessionState(assistantSnapshot().status)) stopAssistantSession();
    if (restoreDashboard) showMainWindow();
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

  // Show as soon as the local renderer has loaded. Waiting for Electron's
  // ready-to-show event makes the overlay feel delayed on packaged builds.
  win.webContents.once('did-finish-load', () => {
    if (overlayWindow !== win) return;
    overlayReady = true;
    if (overlayRequestedVisible) showOverlayWindow();
  });
  void win.loadURL(pathToFileURL(paths.html).href).catch((error) => {
    if (win.isDestroyed()) return;
    console.error('[overlay] Could not load the overlay window:', error);
    win.destroy();
  });

  return true;
}

function endOverlaySession() {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  allowOverlayHardClose = true;
  overlayWindow.destroy();
}

function registerAuthIpc() {
  const readAppLanguage = () => resolveAppLanguage(loadSettingsPreference().appLanguage, app.getPreferredSystemLanguages());
  ipcMain.handle('settings:get-app-language', (event) => {
    const sender = BrowserWindow.fromWebContents(event.sender);
    return sender && (sender === mainWindow || sender === overlayWindow) ? readAppLanguage() : null;
  });
  ipcMain.handle('settings:set-app-language', (event, preference) => {
    if (!mainWindow || BrowserWindow.fromWebContents(event.sender) !== mainWindow) return null;
    if (!APP_LANGUAGE_OPTIONS.some(({ value }) => value === preference) || !saveSettingsPreference({ appLanguage: preference })) return null;
    const language = readAppLanguage();
    mainWindow.webContents.send('settings:app-language-changed', language);
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.send('settings:app-language-changed', language);
    }
    return language;
  });

  ipcMain.handle('settings:check-for-updates', async () => {
    try {
      if (isPackagedMacBuild()) {
        const result = await checkMacAutoUpdate();
        const info = result?.updateInfo || macUpdateInfo;
        const version = info?.version || null;
        const comparison = version ? compareVersions(version, app.getVersion()) : null;
        if (comparison === null) return { status: 'unavailable', platform: 'darwin' };
        return { status: comparison > 0 ? 'available' : 'current', version, platform: 'darwin' };
      }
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

  ipcMain.handle('auth:clear-deleted-account', (event, userId) => {
    if (!mainWindow || BrowserWindow.fromWebContents(event.sender) !== mainWindow
      || !userId || desktopAuthSession?.user?.id !== userId) return { ok: false };
    if (assistantSnapshot().ownerUserId === userId && isLiveSessionState(assistantSnapshot().status)) {
      stopAssistantSession();
    }
    const cleaned = assistantSessionManager.discardForAccount(userId);
    desktopAuthSession = null;
    endOverlaySession();
    return { ok: cleaned };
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
  ipcMain.handle('audio:prepare-capture', async (event, source) => {
    if (!isAssistantWindow(event.sender)) return { ok: false, error: 'Audio capture is unavailable.' };
    try {
      return await prepareAudioCapture({ source, preferences: systemPreferences });
    } catch {
      return { ok: false, error: 'Could not check audio access. Open your privacy settings, then restart HeySolvely.' };
    }
  });
  ipcMain.handle('overlay:open', (_e, opts) => {
    if (!hasOverlayAccess()) {
      showMainWindow();
      return { ok: false, error: 'Sign in to open the overlay.' };
    }
    const undetectable = typeof opts?.undetectable === 'boolean' ? opts.undetectable : stealthModeEnabled;
    if (!createOverlayWindow({ undetectable })) {
      return { ok: false, error: 'The local overlay build could not be opened.' };
    }
    ensureAssistantSession({
      clientSessionId: typeof opts?.resumeSessionId === 'string' ? opts.resumeSessionId : null,
      sessionId: typeof opts?.sessionId === 'string' ? opts.sessionId : null,
    });
    return { ok: true };
  });

  ipcMain.handle('overlay:close', () => {
    endOverlaySession();
    return { ok: true };
  });

  ipcMain.on('hide-overlay', (event) => {
    if (overlayWindow?.webContents !== event.sender) return;
    hideOverlayWindow();
  });

  ipcMain.on('close-overlay', (event) => {
    if (overlayWindow?.webContents !== event.sender) return;
    endOverlaySession();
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
    const win = overlayWindow;
    if (!win || win.isDestroyed() || e.sender !== win.webContents) return;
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
    win.setPosition(Math.round(nextX), Math.round(nextY));
  });

  ipcMain.on('overlay:drag-window', (event, phase) => {
    const win = overlayWindow;
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    if (phase === 'start' && win.isVisible()) {
      overlayDrag = { cursor: screen.getCursorScreenPoint(), position: win.getPosition() };
    } else if (phase === 'move' && overlayDrag && win.isVisible()) {
      const { cursor, position } = overlayDrag;
      const point = screen.getCursorScreenPoint();
      const x = position[0] + point.x - cursor.x;
      const y = position[1] + point.y - cursor.y;
      const [currentX, currentY] = win.getPosition();
      if (x !== currentX || y !== currentY) win.setPosition(x, y);
    } else if (phase === 'end') {
      overlayDrag = null;
    }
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
    win.setPosition(x, y);
  });

  ipcMain.on('switch-screen', (e, screenIndex) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const displays = screen.getAllDisplays();
    if (!win || win.isDestroyed() || displays.length === 0) return;
    selectedScreenIndex = normalizeScreenIndex(screenIndex, displays.length);
    const display = displays[selectedScreenIndex];
    const [width, height] = win.getSize();
    win.setPosition(
      Math.round(display.workArea.x + display.workArea.width - width - 20),
      Math.round(display.workArea.y + display.workArea.height - height - 20),
    );
  });

  ipcMain.handle('get-screen-count', () => screen.getAllDisplays().length);

  ipcMain.handle('keybinds:get', () => ({ ...activeKeybinds }));
  ipcMain.on('keybinds:recording', (event, recording) => {
    if (event.sender !== mainWindow?.webContents || typeof recording !== 'boolean') return;
    recordingKeybind = recording;
    registerGlobalKeybinds();
  });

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
    if (typeof url === 'string' && (url.startsWith('https:') || url.startsWith('http:') || url.startsWith('mailto:'))) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.on('open-external-url', async (_e, url) => {
    if (typeof url === 'string' && (url.startsWith('https:') || url.startsWith('http:') || url.startsWith('mailto:'))) {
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
    isAssistantWindow(event.sender) ? responsePreferences : null,
  );
  ipcMain.handle('settings:get-pro-access', async (event) => {
    if (mainWindow?.webContents !== event.sender) return false;
    return hasDesktopProAccess();
  });
  ipcMain.handle('settings:pick-response-mode-files', async (event, modeId) => {
    if (mainWindow?.webContents !== event.sender) return { ok: false, error: 'Only the desktop dashboard can add mode files.' };
    if (typeof modeId !== 'string' || !responsePreferences.modes?.some((mode) => mode.id === modeId)) {
      return { ok: false, error: 'Choose a valid response mode first.' };
    }
    if (!(await hasDesktopProAccess())) {
      return { ok: false, code: 'pro_required', error: 'Reference files are a Pro feature.' };
    }

    const mode = responsePreferences.modes.find((item) => item.id === modeId);
    const existingAttachments = Array.isArray(mode?.attachments) ? mode.attachments : [];
    const remainingSlots = MAX_RESPONSE_MODE_ATTACHMENTS - existingAttachments.length;
    if (remainingSlots <= 0) {
      return { ok: false, error: `A mode can have up to ${MAX_RESPONSE_MODE_ATTACHMENTS} reference files.` };
    }

    const selection = await dialog.showOpenDialog(mainWindow, {
      title: 'Add reference files to this mode',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Documents and notes',
          extensions: [...SUPPORTED_DOCUMENT_EXTENSIONS],
        },
      ],
    });
    if (selection.canceled || !selection.filePaths.length) return { ok: true, cancelled: true };
    if (selection.filePaths.length > remainingSlots) {
      return { ok: false, error: `Choose no more than ${remainingSlots} more file${remainingSlots === 1 ? '' : 's'} for this mode.` };
    }

    const addedAttachments = [];
    const errors = [];
    const savedPaths = [];
    try {
      fs.mkdirSync(getResponseModeAttachmentDirectory(), { recursive: true });
      for (const filePath of selection.filePaths) {
        const fileName = path.basename(filePath);
        try {
          const extracted = extractDocumentText(filePath);
          const id = crypto.randomUUID();
          const targetPath = getResponseModeAttachmentPath(modeId, id);
          if (!targetPath) throw new Error('Could not create a safe reference-file path.');
          fs.writeFileSync(targetPath, extracted.text, 'utf8');
          savedPaths.push(targetPath);
          addedAttachments.push({
            id,
            name: fileName.slice(0, MAX_RESPONSE_MODE_ATTACHMENT_NAME_CHARS),
            extension: extracted.extension,
            size: extracted.size,
            characters: extracted.text.length,
            truncated: extracted.truncated,
          });
        } catch (error) {
          errors.push(`${fileName}: ${error?.message || 'Could not read this file.'}`);
        }
      }

      if (!addedAttachments.length) {
        return { ok: false, error: errors.join(' ') || 'No readable files were selected.' };
      }

      const nextModes = responsePreferences.modes.map((item) => item.id === modeId
        ? { ...item, attachments: [...existingAttachments, ...addedAttachments] }
        : item);
      const next = updateResponsePreferences(responsePreferences, {
        modes: nextModes,
        activeModeId: responsePreferences.activeModeId,
      });
      if (!saveSettingsPreference({ responsePreferences: next })) {
        throw new Error('Could not save the mode reference files.');
      }
      responsePreferences = next;
      return {
        ok: true,
        modes: next.modes,
        activeModeId: next.activeModeId,
        attachments: addedAttachments,
        errors,
      };
    } catch (error) {
      for (const savedPath of savedPaths) {
        try { fs.unlinkSync(savedPath); } catch {}
      }
      return { ok: false, error: error?.message || 'Could not save the mode reference files.' };
    }
  });
  ipcMain.handle('settings:remove-response-mode-file', (event, modeId, attachmentId) => {
    if (mainWindow?.webContents !== event.sender) return { ok: false, error: 'Only the desktop dashboard can remove mode files.' };
    const mode = responsePreferences.modes?.find((item) => item.id === modeId);
    if (!mode || !Array.isArray(mode.attachments)) return { ok: false, error: 'Reference file not found.' };
    if (!mode.attachments.some((attachment) => attachment.id === attachmentId)) {
      return { ok: false, error: 'Reference file not found.' };
    }
    const nextModes = responsePreferences.modes.map((item) => item.id === modeId
      ? { ...item, attachments: item.attachments.filter((attachment) => attachment.id !== attachmentId) }
      : item);
    const next = updateResponsePreferences(responsePreferences, {
      modes: nextModes,
      activeModeId: responsePreferences.activeModeId,
    });
    if (!saveSettingsPreference({ responsePreferences: next })) {
      return { ok: false, error: 'Could not save the mode changes.' };
    }
    responsePreferences = next;
    removeResponseModeAttachmentFile(modeId, attachmentId);
    return { ok: true, modes: next.modes, activeModeId: next.activeModeId };
  });
  ipcMain.handle('settings:set-response-preferences', (event, values) => {
    const fromDashboard = mainWindow?.webContents === event.sender;
    if (!fromDashboard && overlayWindow?.webContents !== event.sender) return { ok: false };
    if (values?.responseLanguage !== undefined && !isResponseLanguage(values.responseLanguage)) {
      return { ok: false, error: 'Choose a supported response language.' };
    }
    // The overlay can import its old local settings, but dashboard edits take precedence.
    // Mode edits always come from the dashboard; the overlay only sends legacy
    // localStorage values during migration.
    const next = fromDashboard
      ? updateResponsePreferences(responsePreferences, values)
      : responsePreferences;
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
    const captureOverlay = overlayWindow;
    const shouldRestoreOverlay = Boolean(
      options?.excludeOverlay &&
      captureOverlay &&
      !captureOverlay.isDestroyed() &&
      captureOverlay.isVisible(),
    );

    if (shouldRestoreOverlay) {
      captureOverlay.hide();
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
      if (process.platform === 'darwin') {
        const screenAccess = systemPreferences.getMediaAccessStatus('screen');
        if (screenAccess !== 'granted') {
          return {
            ok: false,
            code: 'screen_permission_required',
            message: 'HeySolvely cannot read your screen yet. On your Mac, open System Settings > Privacy & Security > Screen & System Audio Recording, turn on HeySolvely, then quit with Command-Q and reopen it. If HeySolvely is not listed, try Analyze my screen once and check this setting again.',
          };
        }
      }
      const source = selectScreenSource(sources, display.id, screenIndex);

      if (!source?.thumbnail || source.thumbnail.isEmpty()) {
        return {
          ok: false,
          code: 'screen_capture_unavailable',
          message: 'HeySolvely could not capture the selected screen. Check Screen Recording permission, make sure the question is visible on the selected display, and try again.',
        };
      }
      const dataUrl = source.thumbnail.toDataURL();
      emitAssistantEvent(SESSION_EVENTS.SCREEN_CAPTURED, {
        screenIndex,
        excludedOverlay: Boolean(options?.excludeOverlay),
      });
      return dataUrl;
    } finally {
      if (shouldRestoreOverlay && overlayRequestedVisible && overlayWindow === captureOverlay && !captureOverlay.isDestroyed()) {
        if (typeof captureOverlay.showInactive === 'function') captureOverlay.showInactive();
        else captureOverlay.show();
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
    const sessionTitle = deriveAssistantSessionTitle(text);

    // Local preview mode intentionally never calls Supabase or an AI provider.
    // It exists only for visual and interaction work and is unavailable in a
    // packaged build because AUTH_BYPASS_ENABLED is false when app.isPackaged.
    if (AUTH_BYPASS_ENABLED) {
      ensureAssistantSession({
        clientSessionId: typeof request.clientSessionId === 'string' ? request.clientSessionId : null,
        sessionId: typeof request.sessionId === 'string' ? request.sessionId : null,
        title: sessionTitle,
      });
      assistantSessionManager.recordUsage('aiRequests');
      if (assistantSnapshot().status === 'active') transitionAssistant('thinking');
      assistantSessionManager.addMessage('user', text, { source, requestId, localPreview: true });
      await new Promise((resolve) => setTimeout(resolve, 450));
      const previewAnswer = [
        'Simulated preview response (no API request was made).',
        `Received: “${text.slice(0, 240)}${text.length > 240 ? '…' : ''}”`,
      ].join('\n\n');
      assistantSessionManager.addMessage('assistant', previewAnswer, {
        source,
        requestId,
        localPreview: true,
      });
      if (assistantSnapshot().status === 'thinking') transitionAssistant('responding');
      if (assistantSnapshot().status === 'responding') transitionAssistant('active');
      emitAssistantEvent(SESSION_EVENTS.AI_COMPLETED, { requestId, ok: true, localPreview: true });
      return {
        ok: true,
        answer: previewAnswer,
        requestId,
        usage: { freeUsesRemaining: null, successfulScan: true, usefulAnswer: true },
      };
    }

    const accessToken = desktopAuthSession?.access_token;
    const publishableKey = typeof request.publishableKey === 'string' && request.publishableKey.trim()
      ? request.publishableKey.trim()
      : desktopSupabaseConfig?.publishableKey || '';
    if (!accessToken || !publishableKey) {
      return { ok: false, error: 'Sign in to use HeySolvely.', message: 'Sign in to use HeySolvely.', requestId };
    }

    const activeSession = ensureAssistantSession({
      clientSessionId: typeof request.clientSessionId === 'string' ? request.clientSessionId : null,
      sessionId: typeof request.sessionId === 'string' ? request.sessionId : null,
      title: sessionTitle,
    });
    const needsContextTitle = isGenericSessionTitle(activeSession.title)
      || !activeSession.messages.some((message) => message.role === 'assistant' && message.content !== 'NO_NEW_QUESTION');
    assistantSessionManager.recordUsage('aiRequests');
    if (assistantSnapshot().status === 'active') transitionAssistant('thinking');
    assistantSessionManager.addMessage('user', text, { source, requestId });

    const controller = new AbortController();
    activeAiRequests.set(requestId, { controller, senderId: event.sender.id });
    emitAssistantEvent(SESSION_EVENTS.AI_STARTED, { requestId, source, text });

    const requestContext = Array.isArray(request.messages)
      ? request.messages.slice(-20).map((message) => `${message.role || 'user'}: ${String(message.content || '')}`).join('\n')
      : '';
    const activeResponseMode = responsePreferences.modes?.find((mode) => mode.id === responsePreferences.activeModeId)
      || responsePreferences.modes?.[0];
    const modeReferenceContext = source === 'overlay'
      ? readResponseModeReferenceContext(activeResponseMode)
      : '';
    const preparedPrompt = buildOverlayPrompt({
      ...request,
      ...(source === 'overlay' ? responsePreferences : {}),
      responseLanguage: responsePreferences.responseLanguage ?? 'auto',
      text,
      transcriptData: [request.transcriptData, requestContext].filter(Boolean).join('\n').slice(-MAX_ASSISTANT_TEXT_CHARS),
      referenceContext: modeReferenceContext,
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
        system: needsContextTitle
          ? `${preparedPrompt.system}\n\nAfter a substantive answer, append a separate final line <session_title>Concise topic title</session_title>. Use 3–8 words describing the actual conversation or screen subject, in the response language. Keep the answer itself unchanged. For NO_NEW_QUESTION or NEEDS_CLARIFICATION responses, omit the title.`
          : preparedPrompt.system,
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
          emitAssistantEvent(SESSION_EVENTS.AI_DELTA, { requestId, delta: needsContextTitle ? splitSessionTitle(delta).answer : delta });
        },
      });

      const answer = aiResult.answer;
      const parsed = needsContextTitle ? splitSessionTitle(answer || streamedText) : { answer: String(answer || streamedText || '').trim(), title: null };
      const finalAnswer = parsed.answer;
      if (needsContextTitle && assistantSnapshot().clientSessionId === activeSession.clientSessionId
        && finalAnswer && !/^(?:NO_NEW_QUESTION|NEEDS_CLARIFICATION:)/i.test(finalAnswer)) {
        const title = parsed.title || (isGenericSessionTitle(activeSession.title)
          ? deriveAssistantSessionTitle(finalAnswer.replace(/^\s*(?:#+\s*|\*\*)/, ''))
          : activeSession.title);
        if (title && !isGenericSessionTitle(title)) assistantSessionManager.patch({ title });
      }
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
        code: error?.code,
        status: error?.status,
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
    ensureAssistantSession(options);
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

    const current = assistantSnapshot();
    const requestedIds = [options?.sessionId, options?.clientSessionId]
      .filter((value) => typeof value === 'string' && value.trim());
    const matchesCurrent = requestedIds.length === 0 || requestedIds.some((value) => (
      value === current.id || value === current.clientSessionId
    ));
    if (
      ['active', 'capturing', 'thinking', 'responding', 'paused'].includes(current.status) &&
      !matchesCurrent
    ) {
      return { ok: false, error: 'Stop the current session before resuming another session.', snapshot: current };
    }

    const snapshot = ensureAssistantSession(options);
    const restored = restoreAssistantSessionContext(options);
    const resumed = restored.status === 'active' ? restored : assistantSessionManager.resume();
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
    let snapshot = assistantSessionManager.appendTranscript(text, {
      time: typeof payload.time === 'string' ? payload.time : new Date().toISOString(),
      text,
      isFinal: payload.isFinal !== false,
    });
    if (payload.isFinal !== false && isGenericSessionTitle(snapshot.title) && snapshot.transcript.trim().split(/\s+/).length >= 6) {
      const title = deriveAssistantSessionTitle(snapshot.transcript);
      if (title) snapshot = assistantSessionManager.patch({ title });
    }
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
  configureMacAutoUpdater();
  registerDesktopAuthProtocols();
  registerDisplayMediaHandler();
  session.defaultSession.setPermissionCheckHandler((webContents, permission) =>
    permission === 'media' || (permission === 'display-capture' && isAssistantWindow(webContents)),
  );
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media' || (permission === 'display-capture' && isAssistantWindow(webContents)));
  });
  trayAvailable = createTray();
  loadSavedKeybinds();
  loadSavedPrivacyPreference();
  assistantSessionManager.setStoragePath(path.join(app.getPath('userData'), 'heysolvely-assistant-session.json'));
  assistantSessionManager.load();
  registerGlobalKeybinds();
  registerAuthIpc();
  registerOverlayIpc();
  watchLocalOverlayBuilds();
  const startupDeepLink = process.argv.find((argument) => isDesktopAuthUrl(argument));
  void boot().then(() => {
    desktopShellReady = true;
    if (startupDeepLink) handleDesktopAuthDeepLink(startupDeepLink);
    // Download updates quietly after the first window is ready. The user only
    // needs to restart from Settings; they never need to visit a download page.
    setTimeout(() => {
      if (isPackagedMacBuild()) void checkMacAutoUpdate().catch((error) => {
        console.warn('[update] Could not check for macOS updates:', error?.message || error);
      });
      else void stageUpdateInBackground();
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
  if (isLiveSessionState(assistantSnapshot().status)) stopAssistantSession();
  clearTimeout(localOverlayReloadTimer);
  localOverlayBuildWatcher?.close?.();
  localOverlayBuildWatcher = null;
});

app.on('window-all-closed', () => {
  // HeySolvely stays available from the system tray until the user explicitly quits.
});
