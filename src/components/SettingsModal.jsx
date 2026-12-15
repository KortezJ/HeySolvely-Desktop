import React, { useState, useEffect } from 'react';
import { normalizeTranscriptionLanguage, TRANSCRIPTION_LANGUAGE_OPTIONS } from '../../shared/transcriptionLanguages.js';
import { appVersion } from '../../shared/appVersion.js';
import './SettingsModal.css';

/* =========================================================================
   ICONS (Exact SVGs matching the reference design)
   ========================================================================= */

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <line x1="6" y1="8" x2="6.01" y2="8" />
      <line x1="10" y1="8" x2="10.01" y2="8" />
      <line x1="14" y1="8" x2="14.01" y2="8" />
      <line x1="18" y1="8" x2="18.01" y2="8" />
      <line x1="6" y1="12" x2="6.01" y2="12" />
      <line x1="10" y1="12" x2="10.01" y2="12" />
      <line x1="14" y1="12" x2="14.01" y2="12" />
      <line x1="18" y1="12" x2="18.01" y2="12" />
      <line x1="8" y1="16" x2="16" y2="16" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 3-9.5 9.5" />
      <path d="m15.5 7.5 3 3" />
    </svg>
  );
}

function LanguageIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 8 6 6" />
      <path d="m4 14 6-6 2-3" />
      <path d="M2 5h12" />
      <path d="M7 2h1" />
      <path d="m22 22-5-10-5 10" />
      <path d="M14 18h6" />
    </svg>
  );
}

function BillingIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function HelpCenterIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="4" />
      <line x1="4.93" y1="4.93" x2="9.17" y2="9.17" />
      <line x1="14.83" y1="14.83" x2="19.07" y2="19.07" />
      <line x1="14.83" y1="9.17" x2="19.07" y2="4.93" />
      <line x1="4.93" y1="19.07" x2="9.17" y2="14.83" />
    </svg>
  );
}

function ContactSupportIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function NeutralFaceIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="9" y1="9" x2="9.01" y2="9" />
      <line x1="15" y1="9" x2="15.01" y2="9" />
      <line x1="8.5" y1="15" x2="15.5" y2="15" />
    </svg>
  );
}

/* Feature Row Icons */
function TrayDownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function HeadphonesIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="13.5" cy="6.5" r=".7" />
      <circle cx="17.5" cy="10.5" r=".7" />
      <circle cx="8.5" cy="7.5" r=".7" />
      <circle cx="6.5" cy="12.5" r=".7" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2zm0 2c4.411 0 8 3.589 8 8 0 1.967-1.597 3.563-3.563 3.563h-1.996c-1.93 0-3.668 1.502-3.668 3.432 0 .285.086.495.148.625.04.084.07.135.07.24 0 .041-.019.068-.029.083-.07.039-.336.057-.962.057-4.411 0-8-3.589-8-8s3.589-8 8-8z" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function ChevronDownIcon({ className = '' }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/* =========================================================================
   KEYBOARD SHORTCUTS ICONS & CONFIG
   ========================================================================= */

function WindowDisplayDotsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="4" />
      <path d="M7.5 12h.01M12 12h.01M16.5 12h.01" strokeWidth="2.5" />
    </svg>
  );
}

function MessageChatDotsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <circle cx="8" cy="12" r="0.8" fill="currentColor" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
      <circle cx="16" cy="12" r="0.8" fill="currentColor" />
    </svg>
  );
}

function EraserClearIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  );
}

function MicSessionIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function BoxChevronUpIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5" />
      <polyline points="8 14 12 10 16 14" />
    </svg>
  );
}

function BoxChevronDownIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5" />
      <polyline points="8 10 12 14 16 10" />
    </svg>
  );
}

function BoxChevronLeftIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5" />
      <polyline points="14 8 10 12 14 16" />
    </svg>
  );
}

function BoxChevronRightIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5" />
      <polyline points="10 8 14 12 10 16" />
    </svg>
  );
}

function ScrollUpIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="18" x2="12" y2="4" />
      <polyline points="7 9 12 4 17 9" />
      <line x1="5" y1="20" x2="19" y2="20" />
    </svg>
  );
}

function ScrollDownIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="6" x2="12" y2="20" />
      <polyline points="7 15 12 20 17 15" />
      <line x1="5" y1="4" x2="19" y2="4" />
    </svg>
  );
}

const KEYBINDS_SECTIONS = [
  {
    title: 'General',
    items: [
      {
        id: 'toggleOverlay',
        Icon: WindowDisplayDotsIcon,
        label: 'Toggle visibility of HeySolvely',
        defaultKeys: ['Ctrl', '\\'],
      },
      {
        id: 'askAi',
        Icon: MessageChatDotsIcon,
        label: 'Ask HeySolvely about your screen or audio',
        defaultKeys: ['Ctrl', '↵'],
      },
      {
        id: 'clearChat',
        Icon: EraserClearIcon,
        label: 'Clear the current conversation with HeySolvely',
        defaultKeys: ['Ctrl', 'R'],
      },
      {
        id: 'toggleSession',
        Icon: MicSessionIcon,
        label: 'Start or stop a HeySolvely session',
        defaultKeys: ['Ctrl', 'Shift', '\\'],
      },
    ],
  },
  {
    title: 'Window',
    items: [
      {
        id: 'moveUp',
        Icon: BoxChevronUpIcon,
        label: 'Move the window position up',
        defaultKeys: ['Ctrl', '↑'],
      },
      {
        id: 'moveDown',
        Icon: BoxChevronDownIcon,
        label: 'Move the window position down',
        defaultKeys: ['Ctrl', '↓'],
      },
      {
        id: 'moveLeft',
        Icon: BoxChevronLeftIcon,
        label: 'Move the window position left',
        defaultKeys: ['Ctrl', '←'],
      },
      {
        id: 'moveRight',
        Icon: BoxChevronRightIcon,
        label: 'Move the window position right',
        defaultKeys: ['Ctrl', '→'],
      },
    ],
  },
  {
    title: 'Scroll',
    items: [
      {
        id: 'scrollUp',
        Icon: ScrollUpIcon,
        label: 'Scroll the response window up',
        defaultKeys: ['Ctrl', 'Shift', '↑'],
      },
      {
        id: 'scrollDown',
        Icon: ScrollDownIcon,
        label: 'Scroll the response window down',
        defaultKeys: ['Ctrl', 'Shift', '↓'],
      },
    ],
  },
];

/* =========================================================================
   SETTINGS MODAL COMPONENT
   ========================================================================= */

