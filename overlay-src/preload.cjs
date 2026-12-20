const { contextBridge, ipcRenderer, shell } = require('electron');

// 🔒 ALLOWED IPC CHANNELS — everything else is blocked
const VALID_CHANNELS = {
  SEND: [
    'close-overlay',
    'hide-overlay',
    'overlay:drag-window',
    'set-detectable',
    'move-overlay-window',
    'switch-screen',
    'resize-overlay',
    'auth:desk-signed-in',
    'auth:close-overlay',
    'auth:session-updated',
    'assistant:session-stop',
    'assistant:transcript',
    'overlay:cancelAI',
    'window:minimize',
    'window:maximize-toggle',
    'window:close',
    'app:quit',
    'open-external-url'
  ],
  INVOKE: [
    'audio:prepare-capture',
    'get-screen-count',
    'capture-screen',
    'overlay:askAI',
    'keybinds:get',
    'keybinds:set',
    'keybinds:reset',
    'keybinds:setOverlayToggle',
    'lecture:ask',
    'privacy:setUndetectable',
    'privacy:getUndetectable',
    'lectureAudio:getPrefs',
    'settings:get-app-language',
    'settings:set-response-preferences',
    'lectureAudio:getLanguage',
    'lectureAudio:setPrefs',
    'overlay:get-session-active',
    'overlay:getDevFlags',
    'overlay:open',
    'overlay:resume-session',
    'assistant:get-session',
    'assistant:session-start',
    'assistant:session-pause',
    'assistant:session-resume',
    'assistant:session-stop',
    'assistant:clear-chat',
    'auth:get-session',
    'lecture:summarizeTranscript',
    'open:external'
  ],
  ON: [
    'overlay-visible',
    'overlay:restore-session',
    'app:open-settings',
    'window:maximized',
    'privacy:sync-from-overlay',
    'privacy:sync-from-main',
    'lectureAudio:sync-from-main',
    'lectureAudio:languageChanged',
    'settings:app-language-changed',
    'overlay:session-active',
    'overlay:trigger-send',
    'auth:deep-link',
    'auth:session',
    'auth:signed-out',
    'app:update-available',
    'app:update-downloaded',
    'keybinds:updated',
    'overlay:scroll',
    'assistant:session-state',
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
  ]
};

contextBridge.exposeInMainWorld('electron', {
  platform: process.platform,
  /** 🔒 Strictly validate URLs before opening externally */
  openExternal: (url) => {
    if (typeof url !== 'string') return;
    try {
      const protocol = new URL(url).protocol;
      if (['https:', 'http:', 'mailto:'].includes(protocol)) {
        ipcRenderer.invoke('open:external', url).catch((err) => {
          console.warn('[openExternal] Failed:', err);
        });
      }
    } catch (e) {
      console.warn('[Security] Invalid URL provided to openExternal', e);
    }
  },
  
  clipboard: {
    writeText: (text) => {
      if (typeof text === 'string') {
        require('electron').clipboard.writeText(text);
      }
    }
  },
  ipcRenderer: {
    send: (channel, ...args) => {
      if (VALID_CHANNELS.SEND.includes(channel)) {
        ipcRenderer.send(channel, ...args);
      } else {
        console.warn(`[Security] Blocked unauthorized IPC send on channel: ${channel}`);
      }
    },
    
    invoke: (channel, ...args) => {
      if (VALID_CHANNELS.INVOKE.includes(channel)) {
        return ipcRenderer.invoke(channel, ...args);
      }
      console.warn(`[Security] Blocked unauthorized IPC invoke on channel: ${channel}`);
      return Promise.reject(new Error('Unauthorized IPC channel'));
    },
    
    on: (channel, func) => {
      if (VALID_CHANNELS.ON.includes(channel)) {
        const subscription = (_event, ...args) => func(...args);
        ipcRenderer.on(channel, subscription);
        return () => ipcRenderer.removeListener(channel, subscription);
      }
      console.warn(`[Security] Blocked unauthorized IPC listener on channel: ${channel}`);
    },
    
    removeListener: (channel, func) => {
      ipcRenderer.removeListener(channel, func);
    }
  }
});
