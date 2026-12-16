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

function ToggleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="m12.5 4h-5a6 6 0 0 0 0 12h5a6 6 0 0 0 0-12Zm-5 10a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z" />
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
    <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M2.75 4h12.5A2.75 2.75 0 0 1 18 6.75v4.5A2.75 2.75 0 0 1 15.25 14H2.75A2.75 2.75 0 0 1 0 11.25v-4.5A2.75 2.75 0 0 1 2.75 4ZM3.25 7a.5.5 0 0 0-.5.5V8a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5v-.5a.5.5 0 0 0-.5-.5h-.5Zm2.75 0a.5.5 0 0 0-.5.5V8a.5.5 0 0 0 .5.5h.5A.5.5 0 0 0 7 8v-.5a.5.5 0 0 0-.5-.5H6Zm2.75 0a.5.5 0 0 0-.5.5V8a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5v-.5a.5.5 0 0 0-.5-.5h-.5Zm2.75 0a.5.5 0 0 0-.5.5V8a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5v-.5A.5.5 0 0 0 12 7h-.5Zm2.75 0a.5.5 0 0 0-.5.5V8a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5v-.5a.5.5 0 0 0-.5-.5h-.5Zm-11 2.5a.5.5 0 0 0-.5.5v.5a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5V10a.5.5 0 0 0-.5-.5h-.5Zm3 0a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5h-5.5Zm8 0a.5.5 0 0 0-.5.5v.5a.5.5 0 0 0 .5.5h.5a.5.5 0 0 0 .5-.5V10a.5.5 0 0 0-.5-.5h-.5Z" />
    </svg>
  );
}

export function UserIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="10" cy="5.5" r="2.5" />
        <path d="m14.664 16.455c.947-.221 1.469-1.303.991-2.15C14.541 12.332 12.428 11 10 11s-4.541 1.332-5.655 3.305c-.478.847.044 1.929.991 2.15 3.11.727 6.219.727 9.328 0Z" />
      </g>
    </svg>
  );
}

export function getAccountName(account) {
  return account?.user_metadata?.full_name
    || account?.user_metadata?.name
    || account?.email?.split('@')[0]
    || 'HeySolvely user';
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
    <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M16.452 15.487L13.452 7.487C13.342 7.194 13.062 7 12.75 7H12.25C11.938 7 11.658 7.194 11.548 7.487L8.548 15.487A.75.75 0 0 0 9.952 16.013L10.707 14H14.293L15.048 16.013A.75.75 0 0 0 16.452 15.487ZM11.269 12.5L12.5 9.219L13.73 12.5H11.269Z" />
      <path fillRule="evenodd" d="M7 2.25A.75.75 0 0 0 5.5 2.25V3.5H2.25A.75.75 0 0 0 2.25 5H3.56347C3.74676 6.30331 4.29818 7.5017 5.1212 8.47336C4.99411 8.55599 4.86626 8.63202 4.73881 8.70206C4.08978 9.05875 3.44619 9.26069 2.96205 9.37283C2.72124 9.4286 2.52342 9.46135 2.3889 9.47991C2.32574 9.48863 2.26238 9.49654 2.19882 9.50172A.75.75 0 0 0 2.30014 10.9983C2.37934 10.9929 2.45639 10.9848 2.59397 10.9658C2.76726 10.9419 3.01006 10.9014 3.30051 10.8341C3.87886 10.7002 4.66028 10.4568 5.46125 10.0166C5.72031 9.87426 5.98087 9.71137 6.23679 9.52556C6.77217 9.92763 7.37103 10.2546 8.01963 10.489A.75.75 0 0 0 8.52959 9.07839C8.1144 8.9283 7.7253 8.72967 7.3682 8.48996C8.10599 7.63626 8.69415 6.5006 8.92126 5H10.25A.75.75 0 0 0 10.25 3.5H7V2.25ZM7.40008 5H5.08254C5.25119 5.9298 5.66095 6.78417 6.25228 7.48788C6.77675 6.8725 7.20118 6.06529 7.40008 5Z" />
    </svg>
  );
}

function BillingIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M17 5.75A2.75 2.75 0 0 0 14.25 3H3.75A2.75 2.75 0 0 0 1 5.75v.75h16z" />
      <path d="M1,12.25c0,1.517,1.233,2.75,2.75,2.75H14.25c1.517,0,2.75-1.233,2.75-2.75v-4.25H1v4.25Zm11.75-1.75h1c.414,0,.75,.336,.75,.75s-.336,.75-.75,.75h-1c-.414,0-.75-.336-.75-.75s.336-.75,.75-.75Zm-8.5,0h3c.414,0,.75,.336,.75,.75s-.336,.75-.75,.75l-3,0c-.414,0-.75-.336-.75-.75s.336-.75,.75-.75Z" />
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
    <svg width="17" height="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="m10,2C5.589,2,2,5.589,2,10s3.589,8,8,8,8-3.589,8-8S14.411,2,10,2Zm0,13.5c-.69,0-1.25-.56-1.25-1.25s.56-1.25,1.25-1.25,1.25.56,1.25,1.25-.56,1.25-1.25,1.25Zm1.668-5.121c-.466.331-.622.467-.686.805-.09.481-.51.816-.982.816-.061,0-.123-.005-.185-.017-.543-.102-.9-.625-.799-1.167.218-1.16.985-1.706,1.492-2.066.513-.365.634-.468.634-.913,0-.776-.641-.837-.837-.837-.988,0-1.227.657-1.305.873-.188.52-.763.788-1.282.598-.519-.189-.787-.763-.598-1.282.499-1.371,1.689-2.189,3.185-2.189,1.375,0,2.837.994,2.837,2.837,0,1.494-.888,2.125-1.475,2.542Z" />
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

