const { contextBridge, ipcRenderer } = require('electron');

// Anything the renderer needs from the main process gets exposed here.
contextBridge.exposeInMainWorld('app', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  },
  version: () => ipcRenderer.invoke('app:get-version'),
  updates: {
    check: () => ipcRenderer.invoke('app:update-check'),
    download: () => ipcRenderer.invoke('app:update-download'),
    install: () => ipcRenderer.invoke('app:update-install'),
    onReady: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('app:update-ready', handler);
      return () => ipcRenderer.off('app:update-ready', handler);
    },
    onStatus: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('app:update-status', handler);
      return () => ipcRenderer.off('app:update-status', handler);
    },
  },
  // Replays the splash: hides the window, reloads, shows the loader again.
  restart: () => ipcRenderer.invoke('app:restart'),
  // Full process relaunch. Required for window chrome fixed at construction.
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  openLegalPage: (page) => {
    if (page !== 'terms' && page !== 'privacy') return Promise.resolve(false);
    return ipcRenderer.invoke('open:external', `https://www.heysolvely.com/${page}`);
  },
  // Keep checkout and account management in the user's normal browser.
  openExternal: (url) => {
    if (typeof url !== 'string') return Promise.resolve(false);
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return Promise.resolve(false);
      return ipcRenderer.invoke('open:external', parsed.toString());
    } catch {
      return Promise.resolve(false);
    }
  },

  auth: {
    configure: (config) => ipcRenderer.invoke('auth:configure', config),
    openWeb: (options) => ipcRenderer.invoke('auth:open-web', options),
    getSession: () => ipcRenderer.invoke('auth:get-session'),
    syncSession: (session) => ipcRenderer.invoke('auth:sync-session', session),
    clearSession: () => ipcRenderer.invoke('auth:clear-session'),
    clearDeletedAccount: (userId) => ipcRenderer.invoke('auth:clear-deleted-account', userId),
    onDeepLink: (callback) => {
      const handler = (_event, handoff) => callback(handoff);
      ipcRenderer.on('auth:deep-link', handler);
      return () => ipcRenderer.off('auth:deep-link', handler);
    },
    onDeepLinkError: (callback) => {
      const handler = () => callback();
      ipcRenderer.on('auth:deep-link-error', handler);
      return () => ipcRenderer.off('auth:deep-link-error', handler);
    },
    onSessionUpdated: (callback) => {
      const handler = (_event, session) => callback(session);
      ipcRenderer.on('auth:session-updated', handler);
      return () => ipcRenderer.off('auth:session-updated', handler);
    },
    onSignedOut: (callback) => {
      const handler = () => callback();
      ipcRenderer.on('auth:signed-out', handler);
      return () => ipcRenderer.off('auth:signed-out', handler);
    },
  },

  // Drives the custom title bar's window controls.
  win: {
    minimize: () => ipcRenderer.send('window:minimize'),
    setDashboardSizeLocked: (locked) => ipcRenderer.send('window:set-dashboard-size-locked', locked),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    close: () => ipcRenderer.send('window:close'),
    /** @returns {Function} unsubscribe */
    onMaximizedChange: (cb) => {
      const handler = (_e, isMaximized) => cb(isMaximized);
      ipcRenderer.on('window:maximized', handler);
      return () => ipcRenderer.off('window:maximized', handler);
    },
  },

  overlay: {
    /** @param {{ undetectable?: boolean }} [opts] */
    open: (opts) => ipcRenderer.invoke('overlay:open', opts),
    close: () => ipcRenderer.invoke('overlay:close'),
    setProtection: (enabled) => ipcRenderer.invoke('privacy:setUndetectable', Boolean(enabled)),
    getProtection: () => ipcRenderer.invoke('overlay:get-protection'),
    resize: (scale) => ipcRenderer.send('resize-overlay', scale),
    setScreen: (screenIndex) => ipcRenderer.send('switch-screen', screenIndex),
    getScreenCount: () => ipcRenderer.invoke('get-screen-count'),
    getAudioPrefs: () => ipcRenderer.invoke('lectureAudio:getPrefs'),
    setAudioSource: (source) => ipcRenderer.invoke('lectureAudio:setPrefs', { source }),
    onAudioSourceChanged: (callback) => {
      const handler = (_event, source) => callback(source);
      ipcRenderer.on('lectureAudio:sync-from-main', handler);
      return () => ipcRenderer.off('lectureAudio:sync-from-main', handler);
    },
    getTranscriptionLanguage: () => ipcRenderer.invoke('lectureAudio:getLanguage'),
    setTranscriptionLanguage: (language) => ipcRenderer.invoke('lectureAudio:setLanguage', language),
    /** @returns {Function} unsubscribe */
    onProtectionChanged: (cb) => {
      const handler = (_event, enabled) => cb(enabled);
      ipcRenderer.on('overlay:protection-changed', handler);
      return () => ipcRenderer.off('overlay:protection-changed', handler);
    },
  },

  privacy: {
    getVisibility: () => ipcRenderer.invoke('privacy:get-visibility'),
    /** @returns {Function} unsubscribe */
    onVisibilityChanged: (callback) => {
      const handler = (_event, state) => callback(state);
      ipcRenderer.on('privacy:visibility-changed', handler);
      return () => ipcRenderer.off('privacy:visibility-changed', handler);
    },
  },

  settings: {
    getAppLanguage: () => ipcRenderer.invoke('settings:get-app-language'),
    setAppLanguage: (preference) => ipcRenderer.invoke('settings:set-app-language', preference),
    onAppLanguageChanged: (callback) => {
      const handler = (_event, language) => callback(language);
      ipcRenderer.on('settings:app-language-changed', handler);
      return () => ipcRenderer.off('settings:app-language-changed', handler);
    },
    checkForUpdates: () => ipcRenderer.invoke('settings:check-for-updates'),
    openRelease: () => ipcRenderer.invoke('settings:open-release'),
    getResponsePreferences: () => ipcRenderer.invoke('settings:get-response-preferences'),
    setResponsePreferences: (preferences) => ipcRenderer.invoke('settings:set-response-preferences', preferences),
    getProAccess: () => ipcRenderer.invoke('settings:get-pro-access'),
    pickResponseModeFiles: (modeId) => ipcRenderer.invoke('settings:pick-response-mode-files', modeId),
    removeResponseModeFile: (modeId, attachmentId) => ipcRenderer.invoke('settings:remove-response-mode-file', modeId, attachmentId),
    getHardwareAcceleration: () => ipcRenderer.invoke('settings:get-hardware-acceleration'),
    setHardwareAcceleration: (enabled) => ipcRenderer.invoke('settings:set-hardware-acceleration', Boolean(enabled)),
    getAutoLaunch: () => ipcRenderer.invoke('settings:get-auto-launch'),
    setAutoLaunch: (enabled) => ipcRenderer.invoke('settings:set-auto-launch', Boolean(enabled)),
  },

  session: {
    get: () => ipcRenderer.invoke('assistant:get-session'),
    start: (options) => ipcRenderer.invoke('assistant:session-start', options),
    pause: () => ipcRenderer.invoke('assistant:session-pause'),
    resume: (options) => ipcRenderer.invoke('assistant:session-resume', options),
    stop: () => ipcRenderer.invoke('assistant:session-stop'),
    clearChat: () => ipcRenderer.invoke('assistant:clear-chat'),
    ask: (request) => ipcRenderer.invoke('assistant:ask', request),
    regenerateSummary: (request) => ipcRenderer.invoke('assistant:regenerate-summary', request),
    onState: (callback) => {
      const handler = (_event, snapshot) => callback(snapshot);
      ipcRenderer.on('assistant:session-state', handler);
      return () => ipcRenderer.off('assistant:session-state', handler);
    },
    onEvent: (channel, callback) => {
      const allowed = new Set([
        'assistant:session-started',
        'assistant:session-paused',
        'assistant:session-resumed',
        'assistant:screen-captured',
        'assistant:audio-transcript',
        'assistant:ai-request-started',
        'assistant:ai-response-delta',
        'assistant:ai-response',
        'assistant:ai-request-completed',
        'assistant:session-stopped',
        'assistant:session-error',
      ]);
      if (!allowed.has(channel)) return undefined;
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.off(channel, handler);
    },
  },

  keybinds: {
    get: () => ipcRenderer.invoke('keybinds:get'),
    set: (keybindMap) => ipcRenderer.invoke('keybinds:set', keybindMap),
    reset: () => ipcRenderer.invoke('keybinds:reset'),
    setRecording: (recording) => ipcRenderer.send('keybinds:recording', recording),
    onUpdated: (callback) => {
      const handler = (_event, keybindMap) => callback(keybindMap);
      ipcRenderer.on('keybinds:updated', handler);
      return () => ipcRenderer.off('keybinds:updated', handler);
    },
  },

});