export default function SettingsModal({
  isOpen,
  onClose,
  session,
  detectable = true,
  onToggleDetectable,
  trayAvailable = true,
  restartRequired = false,
  onRestart,
  relaunching = false,
  onSignOut,
}) {
  const [activeTab, setActiveTab] = useState('profile');
  const [ambientChat, setAmbientChat] = useState(() => localStorage.getItem('ambient_ai_chat') === 'true');
  const [theme, setTheme] = useState(() => localStorage.getItem('app_color_theme') || 'System');
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [hardwareAccel, setHardwareAccel] = useState(true);
  const [hardwareAccelBusy, setHardwareAccelBusy] = useState(false);
  const [hardwareAccelError, setHardwareAccelError] = useState('');
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [autoLaunchBusy, setAutoLaunchBusy] = useState(false);
  const [autoLaunchError, setAutoLaunchError] = useState('');
  const autoLaunchSupported = window.app?.platform === 'win32';
  const [updateStatus, setUpdateStatus] = useState('Check for updates');
  const [micTesting, setMicTesting] = useState(false);
  const [backgroundTheme, setBackgroundTheme] = useState(() => localStorage.getItem('background_theme') || 'transparent');
  const [overlayOpacity, setOverlayOpacity] = useState(() => Number(localStorage.getItem('overlay_opacity') || 1));
  const [overlayScale, setOverlayScale] = useState(() => Number(localStorage.getItem('overlay_scale') || 1));
  const [audioSource, setAudioSource] = useState(() => localStorage.getItem('lecture_audio_source') || 'system');
  const [transcriptionLanguage, setTranscriptionLanguage] = useState(() =>
    normalizeTranscriptionLanguage(localStorage.getItem('transcription_language')),
  );
  const [responseStyle, setResponseStyle] = useState(() => localStorage.getItem('overlay_response_style') || 'adaptive');
  const [customInstructions, setCustomInstructions] = useState(() => localStorage.getItem('overlay_custom_instructions') || '');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    window.app?.settings?.getResponsePreferences?.()
      .then((preferences) => {
        if (!active || !preferences) return;
        if (preferences.responseStyle !== undefined) setResponseStyle(preferences.responseStyle);
        if (preferences.customInstructions !== undefined) setCustomInstructions(preferences.customInstructions);
      })
      .catch((error) => console.warn('Could not load AI response preferences:', error));
    return () => { active = false; };
  }, [isOpen]);

  useEffect(() => {
    let active = true;
    window.app?.overlay?.getTranscriptionLanguage?.()
      .then((language) => {
        if (active && language) setTranscriptionLanguage(language);
      })
      .catch((error) => console.warn('Could not load the transcript language:', error));
    return () => { active = false; };
  }, []);

  const account = session?.user || {};
  const accountEmail = account.email || 'Signed-in desktop account';
  const accountName = account.user_metadata?.full_name
    || account.user_metadata?.name
    || accountEmail.split('@')[0]
    || 'HeySolvely user';
  const accountPlan = String(account.user_metadata?.plan || account.user_metadata?.subscription_plan || 'Free').toUpperCase();
  const memberSince = account.created_at
    ? new Date(account.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : 'Current account';

  const [isRendered, setIsRendered] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const [editingKeybindId, setEditingKeybindId] = useState(null);
  const [customKeybinds, setCustomKeybinds] = useState(() => {
    try {
      const saved = localStorage.getItem('cluely-custom-keybinds');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      toggleOverlay: ['Ctrl', '\\'],
      askAi: ['Ctrl', '↵'],
      clearChat: ['Ctrl', 'R'],
      toggleSession: ['Ctrl', 'Shift', '\\'],
      moveUp: ['Ctrl', '↑'],
      moveDown: ['Ctrl', '↓'],
      moveLeft: ['Ctrl', '←'],
      moveRight: ['Ctrl', '→'],
      scrollUp: ['Ctrl', 'Shift', '↑'],
      scrollDown: ['Ctrl', 'Shift', '↓'],
    };
  });

  useEffect(() => {
    if (!editingKeybindId) return;

    const handleRecordKeydown = (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setEditingKeybindId(null);
        return;
      }

      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        return;
      }

      const keys = [];
      if (e.ctrlKey) keys.push('Ctrl');
      if (e.shiftKey) keys.push('Shift');
      if (e.altKey) keys.push('Alt');
      if (e.metaKey) keys.push('Cmd');

      let mainKey = e.key.toUpperCase();
      if (e.key === 'Enter') mainKey = '↵';
      else if (e.key === 'ArrowUp') mainKey = '↑';
      else if (e.key === 'ArrowDown') mainKey = '↓';
      else if (e.key === 'ArrowLeft') mainKey = '←';
      else if (e.key === 'ArrowRight') mainKey = '→';
      else if (e.key === '\\') mainKey = '\\';
      else if (e.key === ' ') mainKey = 'Space';
      else if (e.key.length === 1) mainKey = e.key.toUpperCase();

      keys.push(mainKey);

      setCustomKeybinds((prev) => {
        const next = { ...prev, [editingKeybindId]: keys };
        try {
          localStorage.setItem('cluely-custom-keybinds', JSON.stringify(next));
        } catch {}
        return next;
      });

      setEditingKeybindId(null);
    };

    window.addEventListener('keydown', handleRecordKeydown, { capture: true });
    return () => window.removeEventListener('keydown', handleRecordKeydown, { capture: true });
  }, [editingKeybindId]);

  useEffect(() => {
    let timer;
    if (isOpen) {
      setIsRendered(true);
      const r1 = requestAnimationFrame(() => {
        const r2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
        return () => cancelAnimationFrame(r2);
      });
      return () => cancelAnimationFrame(r1);
    } else {
      setIsVisible(false);
      timer = setTimeout(() => {
        setIsRendered(false);
      }, 260);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) setActiveTab('profile');
  }, [isOpen]);

  useEffect(() => {
    void (async () => {
      try {
        const result = await window.app?.settings?.getHardwareAcceleration?.();
        if (typeof result?.enabled === 'boolean') setHardwareAccel(result.enabled);
      } catch {
        // Keep the default when the main process does not expose the setting.
      }
    })();
  }, []);

  useEffect(() => {
    if (!autoLaunchSupported) return;
    void (async () => {
      try {
        const result = await window.app?.settings?.getAutoLaunch?.();
        if (typeof result?.enabled === 'boolean') setAutoLaunch(result.enabled);
        if (result?.ok === false && result.error) setAutoLaunchError(result.error);
      } catch {
        // Keep the default when the main process does not expose the setting.
      }
    })();
  }, [autoLaunchSupported]);

  const handleClose = () => {
    onClose?.();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isVisible) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible]);

  if (!isRendered) return null;

  const handleToggleAmbient = () => {
    setAmbientChat((prev) => {
      const next = !prev;
      localStorage.setItem('ambient_ai_chat', String(next));
      return next;
    });
  };

  const handleSelectTheme = (selected) => {
    setTheme(selected);
    localStorage.setItem('app_color_theme', selected);
    setThemeDropdownOpen(false);
  };

  const handleCheckUpdates = async () => {
    if (updateStatus.startsWith('View v')) {
      await window.app?.settings?.openRelease?.();
      return;
    }
    setUpdateStatus('Checking...');
    try {
      const result = await window.app?.settings?.checkForUpdates?.();
      if (result?.status === 'available') setUpdateStatus(`View v${result.version}`);
      else if (result?.status === 'current') setUpdateStatus('Up to date');
      else setUpdateStatus('Unable to check');
      if (result?.status === 'available') return;
    } catch {
      setUpdateStatus('Unable to check');
    }
    setTimeout(() => setUpdateStatus('Check for updates'), 3000);
  };

  const handleTestMic = () => {
    setMicTesting(true);
    setTimeout(() => {
      setMicTesting(false);
    }, 2400);
  };

  const savePreference = (key, value, eventName) => {
    localStorage.setItem(key, String(value));
    if (eventName) window.dispatchEvent(new CustomEvent(eventName, { detail: value }));
  };

  const saveResponsePreferences = (preferences) => {
    window.app?.settings?.setResponsePreferences?.(preferences)
      .catch((error) => console.warn('Could not save AI response preferences:', error));
  };

  const handleToggleHardwareAcceleration = async () => {
    if (hardwareAccelBusy) return;
    const next = !hardwareAccel;
    setHardwareAccel(next);
    setHardwareAccelError('');
    setHardwareAccelBusy(true);
    try {
      const result = await window.app?.settings?.setHardwareAcceleration?.(next);
      if (result?.ok === false) {
        throw new Error(result.error || 'Could not update hardware acceleration.');
      }
    } catch (error) {
      setHardwareAccel(!next);
      setHardwareAccelError(error?.message || 'Could not update hardware acceleration.');
    } finally {
      setHardwareAccelBusy(false);
    }
  };

  const handleToggleAutoLaunch = async () => {
    if (autoLaunchBusy || !autoLaunchSupported) return;
    const next = !autoLaunch;
    setAutoLaunch(next);
    setAutoLaunchError('');
    setAutoLaunchBusy(true);
    try {
      const result = await window.app?.settings?.setAutoLaunch?.(next);
      if (result?.ok === false) {
        throw new Error(result.error || 'Could not update the startup setting.');
      }
      if (typeof result?.enabled === 'boolean') setAutoLaunch(result.enabled);
    } catch (error) {
      setAutoLaunch(!next);
      setAutoLaunchError(error?.message || 'Could not update the startup setting.');
    } finally {
      setAutoLaunchBusy(false);
    }
  };

  const handleQuitApp = () => {
    window.app?.win?.close?.();
  };

  return (
    <div
      className={`settings-backdrop ${isVisible ? 'is-visible' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="settings-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= LEFT SIDEBAR ================= */}
        <aside className="settings-sidebar">
          <div className="settings-sidebar-top">
            <button
              type="button"
              className="settings-close-btn"
              onClick={handleClose}
              aria-label="Close Settings"
              title="Close"
            >
              <XIcon />
            </button>

            <nav className="settings-nav" aria-label="Settings Categories">
              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'profile' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('profile')}
              >
                <UserIcon />
                <span>Profile</span>
              </button>

              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'general' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('general')}
              >
                <GearIcon />
                <span>General</span>
              </button>

              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'keybinds' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('keybinds')}
              >
                <KeyboardIcon />
                <span>Keybinds</span>
              </button>

              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'language' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('language')}
              >
                <LanguageIcon />
                <span>Language</span>
              </button>

              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'billing' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('billing')}
              >
                <BillingIcon />
                <span>Billing</span>
              </button>

              <div className="settings-nav-section-title">Support</div>

              <button
                type="button"
                className={`settings-nav-item ${activeTab === 'contact-support' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('contact-support')}
              >
                <ContactSupportIcon />
                <span>Contact Support</span>
              </button>
            </nav>
          </div>

          <div className="settings-sidebar-bottom">
            <button
              type="button"
              className="settings-nav-item"
              onClick={() => {
                handleClose();
                onSignOut?.();
              }}
            >
              <SignOutIcon />
              <span>Sign out</span>
            </button>

            <button
              type="button"
              className="settings-nav-item settings-quit-item"
              onClick={handleQuitApp}
            >
              <NeutralFaceIcon />
              <span>Quit</span>
            </button>
          </div>
        </aside>

        {/* ================= RIGHT MAIN PANE ================= */}
        <main className="settings-content">
          {activeTab === 'general' && (
            <div className="settings-tab-pane" key="general">
              <header className="settings-header">
                <h2 className="settings-title">General</h2>
                <p className="settings-subtitle">Customize HeySolvely works for you</p>
              </header>

              {restartRequired && (
                <div className="settings-restart-notice" role="status" aria-live="polite">
                  <div className="settings-restart-text">
                    <div className="settings-restart-title">Restart required</div>
                    <div className="settings-restart-sub">
                      Display and window settings only apply after HeySolvely restarts.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={onRestart}
                    disabled={relaunching}
                  >
                    {relaunching ? 'Restarting…' : 'Restart now'}
                  </button>
                </div>
              )}

              <div className="settings-items-stack">
                {/* HeySolvely Version */}
                <div className="settings-row">
                  <div className="settings-row-left">
                    <div className="settings-icon-box">
                      <TrayDownloadIcon />
                    </div>
                    <div className="settings-text-block">
                      <div className="settings-item-title">HeySolvely Version</div>
                      <div className="settings-item-sub">HeySolvely v{appVersion}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={handleCheckUpdates}
                  >
                    {updateStatus}
                  </button>
                </div>

                {/* Undetectable */}
                <div className="settings-row">
                  <div className="settings-row-left">
                    <div className="settings-icon-box">
                      <EyeIcon />
                    </div>
                    <div className="settings-text-block">
                      <div className="settings-item-title">Undetectable</div>
                      <div className="settings-item-sub">
                        {detectable
                          ? 'HeySolvely is visible to screen-sharing and appears in the taskbar'
                          : trayAvailable
                            ? 'HeySolvely is hidden from screen-sharing, the taskbar, and Alt-Tab'
                            : 'Screen sharing is hidden. The taskbar button stays because the tray icon is unavailable.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${!detectable ? 'is-checked' : ''}`}
                    onClick={onToggleDetectable}
                    role="switch"
                    aria-checked={!detectable}
                    aria-label="Toggle Undetectable mode"
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>

                {/* Ambient AI Chat */}
                <div className="settings-row">
                  <div className="settings-row-left">
                    <div className="settings-icon-box">
                      <HeadphonesIcon />
                    </div>
                    <div className="settings-text-block">
                      <div className="settings-item-title">Ambient AI Chat</div>
                      <div className="settings-item-sub">Chat with HeySolvely outside lectures</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${ambientChat ? 'is-checked' : ''}`}
                    onClick={handleToggleAmbient}
                    role="switch"
                    aria-checked={ambientChat}
                    aria-label="Toggle Ambient AI Chat"
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>

                {/* Color Theme */}
                <div className="settings-row">
                  <div className="settings-row-left">
                    <div className="settings-icon-box">
                      <PaletteIcon />
                    </div>
                    <div className="settings-text-block">
                      <div className="settings-item-title">Color Theme</div>
                      <div className="settings-item-sub">Use light, dark, or match your system theme</div>
                    </div>
                  </div>
                  <div className="settings-select-wrapper">
                    <button
                      type="button"
                      className="settings-select-btn"
                      onClick={() => setThemeDropdownOpen((prev) => !prev)}
                    >
                      <span>{theme}</span>
                      <ChevronDownIcon className={themeDropdownOpen ? 'rotate-180' : ''} />
                    </button>
                    {themeDropdownOpen && (
                      <div className="settings-select-menu">
                        {['System', 'Dark', 'Light'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`settings-select-option ${theme === opt ? 'is-selected' : ''}`}
                            onClick={() => handleSelectTheme(opt)}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Audio Settings */}
              <section className="settings-section">
                <header className="settings-section-header">
                  <h3 className="settings-section-title">Audio Settings</h3>
                  <p className="settings-section-sub">Test your audio input before you hop into a call</p>
                </header>

                <div className="settings-audio-card">
                  <div className="settings-audio-left">
                    <div className="settings-audio-title">Microphone Source</div>
                    <div className="settings-audio-mic-line">
                      <MicIcon />
                      <span>Default - Microphone (Razer Barracuda X 2.4) (1532:0550)</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    onClick={handleTestMic}
                  >
                    {micTesting ? 'Listening...' : 'Test Microphone'}
                  </button>
                </div>
              </section>

              {/* Assistant preferences previously duplicated in the overlay */}
              <section className="settings-section">
                <header className="settings-section-header">
                  <h3 className="settings-section-title">Assistant Preferences</h3>
                  <p className="settings-section-sub">Manage overlay appearance, lecture transcription, and response behavior here.</p>
                </header>

                <div className="settings-items-stack">
                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Overlay Theme</div>
                      <div className="settings-item-sub">Choose the overlay background style.</div>
                    </div>
                    <select
                      className="settings-select-btn"
                      value={backgroundTheme}
                      onChange={(event) => {
                        setBackgroundTheme(event.target.value);
                        savePreference('background_theme', event.target.value, 'backgroundThemeChanged');
                      }}
                    >
                      <option value="transparent">Glass</option>
                      <option value="light-black">Charcoal</option>
                    </select>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Overlay Opacity</div>
                      <div className="settings-item-sub">Adjust the overlay transparency.</div>
                    </div>
                    <div className="settings-control-inline">
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.05"
                        value={overlayOpacity}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setOverlayOpacity(value);
                          savePreference('overlay_opacity', value, 'overlayOpacityChanged');
                        }}
                      />
                      <span>{Math.round(overlayOpacity * 100)}%</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Overlay Scale</div>
                      <div className="settings-item-sub">Resize the overlay window.</div>
                    </div>
                    <div className="settings-control-inline">
                      <input
                        type="range"
                        min="0.8"
                        max="1.2"
                        step="0.05"
                        value={overlayScale}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setOverlayScale(value);
                          savePreference('overlay_scale', value, 'overlayScaleChanged');
                          window.app?.overlay?.resize?.(value);
                        }}
                      />
                      <span>{Math.round(overlayScale * 100)}%</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Transcript Audio</div>
                      <div className="settings-item-sub">Choose microphone or system audio for lectures.</div>
                    </div>
                    <select
                      className="settings-select-btn"
                      value={audioSource}
                      onChange={(event) => {
                        setAudioSource(event.target.value);
                        savePreference('lecture_audio_source', event.target.value, 'lectureAudioSourceChanged');
                        window.app?.overlay?.setAudioSource?.(event.target.value);
                      }}
                    >
                      <option value="system">System audio</option>
                      <option value="microphone">Microphone</option>
                    </select>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Transcript Language</div>
                      <div className="settings-item-sub">Choose the language used for lecture transcription.</div>
                    </div>
                    <select
                      className="settings-select-btn"
                      aria-label="Transcript Language"
                      value={transcriptionLanguage}
                      onChange={(event) => {
                        const language = event.target.value;
                        setTranscriptionLanguage(language);
                        savePreference('transcription_language', language);
                        window.app?.overlay?.setTranscriptionLanguage?.(language)
                          .catch((error) => console.warn('Could not save the transcript language:', error));
                      }}
                    >
                      {TRANSCRIPTION_LANGUAGE_OPTIONS.map(({ value, label }) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Response Style</div>
                      <div className="settings-item-sub">Choose how HeySolvely explains answers.</div>
                    </div>
                    <select
                      className="settings-select-btn"
                      aria-label="Response Style"
                      value={responseStyle}
                      onChange={(event) => {
                        const style = event.target.value;
                        setResponseStyle(style);
                        savePreference('overlay_response_style', style);
                        saveResponsePreferences({ responseStyle: style });
                      }}
                    >
                      <option value="adaptive">Adaptive</option>
                      <option value="concise">Concise</option>
                      <option value="steps">Step-by-step</option>
                      <option value="tutor">Tutor</option>
                      <option value="hints">Hints</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>

                  <div className="settings-row">
                    <div className="settings-text-block">
                      <div className="settings-item-title">Custom Response Instructions</div>
                      <div className="settings-item-sub">Optional preferences for tone, format, or teaching style.</div>
                    </div>
                    <textarea
                      className="settings-preference-textarea"
                      aria-label="Custom Response Instructions"
                      value={customInstructions}
                      maxLength={1200}
                      placeholder="Example: use short steps and explain symbols briefly."
                      onChange={(event) => {
                        const value = event.target.value.slice(0, 1200);
                        setCustomInstructions(value);
                        savePreference('overlay_custom_instructions', value);
                        saveResponsePreferences({ customInstructions: value });
                      }}
                    />
                  </div>
                </div>
              </section>

              {/* Advanced */}
              <section className="settings-section">
                <button
                  type="button"
                  className="settings-accordion-header"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                >
                  <div className="settings-accordion-text">
                    <div className="settings-section-title">Advanced</div>
                    <div className="settings-section-sub">Configure additional HeySolvely features</div>
                  </div>
                  <ChevronDownIcon className={advancedOpen ? 'rotate-180' : ''} />
                </button>

                {advancedOpen && (
                  <div className="settings-accordion-body">
                    <div className="settings-row">
                      <div className="settings-text-block">
                        <div className="settings-item-title">Hardware Acceleration</div>
                        <div className={`settings-item-sub ${hardwareAccelError ? 'is-error' : ''}`}>
                          {hardwareAccelError || 'Use GPU for ultra-fluid rendering and captures'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`settings-switch ${hardwareAccel ? 'is-checked' : ''}`}
                        onClick={handleToggleHardwareAcceleration}
                        disabled={hardwareAccelBusy}
                        role="switch"
                        aria-checked={hardwareAccel}
                      >
                        <span className="settings-switch-thumb" />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-text-block">
                        <div className="settings-item-title">Auto-Launch on Startup</div>
                        <div className={`settings-item-sub ${autoLaunchError ? 'is-error' : ''}`}>
                          {autoLaunchError
                            || (autoLaunchSupported
                              ? 'Start HeySolvely when Windows boots'
                              : 'Available in the installed Windows app')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`settings-switch ${autoLaunch ? 'is-checked' : ''}`}
                        onClick={handleToggleAutoLaunch}
                        disabled={autoLaunchBusy || !autoLaunchSupported}
                        role="switch"
                        aria-checked={autoLaunch}
                      >
                        <span className="settings-switch-thumb" />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}


          {activeTab === 'keybinds' && (
            <div className="settings-tab-pane" key="keybinds">
              <header className="keybinds-header">
                <h2 className="keybinds-title">Keyboard shortcuts</h2>
                <p className="keybinds-subtitle">
                  HeySolvely works with these easy to remember commands. Click any of the keybinds to edit.
                </p>
              </header>

              <div className="keybinds-container">
                {KEYBINDS_SECTIONS.map((section) => (
                  <div className="keybinds-section" key={section.title}>
                    <div className="keybinds-section-title">{section.title}</div>
                    <div className="keybinds-list">
                      {section.items.map((item) => {
                        const keys = customKeybinds[item.id] || item.defaultKeys;
                        const isEditing = editingKeybindId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`keybind-row ${isEditing ? 'is-editing' : ''}`}
                            onClick={() => setEditingKeybindId(isEditing ? null : item.id)}
                            title="Click to edit keybind"
                          >
                            <div className="keybind-row-left">
                              <div className="keybind-icon">
                                <item.Icon />
                              </div>
                              <span className="keybind-label">{item.label}</span>
                            </div>
                            <div className="keybind-keys">
                              {isEditing ? (
                                <span className="key-badge is-recording">Press keys...</span>
                              ) : (
                                keys.map((k, idx) => (
                                  <span key={idx} className="key-badge">
                                    {k}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="settings-tab-pane" key="profile">
              <header className="settings-header">
                <h2 className="settings-title">Profile</h2>
                <p className="settings-subtitle">You are signed in to this HeySolvely desktop account.</p>
              </header>
              <div className="settings-audio-card profile-account-card">
                <div className="profile-avatar" aria-hidden="true">
                  {accountName.slice(0, 1).toUpperCase()}
                </div>
                <div className="settings-audio-left">
                  <div className="settings-audio-title">{accountName}</div>
                  <div className="settings-item-sub">{accountEmail}</div>
                </div>
                <span className="settings-badge-pro">{accountPlan} PLAN</span>
              </div>
              <div className="settings-items-stack profile-details-stack">
                <div className="settings-row">
                  <div className="settings-text-block">
                    <div className="settings-item-title">Account status</div>
                    <div className="settings-item-sub">Authenticated and ready to sync sessions</div>
                  </div>
                  <span className="settings-status-badge">Signed in</span>
                </div>
                <div className="settings-row">
                  <div className="settings-text-block">
                    <div className="settings-item-title">Member since</div>
                    <div className="settings-item-sub">{memberSince}</div>
                  </div>
                  <span className="settings-item-sub">{account.id ? `ID ${account.id.slice(0, 8)}…` : ''}</span>
                </div>
              </div>
            </div>
          )}


          {activeTab === 'language' && (
            <div className="settings-tab-pane" key="language">
              <header className="settings-header">
                <h2 className="settings-title">Language</h2>
                <p className="settings-subtitle">Choose your preferred language for explanations</p>
              </header>
              <div className="settings-row">
                <div className="settings-text-block">
                  <div className="settings-item-title">Display & Explanation Language</div>
                  <div className="settings-item-sub">Solutions will be presented in this language</div>
                </div>
                <span className="settings-btn-secondary">English (US)</span>
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="settings-tab-pane" key="billing">
              <header className="settings-header">
                <h2 className="settings-title">Billing & Subscription</h2>
                <p className="settings-subtitle">Manage your subscription, invoices, and tier</p>
              </header>
              <div className="settings-audio-card">
                <div className="settings-audio-left">
                  <div className="settings-audio-title">HeySolvely Pro</div>
                  <div className="settings-item-sub">Unlimited solving, step-by-step proofs, and screen detection protection</div>
                </div>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={() => window.open?.('https://heysolvely.com/pricing', '_blank')}
                >
                  Manage Plan
                </button>
              </div>
            </div>
          )}

          {activeTab === 'contact-support' && (
            <div className="settings-tab-pane" key="contact-support">
              <header className="settings-header">
                <h2 className="settings-title">Contact Support</h2>
                <p className="settings-subtitle">We are here to help 24/7 with any questions</p>
              </header>
              <div className="settings-audio-card">
                <div className="settings-audio-left">
                  <div className="settings-audio-title">Email HeySolvely Support</div>
                  <div className="settings-item-sub">Average response time is under 15 minutes</div>
                </div>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={() => window.open?.('mailto:support@heysolvely.com', '_blank')}
                >
                  support@heysolvely.com
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
