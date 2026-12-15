import React, { useState, useEffect, useCallback, useRef } from 'react';
import { normalizeTranscriptionLanguage, TRANSCRIPTION_LANGUAGE_OPTIONS } from '../../shared/transcriptionLanguages.js';
import { isResponseLanguage, RESPONSE_LANGUAGE_OPTIONS } from '../../shared/responseLanguages.js';
import './SettingsModal.css';

/* =========================================================================
   ICONS (Exact SVGs matching the reference design)
   ========================================================================= */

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
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

const BILLING_WEB_ORIGIN = String(import.meta.env.VITE_BILLING_WEB_URL || 'https://www.heysolvely.com').replace(/\/+$/, '');
const PRICING_URL = `${BILLING_WEB_ORIGIN}/pricing`;
const PRICING_API_URL = `${BILLING_WEB_ORIGIN}/api/pricing`;
const BILLING_PLANS = [
  {
    id: 'monthly',
    name: 'Monthly',
    price: '$19.99',
    cadence: 'per month',
    description: 'Flexible access for ongoing study.',
    action: 'Choose monthly',
  },
  {
    id: 'quarterly',
    name: '3-Month',
    price: '$49.99',
    cadence: 'every 3 months',
    description: 'A semester-friendly study plan.',
    action: 'Choose 3-month',
  },
  {
    id: 'annual',
    name: 'Annual',
    price: '$179.99',
    cadence: 'per year',
    description: 'Best value for the full school year.',
    action: 'Choose annual',
    featured: true,
  },
];

const SETTINGS_TABS = [
  { id: 'profile', label: 'Account', Icon: UserIcon, description: 'View your signed-in account and plan.' },
  { id: 'general', label: 'General', Icon: GearIcon, description: 'Manage the desktop app, window visibility, audio, and overlay appearance.' },
  {
    id: 'language',
    label: 'Language',
    Icon: LanguageIcon,
    description: 'Choose the languages HeySolvely listens to and writes in.',
  },
  {
    id: 'ai-responses',
    label: 'Modes',
    Icon: MessageChatDotsIcon,
    description: 'Set the context and defaults HeySolvely uses when answering.',
  },
  {
    id: 'keybinds',
    label: 'Shortcuts',
    title: 'Keyboard shortcuts',
    Icon: KeyboardIcon,
    description: 'Select a shortcut to edit it, then press the new key combination.',
  },
  {
    id: 'billing',
    label: 'Billing',
    title: 'Choose your plan',
    Icon: BillingIcon,
    description: 'Choose a plan for the web and desktop app. Checkout opens in your browser.',
  },
];

function SettingsGroup({ title, children }) {
  return (
    <section className="settings-section">
      <h3 className="settings-section-title">{title}</h3>
      <div className="settings-items-stack">{children}</div>
    </section>
  );
}

function SettingRow({ title, description, className = '', children }) {
  return (
    <div className={`settings-row ${className}`}>
      <div className="settings-text-block">
        <div className="settings-item-title">{title}</div>
        {description && <div className="settings-item-sub">{description}</div>}
      </div>
      {children}
    </div>
  );
}

export function SettingsNavigation({ activeTab, onTabChange, onSignOut, onContactSupport }) {
  return (
    <>
      <div className="dashboard-sidebar-settings">
        {SETTINGS_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className="dashboard-sidebar-link"
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onTabChange(id)}
          >
            <Icon />
            <span className="dashboard-sidebar-label">{label}</span>
          </button>
        ))}
        <button type="button" className="dashboard-sidebar-link" aria-haspopup="dialog" onClick={onContactSupport}>
          <ContactSupportIcon />
          <span className="dashboard-sidebar-label">Contact Support</span>
        </button>
      </div>
      <div className="dashboard-sidebar-footer">
        <button type="button" className="dashboard-sidebar-link" onClick={onSignOut}>
          <SignOutIcon />
          <span className="dashboard-sidebar-label">Sign out</span>
        </button>
        <button type="button" className="dashboard-sidebar-link settings-quit-item" onClick={() => window.app?.win?.close?.()}>
          <NeutralFaceIcon />
          <span className="dashboard-sidebar-label">Quit</span>
        </button>
      </div>
    </>
  );
}