export const SETTINGS_TABS = [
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
    Icon: ToggleIcon,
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

const RESPONSE_STYLE_OPTIONS = [
  { value: 'adaptive', label: 'Adaptive' },
  { value: 'concise', label: 'Concise' },
  { value: 'steps', label: 'Step-by-step' },
  { value: 'tutor', label: 'Tutor' },
  { value: 'hints', label: 'Hints' },
  { value: 'custom', label: 'Custom' },
];

const DEFAULT_RESPONSE_MODE = {
  id: 'general',
  name: 'General',
  responseStyle: 'adaptive',
  customInstructions: '',
  attachments: [],
};

function normalizeResponseModeAttachments(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.reduce((result, attachment) => {
    if (!attachment || typeof attachment.id !== 'string' || seen.has(attachment.id)) return result;
    const name = String(attachment.name || 'Reference file').replace(/[\\/\0]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!name) return result;
    seen.add(attachment.id);
    result.push({
      id: attachment.id,
      name,
      extension: typeof attachment.extension === 'string' ? attachment.extension.toLowerCase() : '',
      size: Number.isFinite(attachment.size) ? Math.max(0, attachment.size) : 0,
      characters: Number.isFinite(attachment.characters) ? Math.max(0, attachment.characters) : 0,
      truncated: attachment.truncated === true,
    });
    return result;
  }, []).slice(0, 5);
}

function normalizeResponseModes(value, fallback = DEFAULT_RESPONSE_MODE) {
  const rawModes = Array.isArray(value) ? value : [];
  const seen = new Set();
  const modes = rawModes.reduce((result, rawMode) => {
    if (!rawMode || typeof rawMode.id !== 'string' || seen.has(rawMode.id)) return result;
    seen.add(rawMode.id);
    result.push({
      id: rawMode.id,
      name: rawMode.id === 'general' ? 'General' : (String(rawMode.name || 'Custom mode').replace(/\s+/g, ' ').trim().slice(0, 48) || 'Custom mode'),
      responseStyle: RESPONSE_STYLE_OPTIONS.some(({ value: style }) => style === rawMode.responseStyle)
        ? rawMode.responseStyle
        : 'adaptive',
      customInstructions: typeof rawMode.customInstructions === 'string'
        ? rawMode.customInstructions.replace(/\u0000/g, '').slice(0, 1200)
        : '',
      attachments: normalizeResponseModeAttachments(rawMode.attachments),
    });
    return result;
  }, []);
  const general = modes.find((mode) => mode.id === 'general') || {
    ...DEFAULT_RESPONSE_MODE,
    responseStyle: fallback.responseStyle || DEFAULT_RESPONSE_MODE.responseStyle,
    customInstructions: fallback.customInstructions || '',
    attachments: normalizeResponseModeAttachments(fallback.attachments),
  };
  return [general, ...modes.filter((mode) => mode.id !== 'general')];
}

function createResponseModeId() {
  return globalThis.crypto?.randomUUID?.() || `mode-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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
            title={label}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onTabChange(id)}
          >
            <Icon />
            <span className="dashboard-sidebar-label">{label}</span>
          </button>
        ))}
        <button type="button" className="dashboard-sidebar-link" title="Contact Support" aria-haspopup="dialog" onClick={onContactSupport}>
          <ContactSupportIcon />
          <span className="dashboard-sidebar-label">Contact Support</span>
        </button>
      </div>
      <div className="dashboard-sidebar-footer">
        <button type="button" className="dashboard-sidebar-link settings-sign-out-item" title="Sign out" onClick={onSignOut}>
          <SignOutIcon />
          <span className="dashboard-sidebar-label">Sign out</span>
        </button>
      </div>
    </>
  );
}

const SUPPORT_EMAIL = 'support@heysolvely.com';
const SUPPORT_SUBJECT_OPTIONS = [
  'Sign-in or account access problem',
  'Technical problem with the desktop app',
  'Overlay or screen capture problem',
  'Download or update problem',
  'Billing or subscription question',
  'Bug report',
  'Feature request',
  'Feedback or general question',
];

export function ContactSupportDialog({ onClose }) {
  const dialogRef = useRef(null);
  const [subject, setSubject] = useState('');
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function openSupportEmail(event) {
    event.preventDefault();
    if (opening || !subject) return;
    setOpening(true);
    setError('');
    try {
      const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
      const openExternal = window.app?.openExternal;
      if (typeof openExternal === 'function') {
        const opened = await openExternal(mailto);
        if (!opened) throw new Error('Your email app could not be opened.');
      } else {
        window.location.href = mailto;
      }
      dialogRef.current?.close();
    } catch (failure) {
      setError(failure?.message || `Open your email app and write to ${SUPPORT_EMAIL}.`);
    } finally {
      setOpening(false);
    }
  }

  return (
    <dialog
      className="settings-content support-dialog"
      ref={dialogRef}
      aria-labelledby="support-title"
      onClose={onClose}
      onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation(); }}
      onCancel={(event) => { if (opening) event.preventDefault(); }}
    >
      <form onSubmit={openSupportEmail}>
        <h2 id="support-title" className="settings-title">Contact Support</h2>
        <p className="settings-subtitle">Choose a subject and your default email app will open with it already filled in.</p>
        <label htmlFor="support-subject">What do you need help with?</label>
        <select id="support-subject" className="settings-select-btn" required value={subject} disabled={opening} onChange={(event) => setSubject(event.target.value)}>
          <option value="" disabled>Choose a subject</option>
          {SUPPORT_SUBJECT_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        {error && <p className="settings-inline-error" role="alert">{error} You can email {SUPPORT_EMAIL} directly.</p>}
        <div className="support-dialog-actions">
          <button type="button" className="settings-btn-secondary" disabled={opening} onClick={() => dialogRef.current?.close()}>Cancel</button>
          <button type="submit" className="settings-btn-secondary support-send" disabled={opening || !subject}>
            {opening ? 'Opening…' : 'Open email'}
          </button>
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
  const [responseModes, setResponseModes] = useState(() => normalizeResponseModes([], {
    responseStyle: localStorage.getItem('overlay_response_style') || 'adaptive',
    customInstructions: localStorage.getItem('overlay_custom_instructions') || '',
  }));
  const [activeResponseModeId, setActiveResponseModeId] = useState('general');
  const [modeFilesBusy, setModeFilesBusy] = useState(false);
  const [modeFilesError, setModeFilesError] = useState('');
  const [proAccess, setProAccess] = useState(false);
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
    if (!session?.access_token) {
      setProAccess(false);
      return undefined;
    }
    window.app?.settings?.getProAccess?.()
      .then((value) => {
        if (active) setProAccess(value === true);
      })
      .catch((error) => {
        if (active) setProAccess(false);
        console.warn('Could not verify Pro access:', error);
      });
    return () => { active = false; };
  }, [isOpen, session?.access_token]);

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
        const modes = normalizeResponseModes(preferences.modes, {
          responseStyle: preferences.responseStyle,
          customInstructions: preferences.customInstructions,
        });
        const nextActiveModeId = modes.some((mode) => mode.id === preferences.activeModeId)
          ? preferences.activeModeId
          : modes[0].id;
        const activeMode = modes.find((mode) => mode.id === nextActiveModeId) || modes[0];
        setResponseModes(modes);
        setActiveResponseModeId(nextActiveModeId);
        setResponseStyle(activeMode.responseStyle);
        setCustomInstructions(activeMode.customInstructions);
        localStorage.setItem('overlay_response_style', activeMode.responseStyle);
        localStorage.setItem('overlay_custom_instructions', activeMode.customInstructions);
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
  const accountName = getAccountName(account);
  const profilePlan = account.user_metadata?.plan || account.user_metadata?.subscription_plan;
  const accountPlan = String(
    billingStatus === 'ready' ? (billingPass?.plan || 'Free') : (profilePlan || 'Free'),
  ).toUpperCase();
  const hasProAccess = proAccess || (
    billingStatus === 'ready' &&
    billingPass?.status === 'active' &&
    !['free', 'basic'].includes(String(billingPass?.plan || billingPass?.tier || '').toLowerCase())
  );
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
    const result = window.app?.settings?.setResponsePreferences?.(preferences);
    Promise.resolve(result).catch((error) => console.warn('Could not save AI response preferences:', error));
  };

  const applyResponseModeState = (nextModes, nextActiveModeId = activeResponseModeId) => {
    const modes = normalizeResponseModes(nextModes, {
      responseStyle,
      customInstructions,
    });
    const activeModeId = modes.some((mode) => mode.id === nextActiveModeId)
      ? nextActiveModeId
      : modes[0].id;
    const activeMode = modes.find((mode) => mode.id === activeModeId) || modes[0];
    setResponseModes(modes);
    setActiveResponseModeId(activeModeId);
    setResponseStyle(activeMode.responseStyle);
    setCustomInstructions(activeMode.customInstructions);
    return { modes, activeModeId, activeMode };
  };

  const persistResponseModes = (nextModes, nextActiveModeId = activeResponseModeId) => {
    const { modes, activeModeId, activeMode } = applyResponseModeState(nextModes, nextActiveModeId);
    savePreference('overlay_response_style', activeMode.responseStyle);
    savePreference('overlay_custom_instructions', activeMode.customInstructions);
    saveResponsePreferences({ modes, activeModeId });
  };

  const updateActiveResponseMode = (patch) => {
    const nextModes = responseModes.map((mode) => mode.id === activeResponseModeId
      ? { ...mode, ...patch }
      : mode);
    persistResponseModes(nextModes);
  };

  const selectResponseMode = (modeId) => {
    if (!responseModes.some((mode) => mode.id === modeId)) return;
    setModeFilesError('');
    persistResponseModes(responseModes, modeId);
  };

  const addResponseMode = () => {
    const newMode = {
      id: createResponseModeId(),
      name: 'New mode',
      responseStyle: 'adaptive',
      customInstructions: '',
    };
    persistResponseModes([...responseModes, newMode], newMode.id);
  };

  const removeResponseMode = (modeId) => {
    if (modeId === 'general') return;
    const mode = responseModes.find((item) => item.id === modeId);
    if (!mode || !window.confirm(`Remove the “${mode.name}” mode?`)) return;
    const nextModes = responseModes.filter((item) => item.id !== modeId);
    persistResponseModes(nextModes, activeResponseModeId === modeId ? 'general' : activeResponseModeId);
  };

  const addResponseModeFiles = async () => {
    if (!activeResponseMode || modeFilesBusy) return;
    if (!hasProAccess) {
      openPricingInBrowser();
      return;
    }
    setModeFilesBusy(true);
    setModeFilesError('');
    try {
      const result = await window.app?.settings?.pickResponseModeFiles?.(activeResponseMode.id);
      if (!result?.ok) throw new Error(result?.error || 'Could not add reference files.');
      if (Array.isArray(result.modes)) applyResponseModeState(result.modes, result.activeModeId);
      if (Array.isArray(result.errors) && result.errors.length) setModeFilesError(result.errors.join(' '));
    } catch (error) {
      setModeFilesError(error?.message || 'Could not add reference files.');
    } finally {
      setModeFilesBusy(false);
    }
  };

  const removeResponseModeFile = async (attachmentId) => {
    if (!activeResponseMode || modeFilesBusy) return;
    setModeFilesBusy(true);
    setModeFilesError('');
    try {
      const result = await window.app?.settings?.removeResponseModeFile?.(activeResponseMode.id, attachmentId);
      if (!result?.ok) throw new Error(result?.error || 'Could not remove this reference file.');
      if (Array.isArray(result.modes)) applyResponseModeState(result.modes, result.activeModeId);
    } catch (error) {
      setModeFilesError(error?.message || 'Could not remove this reference file.');
    } finally {
      setModeFilesBusy(false);
    }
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
  const activeResponseMode = responseModes.find((mode) => mode.id === activeResponseModeId) || responseModes[0];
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
                  ? 'The dashboard and overlay can appear in screen sharing and in the taskbar.'
                  : trayAvailable
                    ? 'The dashboard and overlay are hidden from screen sharing, the taskbar, and Alt-Tab.'
                    : 'The dashboard and overlay are hidden from screen sharing. The taskbar button stays visible while the tray icon is unavailable.'}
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
            <SettingsGroup title="Your modes">
              <div className="settings-modes-list">
                {responseModes.map((mode) => (
                  <div key={mode.id} className={`settings-mode-item${mode.id === activeResponseModeId ? ' is-active' : ''}`}>
                    <button
                      type="button"
                      className="settings-mode-select"
                      aria-pressed={mode.id === activeResponseModeId}
                      onClick={() => selectResponseMode(mode.id)}
                    >
                      <span className="settings-mode-name">{mode.name}</span>
                      <span className="settings-mode-status">{mode.id === activeResponseModeId ? 'Active' : 'Use mode'}</span>
                    </button>
                    {mode.id !== 'general' && (
                      <button
                        type="button"
                        className="settings-mode-remove"
                        aria-label={`Remove ${mode.name} mode`}
                        onClick={() => removeResponseMode(mode.id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" className="settings-btn-secondary settings-mode-add" onClick={addResponseMode}>
                  + New mode
                </button>
              </div>
            </SettingsGroup>

            {activeResponseMode && (
              <SettingsGroup title={`${activeResponseMode.name} settings`}>
                <SettingRow title="Mode name" description="Give this mode a name you will recognize later." className="settings-row--field">
                  <input
                    className="settings-text-input"
                    aria-label="Mode name"
                    value={activeResponseMode.name}
                    maxLength={48}
                    disabled={activeResponseMode.id === 'general'}
                    onChange={(event) => updateActiveResponseMode({ name: event.target.value.slice(0, 48) })}
                  />
                </SettingRow>

                <SettingRow title="Response style" description="Choose how much detail you want in an answer." className="settings-row--field">
                <select
                  className="settings-select-btn"
                  aria-label="Response style"
                  value={responseStyle}
                  onChange={(event) => {
                    const style = event.target.value;
                    updateActiveResponseMode({ responseStyle: style });
                  }}
                >
                  {RESPONSE_STYLE_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                </SettingRow>

                <SettingRow title="What should HeySolvely know?" description="Add context about what you’re studying, your experience level, or how you want answers explained." className="settings-row--stacked">
                  <textarea
                    className="settings-preference-textarea"
                    aria-label="Custom response instructions"
                    value={customInstructions}
                    maxLength={1200}
                    placeholder="I’m taking introductory calculus. Define unfamiliar symbols and use short steps."
                    dir="auto"
                    onChange={(event) => updateActiveResponseMode({ customInstructions: event.target.value.slice(0, 1200) })}
                  />
                </SettingRow>

                <SettingRow title="Reference files" description="Give this mode your own notes and documents as private context. This is a Pro feature." className="settings-row--stacked">
                  <div className="settings-mode-files">
                    <div className="settings-mode-files-toolbar">
                      <span className="settings-badge-pro">PRO</span>
                      <button
                        type="button"
                        className="settings-btn-secondary settings-mode-files-add"
                        disabled={modeFilesBusy || billingStatus === 'loading'}
                        onClick={() => void addResponseModeFiles()}
                      >
                        {modeFilesBusy ? 'Working…' : billingStatus === 'loading' ? 'Checking plan…' : hasProAccess ? '+ Add files' : 'Unlock with Pro'}
                      </button>
                    </div>
                    {activeResponseMode.attachments?.length > 0 && (
                      <div className="settings-mode-files-list" aria-label="Attached reference files">
                        {activeResponseMode.attachments.map((attachment) => (
                          <div className="settings-mode-file" key={attachment.id}>
                            <div className="settings-mode-file-copy">
                              <span className="settings-mode-file-name" title={attachment.name}>{attachment.name}</span>
                              <span className="settings-mode-file-meta">
                                {attachment.extension ? attachment.extension.toUpperCase() : 'FILE'} · {attachment.characters.toLocaleString()} characters{attachment.truncated ? ' · shortened' : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="settings-mode-file-remove"
                              disabled={modeFilesBusy}
                              onClick={() => void removeResponseModeFile(attachment.id)}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="settings-mode-files-note">Text notes, Markdown, CSV, JSON, Word, and text-based PDF files · up to 5 files per mode.</p>
                    {modeFilesError && <p className="settings-inline-error" role="status">{modeFilesError}</p>}
                  </div>
                </SettingRow>
              </SettingsGroup>
            )}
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