export function ContactSupportDialog({ accessToken, onClose }) {
  const dialogRef = useRef(null);
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function send(event) {
    event.preventDefault();
    if (sending || !subject || !message.trim() || !accessToken) return;
    setSending(true);
    setError('');
    try {
      const response = await fetch(`${BILLING_WEB_ORIGIN}/api/contact-support`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, message }),
        signal: AbortSignal.timeout(20_000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw new Error(result?.error || 'Your message could not be sent. Please try again.');
      setSent(true);
    } catch (failure) {
      setError(failure.name === 'TimeoutError' ? 'The request timed out. Check before retrying.' : failure.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      className="settings-content support-dialog"
      ref={dialogRef}
      aria-labelledby="support-title"
      onClose={onClose}
      onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation(); }}
      onCancel={(event) => { if (sending) event.preventDefault(); }}
    >
      <form onSubmit={send}>
        <h2 id="support-title" className="settings-title">Contact Support</h2>
        {sent ? (
          <p className="settings-subtitle" role="status">Message sent. Our team can reply to your account email.</p>
        ) : (
          <>
            <label htmlFor="support-subject">Subject</label>
            <select id="support-subject" className="settings-select-btn" required value={subject} disabled={sending} onChange={(event) => setSubject(event.target.value)}>
              <option value="" disabled>Choose a subject</option>
              {['Technical issue', 'Account', 'Billing', 'Feedback', 'Other'].map((option) => <option key={option}>{option}</option>)}
            </select>
            <label htmlFor="support-message">Message</label>
            <textarea id="support-message" className="settings-preference-textarea" required maxLength={4000} disabled={sending} value={message} onChange={(event) => setMessage(event.target.value)} />
            {(!accessToken || error) && <p className="settings-inline-error" role="status">{error || 'Sign in to send a message to support.'}</p>}
          </>
        )}
        <div className="support-dialog-actions">
          <button type="button" className="settings-btn-secondary" disabled={sending} onClick={() => dialogRef.current?.close()}>{sent ? 'Done' : 'Cancel'}</button>
          {!sent && (
            <button type="submit" className="settings-btn-secondary support-send" disabled={sending || !accessToken || !subject || !message.trim()}>
              {sending ? 'Sending…' : 'Send'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

export default function SettingsPane({
  activeTab,
  onClose,
  session,
  detectable = true,
  onToggleDetectable,
  trayAvailable = true,
  restartRequired = false,
  onRestart,
  relaunching = false,
}) {
  const isOpen = activeTab !== null;
  const [hardwareAccel, setHardwareAccel] = useState(true);
  const [hardwareAccelBusy, setHardwareAccelBusy] = useState(false);
  const [hardwareAccelError, setHardwareAccelError] = useState('');
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [autoLaunchBusy, setAutoLaunchBusy] = useState(false);
  const [autoLaunchError, setAutoLaunchError] = useState('');
  const autoLaunchSupported = window.app?.platform === 'win32';
  const [updateStatus, setUpdateStatus] = useState('Check for updates');
  const [updateState, setUpdateState] = useState('idle');
  const [updateDetail, setUpdateDetail] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [backgroundTheme, setBackgroundTheme] = useState(() => localStorage.getItem('background_theme') || 'transparent');
  const [overlayOpacity, setOverlayOpacity] = useState(() => Number(localStorage.getItem('overlay_opacity') || 1));
  const [overlayScale, setOverlayScale] = useState(() => Number(localStorage.getItem('overlay_scale') || 1));
  const [audioSource, setAudioSource] = useState(() =>
    localStorage.getItem('lecture_audio_source') === 'microphone' ? 'microphone' : 'system',
  );
  const [transcriptionLanguage, setTranscriptionLanguage] = useState(() =>
    normalizeTranscriptionLanguage(localStorage.getItem('transcription_language')),
  );
  const [responseLanguage, setResponseLanguage] = useState(() => {
    const language = localStorage.getItem('overlay_response_language');
    return isResponseLanguage(language) ? language : 'auto';
  });
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  const [preferenceError, setPreferenceError] = useState(null);
  const [responseStyle, setResponseStyle] = useState(() => localStorage.getItem('overlay_response_style') || 'adaptive');
  const [customInstructions, setCustomInstructions] = useState(() => localStorage.getItem('overlay_custom_instructions') || '');
  const [billingPass, setBillingPass] = useState(null);
  const [billingStatus, setBillingStatus] = useState('idle');
  const [pricingPlans, setPricingPlans] = useState(BILLING_PLANS);
  const [billingCycle, setBillingCycle] = useState('monthly');

  const refreshBillingStatus = useCallback(async () => {
    const accessToken = session?.access_token;
    if (!accessToken) {
      setBillingPass(null);
      setBillingStatus('idle');
      return;
    }

    setBillingStatus('loading');
    try {
      const response = await fetch(`${BILLING_WEB_ORIGIN}/api/pass-status`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || `Billing status request failed (${response.status}).`);
      setBillingPass(payload?.pass?.status === 'active' ? payload.pass : null);
      setBillingStatus('ready');
    } catch (error) {
      console.warn('Could not refresh billing status:', error?.message || error);
      setBillingPass(null);
      setBillingStatus('error');
    }
  }, [session?.access_token]);

  useEffect(() => {
    if (!isOpen) return undefined;
    void refreshBillingStatus();
    window.addEventListener('focus', refreshBillingStatus);
    return () => window.removeEventListener('focus', refreshBillingStatus);
  }, [isOpen, refreshBillingStatus]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    fetch(PRICING_API_URL, { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(payload?.plans)) throw new Error(`Pricing request failed (${response.status}).`);
        const fallbackById = new Map(BILLING_PLANS.map((plan) => [plan.id, plan]));
        const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
        const plans = payload.plans
          .filter((plan) => plan && typeof plan.id === 'string' && Number.isFinite(plan.price))
          .map((plan) => {
            const fallback = fallbackById.get(plan.id);
            return {
              id: plan.id,
              name: typeof plan.name === 'string' ? plan.name : fallback?.name || plan.id,
              price: formatter.format(plan.price / 100),
              cadence: typeof plan.period === 'string' ? plan.period : fallback?.cadence || '',
              description: typeof plan.description === 'string' ? plan.description : fallback?.description || '',
              action: fallback?.action || `Choose ${plan.name || plan.id}`,
              featured: plan.id === 'annual',
            };
          });
        if (active && plans.length) setPricingPlans(plans);
      })
      .catch((error) => console.warn('Could not refresh canonical pricing:', error?.message || error));
    return () => { active = false; };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    window.app?.settings?.getResponsePreferences?.()
      .then((preferences) => {
        if (!active || !preferences) return;
        if (preferences.responseStyle !== undefined) setResponseStyle(preferences.responseStyle);
        if (preferences.customInstructions !== undefined) setCustomInstructions(preferences.customInstructions);
        if (isResponseLanguage(preferences.responseLanguage)) setResponseLanguage(preferences.responseLanguage);
      })
      .catch((error) => console.warn('Could not load AI response preferences:', error));
    return () => { active = false; };
  }, [isOpen]);

  useEffect(() => {
    let active = true;
    const overlay = window.app?.overlay;
    const applyAudioSource = (source) => {
      if (source !== 'system' && source !== 'microphone') return;
      setAudioSource(source);
      localStorage.setItem('lecture_audio_source', source);
    };
    let acceptInitialSource = true;
    const unsubscribe = overlay?.onAudioSourceChanged?.((source) => {
      acceptInitialSource = false;
      applyAudioSource(source);
    });
    overlay?.getAudioPrefs?.()
      .then((preferences) => {
        if (active && acceptInitialSource) applyAudioSource(preferences?.source);
      })
      .catch((error) => console.warn('Could not load the transcript audio source:', error));
    overlay?.getTranscriptionLanguage?.()
      .then((language) => {
        if (active && language) setTranscriptionLanguage(normalizeTranscriptionLanguage(language));
      })
      .catch((error) => console.warn('Could not load the transcript language:', error));
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const account = session?.user || {};
  const accountEmail = account.email || 'Signed-in desktop account';
  const accountName = account.user_metadata?.full_name
    || account.user_metadata?.name
    || accountEmail.split('@')[0]
    || 'HeySolvely user';
  const profilePlan = account.user_metadata?.plan || account.user_metadata?.subscription_plan;
  const accountPlan = String(
    billingStatus === 'ready' ? (billingPass?.plan || 'Free') : (profilePlan || 'Free'),
  ).toUpperCase();
  const memberSince = account.created_at
    ? new Date(account.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : 'Current account';

  const openPricingInBrowser = () => {
    const openExternal = window.app?.openExternal;
    if (typeof openExternal === 'function') {
      void openExternal(PRICING_URL);
      return;
    }
    window.open?.(PRICING_URL, '_blank', 'noopener,noreferrer');
  };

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
    if (activeTab !== 'keybinds') setEditingKeybindId(null);
  }, [activeTab]);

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

  useEffect(() => {
    if (!isOpen || editingKeybindId) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingKeybindId, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    const removeUpdateReady = window.app?.updates?.onReady?.(({ version } = {}) => {
      setUpdateState('ready');
      setUpdateStatus('Restart to update');
      setUpdateDetail(`v${version || 'new'} is ready. HeySolvely will reopen automatically.`);
    });
    const versionRequest = window.app?.version?.();
    if (!versionRequest) return () => {
      active = false;
      removeUpdateReady?.();
    };
    versionRequest.then((version) => {
      if (active && typeof version === 'string') setAppVersion(version);
    }).catch(() => {});
    return () => {
      active = false;
      removeUpdateReady?.();
    };
  }, [isOpen]);

  const handleCheckUpdates = async () => {
    setUpdateState('checking');
    setUpdateStatus('Checking…');
    setUpdateDetail('Checking the HeySolvely release service…');

    try {
      const result = await window.app?.updates?.check?.();
      if (!result?.ok) throw new Error(result?.error || 'Could not contact the update service.');

      if (result.ready) {
        setUpdateState('ready');
        setUpdateStatus('Restart to update');
        setUpdateDetail(`v${result.remoteVersion} is ready. HeySolvely will reopen automatically.`);
        return;
      }

      if (result.available) {
        if (!result.canInstall) {
          setUpdateState('unavailable');
          setUpdateStatus(`Update available · v${result.remoteVersion}`);
          setUpdateDetail('A packaged Windows build is required to install this update.');
        } else {
          setUpdateState('available');
          setUpdateStatus(`Download v${result.remoteVersion}`);
          setUpdateDetail(`A newer version is ready. You are using v${result.currentVersion}.`);
        }
        return;
      }

      setUpdateState('idle');
      setUpdateStatus('Check for updates');
      setUpdateDetail(`You are up to date${result.remoteVersion ? ` · v${result.remoteVersion}` : ''}.`);
    } catch (error) {
      setUpdateState('idle');
      setUpdateStatus('Try again');
      setUpdateDetail(error?.message || 'Could not contact the update service.');
    }
  };

  const handleUpdateAction = async () => {
    if (updateState === 'available') {
      setUpdateState('downloading');
      setUpdateStatus('Downloading…');
      setUpdateDetail('Downloading and verifying the new desktop build…');
      try {
        const result = await window.app?.updates?.download?.();
        if (!result?.ok) throw new Error(result?.error || 'Could not download the update.');
        setUpdateState('ready');
        setUpdateStatus('Restart to update');
        setUpdateDetail(`v${result.version} is ready. HeySolvely will reopen automatically.`);
      } catch (error) {
        setUpdateState('idle');
        setUpdateStatus('Try again');
        setUpdateDetail(error?.message || 'Could not download the update.');
      }
      return;
    }

    if (updateState === 'ready') {
      setUpdateState('installing');
      setUpdateStatus('Restarting…');
      setUpdateDetail('Installing the verified update and reopening HeySolvely…');
      const result = await window.app?.updates?.install?.();
      if (!result?.ok) {
        setUpdateState('ready');
        setUpdateStatus('Restart to update');
        setUpdateDetail(result?.error || 'Could not install the update.');
      }
      return;
    }

    await handleCheckUpdates();
  };

  const savePreference = (key, value, eventName) => {
    localStorage.setItem(key, String(value));
    if (eventName) window.dispatchEvent(new CustomEvent(eventName, { detail: value }));
  };

  const saveResponsePreferences = (preferences) => {
    window.app?.settings?.setResponsePreferences?.(preferences)
      .catch((error) => console.warn('Could not save AI response preferences:', error));
  };

  const changePreference = async (value, key, setValue, save) => {
    setPreferenceBusy(true);
    setPreferenceError(null);
    try {
      const result = await save(value);
      if (result?.ok === false) throw new Error(result.error || 'Could not save this preference.');
      savePreference(key, value);
      setValue(value);
    } catch (error) {
      setPreferenceError({ tab: activeTab, message: error?.message || 'Could not save this preference.' });
    } finally {
      setPreferenceBusy(false);
    }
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

  const currentTab = SETTINGS_TABS.find(({ id }) => id === activeTab);
  if (!currentTab) return null;
  const recurringPlans = pricingPlans.filter(({ id }) => id === 'monthly' || id === 'annual');
  const recurringPlan = recurringPlans.find(({ id }) => id === billingCycle) ?? recurringPlans[0];
  const billingCards = [
    ...(recurringPlan ? [{ key: 'recurring', plan: recurringPlan }] : []),
    ...pricingPlans.filter(({ id }) => id !== 'monthly' && id !== 'annual').map((plan) => ({ key: plan.id, plan })),
  ];

  return (
    <section key={activeTab} className={`settings-content${activeTab === 'billing' ? ' settings-content--billing' : ''}`} aria-labelledby="settings-page-title">
      <div className="settings-tab-pane">
        <header className="settings-header">
          <h2 id="settings-page-title" className="settings-title">{currentTab.title || currentTab.label}</h2>
          <p className="settings-subtitle">{currentTab.description}</p>
        </header>

        {preferenceError?.tab === activeTab && (
          <p className="settings-inline-error" role="status">{preferenceError.message}</p>
        )}

        {activeTab === 'general' && (
          <>
            {restartRequired && (
              <div className="settings-restart-notice" role="status">
                <div className="settings-restart-text">
                  <div className="settings-restart-title">Restart required</div>
                  <div className="settings-restart-sub">Your changes take effect after HeySolvely restarts.</div>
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

            <SettingsGroup title="Desktop app">
              <SettingRow
                title="App version"
                description={<span role="status">{updateDetail || (appVersion ? `Version ${appVersion}` : 'Check for the latest version of HeySolvely.')}</span>}
              >
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleUpdateAction}
                  disabled={['checking', 'downloading', 'installing', 'unavailable'].includes(updateState)}
                >
                  {updateStatus}
                </button>
              </SettingRow>

              <SettingRow
                title="Open at startup"
                description={autoLaunchError
                  ? <span className="is-error">{autoLaunchError}</span>
                  : autoLaunchSupported
                    ? 'Start HeySolvely when you sign in to Windows.'
                    : 'Available in the installed Windows app.'}
              >
                <button
                  type="button"
                  className={`settings-switch ${autoLaunch ? 'is-checked' : ''}`}
                  onClick={handleToggleAutoLaunch}
                  disabled={autoLaunchBusy || !autoLaunchSupported}
                  role="switch"
                  aria-checked={autoLaunch}
                  aria-label="Open at startup"
                >
                  <span className="settings-switch-thumb" />
                </button>
              </SettingRow>

              <SettingRow
                title="Hardware acceleration"
                description={hardwareAccelError
                  ? <span className="is-error">{hardwareAccelError}</span>
                  : 'Use your graphics processor for rendering and screen capture.'}
              >
                <button
                  type="button"
                  className={`settings-switch ${hardwareAccel ? 'is-checked' : ''}`}
                  onClick={handleToggleHardwareAcceleration}
                  disabled={hardwareAccelBusy}
                  role="switch"
                  aria-checked={hardwareAccel}
                  aria-label="Hardware acceleration"
                >
                  <span className="settings-switch-thumb" />
                </button>
              </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Window visibility">
              <SettingRow
                title="Undetectable mode"
                description={detectable
                  ? 'HeySolvely can appear in screen sharing and in the taskbar.'
                  : trayAvailable
                    ? 'HeySolvely is hidden from screen sharing, the taskbar, and Alt-Tab.'
                    : 'HeySolvely is hidden from screen sharing. The taskbar button stays visible while the tray icon is unavailable.'}
              >
                <button
                  type="button"
                  className={`settings-switch ${!detectable ? 'is-checked' : ''}`}
                  onClick={onToggleDetectable}
                  role="switch"
                  aria-checked={!detectable}
                  aria-label="Undetectable mode"
                >
                  <span className="settings-switch-thumb" />
                </button>
              </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Audio">
              <SettingRow title="Audio source" description="Use system audio or your microphone for live transcription." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Audio source"
                  value={audioSource}
                  disabled={preferenceBusy}
                  onChange={(event) => void changePreference(
                    event.target.value, 'lecture_audio_source', setAudioSource,
                    (value) => window.app?.overlay?.setAudioSource?.(value),
                  )}
                >
                  <option value="system">System audio</option>
                  <option value="microphone">Microphone</option>
                </select>
              </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Overlay appearance">
              <SettingRow title="Theme" description="Choose Glass or Charcoal for the overlay." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Overlay theme"
                  value={backgroundTheme}
                  onChange={(event) => {
                    setBackgroundTheme(event.target.value);
                    savePreference('background_theme', event.target.value, 'backgroundThemeChanged');
                  }}
                >
                  <option value="transparent">Glass</option>
                  <option value="light-black">Charcoal</option>
                </select>
              </SettingRow>

              <SettingRow title="Opacity" description="Adjust how transparent the overlay appears." className="settings-row--field">
                <div className="settings-control-inline">
                  <input
                    id="settings-overlay-opacity"
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    aria-label="Overlay opacity"
                    aria-valuetext={`${Math.round(overlayOpacity * 100)}%`}
                    value={overlayOpacity}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setOverlayOpacity(value);
                      savePreference('overlay_opacity', value, 'overlayOpacityChanged');
                    }}
                  />
                  <output htmlFor="settings-overlay-opacity">{Math.round(overlayOpacity * 100)}%</output>
                </div>
              </SettingRow>

              <SettingRow title="Scale" description="Adjust the size of the overlay window." className="settings-row--field">
                <div className="settings-control-inline">
                  <input
                    id="settings-overlay-scale"
                    type="range"
                    min="0.8"
                    max="1.2"
                    step="0.05"
                    aria-label="Overlay scale"
                    aria-valuetext={`${Math.round(overlayScale * 100)}%`}
                    value={overlayScale}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setOverlayScale(value);
                      savePreference('overlay_scale', value, 'overlayScaleChanged');
                      window.app?.overlay?.resize?.(value);
                    }}
                  />
                  <output htmlFor="settings-overlay-scale">{Math.round(overlayScale * 100)}%</output>
                </div>
              </SettingRow>
            </SettingsGroup>
          </>
        )}

        {activeTab === 'language' && (
          <SettingsGroup title="Input and output">
              <SettingRow title="Transcript language" description="Choose the language spoken in your audio or let HeySolvely detect it." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Transcript language"
                  value={transcriptionLanguage}
                  disabled={preferenceBusy}
                  onChange={(event) => void changePreference(
                    event.target.value, 'transcription_language', setTranscriptionLanguage,
                    (value) => window.app?.overlay?.setTranscriptionLanguage?.(value),
                  )}
                >
                  {TRANSCRIPTION_LANGUAGE_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </SettingRow>

              <SettingRow title="Response language" description="Set the language for AI answers and summaries." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Response language"
                  value={responseLanguage}
                  disabled={preferenceBusy}
                  onChange={(event) => void changePreference(
                    event.target.value, 'overlay_response_language', setResponseLanguage,
                    (value) => window.app?.settings?.setResponsePreferences?.({ responseLanguage: value }),
                  )}
                >
                  {RESPONSE_LANGUAGE_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </SettingRow>
          </SettingsGroup>
        )}

        {activeTab === 'ai-responses' && (
          <>
            <SettingsGroup title="Custom instructions">
              <SettingRow title="What should HeySolvely know?" description="Add context about what you’re studying, your experience level, or how you want answers explained." className="settings-row--stacked">
                <textarea
                  className="settings-preference-textarea"
                  aria-label="Custom response instructions"
                  value={customInstructions}
                  maxLength={1200}
                  placeholder="I’m taking introductory calculus. Define unfamiliar symbols and use short steps."
                  dir="auto"
                  onChange={(event) => {
                    const value = event.target.value.slice(0, 1200);
                    setCustomInstructions(value);
                    savePreference('overlay_custom_instructions', value);
                    saveResponsePreferences({ customInstructions: value });
                  }}
                />
              </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Response defaults">
              <SettingRow title="Response style" description="Choose how much detail you want in an answer." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Response style"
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
              </SettingRow>
            </SettingsGroup>
          </>
        )}

        {activeTab === 'keybinds' && KEYBINDS_SECTIONS.map((section) => (
          <SettingsGroup title={section.title} key={section.title}>
            {section.items.map((item) => {
              const keys = customKeybinds[item.id] || item.defaultKeys;
              const isEditing = editingKeybindId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-row keybind-row ${isEditing ? 'is-editing' : ''}`}
                  aria-pressed={isEditing}
                  onClick={() => setEditingKeybindId(isEditing ? null : item.id)}
                >
                  <span className="keybind-row-left">
                    <span className="keybind-icon" aria-hidden="true"><item.Icon /></span>
                    <span className="keybind-label">{item.label}</span>
                  </span>
                  <span className="keybind-keys">
                    {isEditing ? (
                      <span className="key-badge is-recording">Press keys…</span>
                    ) : keys.map((key, index) => (
                      <kbd key={index} className="key-badge">{key}</kbd>
                    ))}
                  </span>
                </button>
              );
            })}
          </SettingsGroup>
        ))}

        {activeTab === 'profile' && (
          <>
            <div className="settings-items-stack">
              <div className="settings-row">
                <div className="profile-identity">
                  <div className="profile-avatar" aria-hidden="true">{accountName.slice(0, 1).toUpperCase()}</div>
                  <div className="settings-text-block">
                    <div className="settings-item-title" dir="auto">{accountName}</div>
                    <div className="settings-item-sub">{accountEmail}</div>
                  </div>
                </div>
                <span className="settings-badge-pro">{accountPlan} PLAN</span>
              </div>
            </div>
            <SettingsGroup title="Account details">
              <SettingRow title="Account status">
                <span className="settings-status-badge">Signed in</span>
              </SettingRow>
              <SettingRow title="Member since">
                <span className="settings-value">{memberSince}</span>
              </SettingRow>
              {account.id && (
                <SettingRow title="Account ID">
                  <span className="settings-value">{account.id.slice(0, 8)}…</span>
                </SettingRow>
              )}
            </SettingsGroup>
          </>
        )}

        {activeTab === 'billing' && (
          <>
            <section className="billing-plans" aria-label="Solvely subscription plans">
              {recurringPlan && recurringPlans.length > 1 && (
                <div className="billing-cycle-toggle" role="group" aria-label="Billing cycle">
                  {[['monthly', 'Monthly'], ['annual', 'Yearly']].map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={recurringPlan.id === id} onClick={() => setBillingCycle(id)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className="billing-plan-grid">
                {billingCards.map(({ key, plan }) => (
                  <article className={`billing-plan-card${key === 'recurring' ? ' is-recurring' : ''}`} key={key}>
                    <div className="billing-plan-heading">
                      <h3 className="billing-plan-name">{plan.id === 'annual' ? 'Yearly' : plan.name}</h3>
                      {plan.featured && <span className="billing-plan-badge">Best value</span>}
                    </div>
                    <div className="billing-plan-rate">
                      <span className="billing-plan-price">{plan.price}</span>
                      <span className="billing-plan-cadence">{plan.cadence}</span>
                    </div>
                    <p className="billing-plan-description">{plan.description}</p>
                    <button type="button" className="billing-plan-button" onClick={openPricingInBrowser}>
                      {plan.id === 'annual' ? 'Choose yearly' : plan.action}
                    </button>
                  </article>
                ))}
              </div>
            </section>
            <div className="settings-items-stack">
              <SettingRow title="Already subscribed?" description="Manage your subscription and invoices on the website.">
                <button type="button" className="settings-btn-secondary" onClick={openPricingInBrowser}>
                  Manage plan
                </button>
              </SettingRow>
            </div>
          </>
        )}

      </div>
    </section>
  );
}
