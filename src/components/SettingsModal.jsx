import React, { useState, useEffect, useCallback, useRef } from 'react';
import { normalizeTranscriptionLanguage, TRANSCRIPTION_LANGUAGE_OPTIONS } from '../../shared/transcriptionLanguages.js';
import { isResponseLanguage, RESPONSE_LANGUAGE_OPTIONS } from '../../shared/responseLanguages.js';
import { APP_LANGUAGE_OPTIONS } from '../../shared/appLanguage.js';
import { useAppLanguage } from '../../shared/AppLanguageProvider.jsx';
import { DEFAULT_KEYBINDS, findKeybindDuplicate, humanizeToken, keyboardEventToAccelerator } from '../../overlay-src/lib/keybinds.ts';
import SecuritySettings from './SecuritySettings.jsx';
import { SettingsGroup, SettingRow } from './SettingsRows.jsx';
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

function KeyIcon({ title = 'badge 13', ...props }) {
  return (
    <svg height="18" width="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" {...props}>
      <title>{title}</title>
      <g fill="#F7F7F7">
        <path d="M15.25,3c-.414,0-.75,.336-.75,.75V14.25c0,.414,.336,.75,.75,.75s.75-.336,.75-.75V3.75c0-.414-.336-.75-.75-.75Z" />
        <path d="M6.01,7.483l-1.01,.328v-1.062c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75v1.062l-1.01-.328c-.394-.126-.816,.087-.944,.481s.087,.817,.481,.945l1.009,.328-.624,.858c-.244,.335-.17,.804,.166,1.048,.133,.097,.287,.143,.439,.143,.232,0,.461-.107,.607-.309l.624-.859,.624,.859c.146,.202,.375,.309,.607,.309,.152,0,.307-.046,.439-.143,.336-.244,.41-.712,.166-1.048l-.624-.858,1.009-.328c.395-.128,.609-.551,.481-.945-.127-.394-.545-.61-.944-.481Z" />
        <path d="M12.26,7.483l-1.01,.328v-1.062c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75v1.062l-1.01-.328c-.392-.126-.816,.087-.944,.481s.087,.817,.481,.945l1.009,.328-.624,.858c-.244,.335-.17,.804,.166,1.048,.133,.097,.287,.143,.439,.143,.232,0,.461-.107,.607-.309l.624-.859,.624,.859c.146,.202,.375,.309,.607,.309,.152,0,.307-.046,.439-.143,.336-.244,.41-.712,.166-1.048l-.624-.858,1.009-.328c.395-.128,.609-.551,.481-.945-.127-.394-.547-.61-.944-.481Z" />
      </g>
    </svg>
  );
}

function SettingsDropdown({ ariaLabel, value, options, disabled = false, onChange }) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const selected = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="settings-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="settings-dropdown-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected?.label || ''}</span>
        <svg className="settings-dropdown-chevron" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="m3.25 5.25 3.75 3.5 3.75-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="settings-dropdown-menu" role="listbox" aria-label={ariaLabel}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`settings-dropdown-option${option.value === value ? ' is-selected' : ''}`}
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                setOpen(false);
                onChange(option.value);
              }}
            >
              <span>{option.label}</span>
              {option.value === value && <SettingsCheckIcon />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SettingsCheckIcon({ title = 'Selected' }) {
  return (
    <svg height="18" width="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <title>{title}</title>
      <path d="M6.75,15h-.002c-.227,0-.442-.104-.583-.281L2.165,9.719c-.259-.324-.207-.795,.117-1.054,.325-.259,.796-.206,1.054,.117l3.418,4.272L14.667,3.278c.261-.322,.732-.373,1.055-.111,.322,.261,.372,.733,.111,1.055L7.333,14.722c-.143,.176-.357,.278-.583,.278Z" fill="#F7F7F7" />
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
function WindowPointerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d="M14.25 2H3.75A2.75 2.75 0 0 0 1 4.75v8.5A2.75 2.75 0 0 0 3.75 16h5.324a.75.75 0 0 0 0-1.5H3.75c-.689 0-1.25-.561-1.25-1.25V8h13v1.449a.75.75 0 0 0 1.5 0V4.75A2.75 2.75 0 0 0 14.25 2ZM4 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm3 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
      <path d="M17.324 12.233 11.384 10.063c-.379-.139-.795-.047-1.082.24-.286.287-.377.702-.237 1.081l2.17 5.941c.149.406.536.675.967.675h.022c.439-.01.825-.297.958-.716l.753-2.351 2.352-.752c.419-.134.706-.52.715-.96.009-.44-.266-.837-.678-.988Z" />
    </svg>
  );
}

function MessageChatDotsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M.75 8.248a6.728 6.728 0 0 1 12.176-3.937.75.75 0 0 1-1.216.879A5.228 5.228 0 0 0 2.952 10.855c.347.652.264 1.606-.03 2.425.502-.143.938-.338 1.165-.486a.75.75 0 0 1 .783-.021c.28.161.687.364 1.206.509a.75.75 0 0 1-.406 1.444 7.17 7.17 0 0 1-1.167-.449c-.804.399-2.051.75-3.043.697a.75.75 0 0 1-.49-1.279c.466-.466.879-1.661.673-2.107A6.694 6.694 0 0 1 .75 8.248Z" />
      <path d="M12.5 6.997a4.75 4.75 0 0 1 4.132 7.085c-.06.245.143.879.398 1.135a.75.75 0 0 1-.49 1.279c-.661.036-1.476-.169-2.049-.44-.59.274-1.266.442-1.992.442a4.75 4.75 0 1 1 .001-9.501Z" />
    </svg>
  );
}

function ScissorsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d="M9.25 7H6.583A3 3 0 1 0 4 8.5h5.25a.75.75 0 0 0 0-1.5ZM4 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
      <path d="M14.528 2.468a.75.75 0 0 0-1.061.004l-8.59 8.659A3 3 0 1 0 7.738 10.377l6.794-6.849a.75.75 0 0 0-.004-1.06ZM8.5 13.25a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
      <path d="M13.5135 7h2.7365a.75.75 0 0 1 0 1.5h-2.7365a.75.75 0 0 1 0-1.5Z" />
    </svg>
  );
}

function MicSessionIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M9,12c2.206,0,4-1.794,4-4v-3c0-2.206-1.794-4-4-4s-4,1.794-4,4v3c0,2.206,1.794,4,4,4Z" />
      <path d="M15.25,7.25c-.414,0-.75,.336-.75,.75,0,3.033-2.467,5.5-5.5,5.5s-5.5-2.467-5.5-5.5c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75c0,3.606,2.742,6.583,6.25,6.958v1.292c0,.414,.336,.75,.75,.75s.75-.336,.75-.75v-1.292c3.508-.376,6.25-3.352,6.25-6.958,0-.414-.336-.75-.75-.75Z" />
    </svg>
  );
}

function BoxChevronUpIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="m10.25,8.5c-.192,0-.384-.073-.53-.22l-3.72-3.72-3.72,3.72c-.293.293-.768.293-1.061,0s-.293-.768,0-1.061L5.47,2.97c.293-.293.768-.293,1.061,0l4.25,4.25c.293.293.293.768,0,1.061-.146.146-.338.22-.53.22Z" />
    </svg>
  );
}

function BoxChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="m6,9.25c-.192,0-.384-.073-.53-.22L1.22,4.78c-.293-.293-.293-.768,0-1.061s.768-.293,1.061,0l3.72,3.72,3.72-3.72c.293-.293.768-.293,1.061,0s.293.768,0,1.061l-4.25,4.25c-.146.146-.338.22-.53.22Z" />
    </svg>
  );
}

function BoxChevronLeftIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="8.125 1.75 3.875 6 8.125 10.25" />
    </svg>
  );
}

function BoxChevronRightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3.875 1.75 8.125 6 3.875 10.25" />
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
        Icon: WindowPointerIcon,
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
        Icon: ScissorsIcon,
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
    regularPrice: '$29.99',
    cadence: 'per month',
    description: 'Flexible access for ongoing study.',
  },
  {
    id: 'quarterly',
    name: '3-Month',
    price: '$49.99',
    regularPrice: '$69.99',
    cadence: 'every 3 months',
    description: 'A semester-friendly study plan.',
  },
  {
    id: 'annual',
    name: 'Annual',
    price: '$179.99',
    regularPrice: '$239.99',
    cadence: 'per year',
    description: 'Best value for the full school year.',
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
    description: 'Choose languages for the interface, transcription, and AI responses.',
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
    title: 'Keyboard Shortcuts',
    Icon: KeyboardIcon,
    description: 'Select a shortcut to edit it, then press the new key combination.',
  },
  {
    id: 'security',
    label: 'Security',
    Icon: KeyIcon,
    description: 'Manage your password, signed-in devices, and account deletion.',
  },
  {
    id: 'billing',
    label: 'Billing',
    title: 'Choose your plan',
    Icon: BillingIcon,
    description: 'Unlock all features with HeySolvely Pro',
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

const KEYCAP_ICONS = {
  '←': { label: 'Left Arrow', path: 'M1.5 6h9M5 2.5 1.5 6 5 9.5' },
  '→': { label: 'Right Arrow', path: 'M1.5 6h9M7 2.5l3.5 3.5L7 9.5' },
  '↑': { label: 'Up Arrow', path: 'M6 1.5v9M2.5 5 6 1.5 9.5 5' },
  '↓': { label: 'Down Arrow', path: 'M6 1.5v9M2.5 7 6 10.5 9.5 7' },
  '↵': { label: 'Enter', path: 'M10.5 2v5H1.5m3-3-3 3 3 3' },
};

function shortcutKeys(accelerator) {
  return accelerator.split('+').map((key) => key === 'Enter' ? '↵' : humanizeToken(key));
}

function ShortcutKeycap({ value }) {
  const icon = KEYCAP_ICONS[value];
  return (
    <kbd className={`key-badge${icon ? ' key-badge--symbol' : ''}`}>
      {icon ? (
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={icon.label}>
          <path d={icon.path} />
        </svg>
      ) : value}
    </kbd>
  );
}

export function SettingsNavigation({ activeTab, onTabChange, onSignOut, onContactSupport }) {
  const { t } = useAppLanguage();
  return (
    <>
      <div className="dashboard-sidebar-settings">
        {SETTINGS_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className="dashboard-sidebar-link"
            title={t(label)}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onTabChange(id)}
          >
            <Icon />
            <span className="dashboard-sidebar-label">{t(label)}</span>
          </button>
        ))}
        <button type="button" className="dashboard-sidebar-link" title={t('Contact Support')} aria-haspopup="dialog" onClick={onContactSupport}>
          <ContactSupportIcon />
          <span className="dashboard-sidebar-label">{t('Contact Support')}</span>
        </button>
      </div>
      <div className="dashboard-sidebar-footer">
        <button type="button" className="dashboard-sidebar-link settings-sign-out-item" title={t('Sign out')} onClick={onSignOut}>
          <SignOutIcon />
          <span className="dashboard-sidebar-label">{t('Sign out')}</span>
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
  const { t } = useAppLanguage();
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
        <h2 id="support-title" className="settings-title">{t('Contact Support')}</h2>
        <p className="settings-subtitle">{t('Choose a subject and your default email app will open with it already filled in.')}</p>
        <label htmlFor="support-subject">{t('What do you need help with?')}</label>
        <SettingsDropdown
          ariaLabel={t('What do you need help with?')}
          value={subject}
          options={[
            { value: '', label: t('Choose a subject') },
            ...SUPPORT_SUBJECT_OPTIONS.map((option) => ({ value: option, label: t(option) })),
          ]}
          disabled={opening}
          onChange={setSubject}
        />
        {error && <p className="settings-inline-error" role="alert">{error} You can email {SUPPORT_EMAIL} directly.</p>}
        <div className="support-dialog-actions">
          <button type="button" className="settings-btn-secondary" disabled={opening} onClick={() => dialogRef.current?.close()}>{t('Cancel')}</button>
          <button type="submit" className="settings-btn-secondary support-send" disabled={opening || !subject}>
            {t(opening ? 'Opening…' : 'Open email')}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function SettingsPane({
  activeTab,
  onOpenBilling,
  onClose,
  session,
  onAccountDeleted,
  detectable = true,
  visibilityBusy = false,
  visibilityError = '',
  onToggleDetectable,
  trayAvailable = true,
  restartRequired = false,
  onRestart,
  relaunching = false,
}) {
  const { t, locale, preference: appLanguage, selectLanguage } = useAppLanguage();
  const [appLanguageSaving, setAppLanguageSaving] = useState(false);
  const [appLanguageError, setAppLanguageError] = useState(false);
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
  const [selectedResponseModeId, setSelectedResponseModeId] = useState(null);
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
    ? new Date(account.created_at).toLocaleDateString(locale, { month: 'short', year: 'numeric' })
    : t('Current account');

  const openPricingInBrowser = () => {
    const openExternal = window.app?.openExternal;
    if (typeof openExternal === 'function') {
      void openExternal(PRICING_URL);
      return;
    }
    window.open?.(PRICING_URL, '_blank', 'noopener,noreferrer');
  };

  const [editingKeybindId, setEditingKeybindId] = useState(null);
  const [customKeybinds, setCustomKeybinds] = useState(DEFAULT_KEYBINDS);
  const [recordedKeys, setRecordedKeys] = useState([]);
  const [keybindError, setKeybindError] = useState('');
  const [keybindBusy, setKeybindBusy] = useState(false);

  useEffect(() => {
    const bridge = window.app?.keybinds;
    if (!bridge) return;
    let current = true;
    const update = (bindings) => {
      if (current) setCustomKeybinds({ ...DEFAULT_KEYBINDS, ...bindings });
    };
    const unsubscribe = bridge.onUpdated(update);
    void bridge.get().then(update).catch(() => {});
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);

  const resetKeyboardShortcuts = async () => {
    setEditingKeybindId(null);
    setKeybindError('');
    setKeybindBusy(true);
    try {
      const result = await window.app?.keybinds?.reset();
      if (result && !result.ok) throw new Error(result.error);
      setCustomKeybinds({ ...DEFAULT_KEYBINDS, ...result?.keybinds });
    } catch {
      setKeybindError('Could not reset keyboard shortcuts.');
    } finally {
      setKeybindBusy(false);
    }
  };

  useEffect(() => {
    if (!editingKeybindId) return;
    const bridge = window.app?.keybinds;
    bridge?.setRecording?.(true);
    let draft = null;

    const showModifiers = (event) => {
      setRecordedKeys([
        ...(event.ctrlKey ? ['Ctrl'] : []),
        ...(event.altKey ? ['Alt'] : []),
        ...(event.shiftKey ? ['Shift'] : []),
        ...(event.metaKey ? ['Cmd'] : []),
      ]);
    };
    const handleRecordKeydown = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        setEditingKeybindId(null);
        return;
      }
      if (draft || event.repeat) return;
      const accelerator = keyboardEventToAccelerator(event);
      if (accelerator) {
        draft = { accelerator, code: event.code };
        setRecordedKeys(shortcutKeys(accelerator));
      } else {
        showModifiers(event);
      }
    };
    const handleRecordKeyup = async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!draft) {
        showModifiers(event);
        return;
      }
      if (event.code !== draft.code) return;
      const { accelerator } = draft;
      if (findKeybindDuplicate(editingKeybindId, accelerator, customKeybinds)) {
        draft = null;
        setKeybindError('That shortcut is already in use.');
        showModifiers(event);
        return;
      }

      const updated = { ...customKeybinds, [editingKeybindId]: accelerator };
      setEditingKeybindId(null);
      setKeybindBusy(true);
      try {
        const result = await bridge?.set(updated);
        if (result && !result.ok) throw new Error(result.error);
        setCustomKeybinds({ ...updated, ...result?.keybinds });
        setKeybindError('');
      } catch {
        setKeybindError('Could not save the shortcut.');
      } finally {
        setKeybindBusy(false);
      }
    };
    const cancelRecording = () => setEditingKeybindId(null);

    window.addEventListener('keydown', handleRecordKeydown, true);
    window.addEventListener('keyup', handleRecordKeyup, true);
    window.addEventListener('blur', cancelRecording);
    return () => {
      window.removeEventListener('keydown', handleRecordKeydown, true);
      window.removeEventListener('keyup', handleRecordKeyup, true);
      window.removeEventListener('blur', cancelRecording);
      bridge?.setRecording?.(false);
    };
  }, [editingKeybindId, customKeybinds]);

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
          if (result.platform === 'darwin' || window.app?.platform === 'darwin') {
            setUpdateStatus('No Mac update in this release');
            setUpdateDetail('A matching macOS build is not available in the shared release yet.');
          } else {
            setUpdateStatus(`Update available · v${result.remoteVersion}`);
            setUpdateDetail('Install the packaged Windows app to apply this update.');
          }
        } else {
          if (result.platform === 'darwin' || window.app?.platform === 'darwin') {
            setUpdateState('downloading');
            setUpdateStatus('Downloading…');
            setUpdateDetail(`v${result.remoteVersion} is downloading in the background. You can restart when it is ready.`);
          } else {
            setUpdateState('available');
            setUpdateStatus(`Download v${result.remoteVersion}`);
            setUpdateDetail(`A newer version is ready. You are using v${result.currentVersion}.`);
          }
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

  const updateSelectedResponseMode = (patch) => {
    const nextModes = responseModes.map((mode) => mode.id === selectedResponseMode.id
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
    setSelectedResponseModeId(newMode.id);
    setModeFilesError('');
  };

  const removeResponseMode = (modeId) => {
    if (modeId === 'general') return;
    const mode = responseModes.find((item) => item.id === modeId);
    if (!mode || !window.confirm(`Remove the “${mode.name}” mode?`)) return;
    const nextModes = responseModes.filter((item) => item.id !== modeId);
    persistResponseModes(nextModes, activeResponseModeId === modeId ? 'general' : activeResponseModeId);
  };

  const addResponseModeFiles = async () => {
    if (!selectedResponseMode || modeFilesBusy || billingStatus === 'loading') return;
    if (!hasProAccess) {
      onOpenBilling();
      return;
    }
    setModeFilesBusy(true);
    setModeFilesError('');
    try {
      const result = await window.app?.settings?.pickResponseModeFiles?.(selectedResponseMode.id);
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
    if (!selectedResponseMode || modeFilesBusy) return;
    setModeFilesBusy(true);
    setModeFilesError('');
    try {
      const result = await window.app?.settings?.removeResponseModeFile?.(selectedResponseMode.id, attachmentId);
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
  const selectedResponseMode = responseModes.find((mode) => mode.id === selectedResponseModeId)
    || responseModes.find((mode) => mode.id === activeResponseModeId)
    || responseModes[0];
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
          <h2 id="settings-page-title" className="settings-title">{t(currentTab.title || currentTab.label)}</h2>
          <p className="settings-subtitle">{t(currentTab.description)}</p>
          {activeTab === 'keybinds' && (
            <div className="keybind-toolbar">
              <button type="button" className="settings-btn-secondary" disabled={keybindBusy} onClick={() => void resetKeyboardShortcuts()}>
                {t('Reset all shortcuts')}
              </button>
              {keybindError && <p className="settings-inline-error" role="status">{keybindError}</p>}
            </div>
          )}
        </header>

        {preferenceError?.tab === activeTab && (
          <p className="settings-inline-error" role="status">{preferenceError.message}</p>
        )}

        {activeTab === 'general' && (
          <>
            {restartRequired && (
              <div className="settings-restart-notice" role="status">
                <div className="settings-restart-text">
                  <div className="settings-restart-title">{t('Restart required')}</div>
                  <div className="settings-restart-sub">{t('Your changes take effect after HeySolvely restarts.')}</div>
                </div>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={onRestart}
                  disabled={relaunching}
                >
                  {t(relaunching ? 'Restarting…' : 'Restart now')}
                </button>
              </div>
            )}

            <SettingsGroup title="Desktop app">
              <SettingRow
                title="App version"
                description={<span role="status">{updateDetail ? t(updateDetail) : appVersion ? t('Version {version}', { version: appVersion }) : t('Check for the latest version of HeySolvely.')}</span>}
              >
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleUpdateAction}
                  disabled={['checking', 'downloading', 'installing', 'unavailable'].includes(updateState)}
                >
                  {t(updateStatus)}
                </button>
              </SettingRow>

              <SettingRow
                title="Open at startup"
                description={autoLaunchError
                  ? <span className="is-error">{autoLaunchError}</span>
                  : autoLaunchSupported
                    ? 'Start HeySolvely when you sign in to Windows.'
                    : window.app?.platform === 'darwin'
                      ? 'Not available on macOS yet.'
                      : 'Available in the installed Windows app.'}
              >
                <button
                  type="button"
                  className={`settings-switch ${autoLaunch ? 'is-checked' : ''}`}
                  onClick={handleToggleAutoLaunch}
                  disabled={autoLaunchBusy || !autoLaunchSupported}
                  role="switch"
                  aria-checked={autoLaunch}
                  aria-label={t('Open at startup')}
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
                  aria-label={t('Hardware acceleration')}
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
                  disabled={visibilityBusy}
                  role="switch"
                  aria-checked={!detectable}
                  aria-label={t('Undetectable mode')}
                >
                  <span className="settings-switch-thumb" />
                </button>
              </SettingRow>
              {visibilityError && <p className="settings-inline-error" role="status">{visibilityError}</p>}
            </SettingsGroup>

            <SettingsGroup title="Audio">
              <SettingRow title="Audio source" description="Use system audio or your microphone for live transcription." className="settings-row--field">
                <SettingsDropdown
                  ariaLabel={t('Audio source')}
                  value={audioSource}
                  options={[
                    { value: 'system', label: t('System audio') },
                    { value: 'microphone', label: t('Microphone') },
                  ]}
                  disabled={preferenceBusy}
                  onChange={(value) => void changePreference(
                    value, 'lecture_audio_source', setAudioSource,
                    (value) => window.app?.overlay?.setAudioSource?.(value),
                  )}
                />
              </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Overlay appearance">
              <SettingRow title="Theme" description="Choose Glass or Charcoal for the overlay." className="settings-row--field">
                <SettingsDropdown
                  ariaLabel={t('Overlay theme')}
                  value={backgroundTheme}
                  options={[
                    { value: 'transparent', label: t('Glass') },
                    { value: 'light-black', label: t('Charcoal') },
                  ]}
                  onChange={(value) => {
                    setBackgroundTheme(value);
                    savePreference('background_theme', value, 'backgroundThemeChanged');
                  }}
                />
              </SettingRow>

              <SettingRow title="Opacity" description="Adjust how transparent the overlay appears." className="settings-row--field">
                <div className="settings-control-inline">
                  <input
                    id="settings-overlay-opacity"
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    aria-label={t('Overlay opacity')}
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
                    aria-label={t('Overlay scale')}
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
          <>
            <SettingsGroup title="Interface">
              <SettingRow title="App language" description="Choose the language for HeySolvely’s menus and screens." className="settings-row--field">
                <SettingsDropdown
                  ariaLabel={t('App language')}
                  value={appLanguage}
                  options={APP_LANGUAGE_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
                  disabled={appLanguageSaving}
                  onChange={async (value) => {
                    setAppLanguageSaving(true);
                    setAppLanguageError(false);
                    try {
                      await selectLanguage(value);
                    } catch {
                      setAppLanguageError(true);
                    } finally {
                      setAppLanguageSaving(false);
                    }
                  }}
                />
              </SettingRow>
            </SettingsGroup>
            {appLanguageError && <p className="settings-inline-error" role="alert">{t('Could not save the app language. Try again.')}</p>}
            <SettingsGroup title="Input and output">
              <SettingRow title="Transcript language" description="Choose the language spoken in your audio or let HeySolvely detect it." className="settings-row--field">
                <SettingsDropdown
                  ariaLabel={t('Transcript language')}
                  value={transcriptionLanguage}
                  options={TRANSCRIPTION_LANGUAGE_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
                  disabled={preferenceBusy}
                  onChange={(value) => void changePreference(
                    value, 'transcription_language', setTranscriptionLanguage,
                    (value) => window.app?.overlay?.setTranscriptionLanguage?.(value),
                  )}
                />
              </SettingRow>

              <SettingRow title="Response language" description="Set the language for AI answers and summaries." className="settings-row--field">
                <SettingsDropdown
                  ariaLabel={t('Response language')}
                  value={responseLanguage}
                  options={RESPONSE_LANGUAGE_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
                  disabled={preferenceBusy}
                  onChange={(value) => void changePreference(
                    value, 'overlay_response_language', setResponseLanguage,
                    (value) => window.app?.settings?.setResponsePreferences?.({ responseLanguage: value }),
                  )}
                />
              </SettingRow>
            </SettingsGroup>
          </>
        )}

        {activeTab === 'security' && (
          <SecuritySettings
            key={session?.user?.id}
            session={session}
            serviceOrigin={BILLING_WEB_ORIGIN}
            onAccountDeleted={onAccountDeleted}
            onOpenBilling={onOpenBilling}
          />
        )}

        {activeTab === 'ai-responses' && (
          <div className="settings-modes-workspace">
            <aside className="settings-modes-list" aria-label={t('Your modes')}>
              <button type="button" className="settings-btn-secondary settings-mode-add" onClick={addResponseMode} disabled={modeFilesBusy}>
                {t('+ New mode')}
              </button>
              {responseModes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className="settings-mode-select"
                  aria-pressed={mode.id === selectedResponseMode.id}
                  disabled={modeFilesBusy}
                  onClick={() => {
                    setSelectedResponseModeId(mode.id);
                    setModeFilesError('');
                  }}
                >
                  <DocumentIcon />
                  <span className="settings-mode-name">{mode.id === 'general' ? t(mode.name) : mode.name}</span>
                  {mode.id === activeResponseModeId && <span className="settings-mode-status">{t('Active')}</span>}
                </button>
              ))}
            </aside>

            <div className="settings-mode-editor">
              <div className="settings-mode-editor-heading">
                <h3>{selectedResponseMode.id === 'general' ? t(selectedResponseMode.name) : selectedResponseMode.name}</h3>
                <div className="settings-mode-editor-actions">
                  <button
                    type="button"
                    className="settings-btn-secondary"
                    disabled={modeFilesBusy || selectedResponseMode.id === activeResponseModeId}
                    onClick={() => selectResponseMode(selectedResponseMode.id)}
                  >
                    {t(selectedResponseMode.id === activeResponseModeId ? 'Active mode' : 'Set active')}
                  </button>
                  {selectedResponseMode.id !== 'general' && (
                    <button
                      type="button"
                      className="settings-mode-remove"
                      disabled={modeFilesBusy}
                      onClick={() => removeResponseMode(selectedResponseMode.id)}
                    >
                      {t('Remove')}
                    </button>
                  )}
                </div>
              </div>

              <div className="settings-mode-fields">
                {selectedResponseMode.id !== 'general' && (
                  <label>
                    <span>{t('Mode name')}</span>
                    <input
                      className="settings-text-input"
                      value={selectedResponseMode.name}
                      maxLength={48}
                      onChange={(event) => updateSelectedResponseMode({ name: event.target.value })}
                    />
                  </label>
                )}
                <label>
                  <span>{t('Response style')}</span>
                  <SettingsDropdown
                    ariaLabel={t('Response style')}
                    value={selectedResponseMode.responseStyle}
                    options={RESPONSE_STYLE_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
                    onChange={(value) => updateSelectedResponseMode({ responseStyle: value })}
                  />
                </label>
              </div>

              <label className="settings-mode-prompt">
                <span className="settings-section-title">{t('Response instructions')}</span>
                <textarea
                  className="settings-preference-textarea"
                  value={selectedResponseMode.customInstructions}
                  maxLength={1200}
                  placeholder={t('I’m taking introductory calculus. Define unfamiliar symbols and use short steps.')}
                  dir="auto"
                  onChange={(event) => updateSelectedResponseMode({ customInstructions: event.target.value })}
                />
              </label>

              <section className="settings-mode-reference" aria-labelledby="mode-reference-title">
                <h4 id="mode-reference-title" className="settings-section-title">{t('Reference files')}</h4>
                <div className="settings-mode-files">
                  <div className="settings-mode-files-toolbar">
                    <p className="settings-mode-files-note">{t('Add notes or documents for this mode to reference.')}</p>
                    <button
                      type="button"
                      className="settings-btn-secondary settings-mode-files-add"
                      disabled={modeFilesBusy || billingStatus === 'loading'}
                      onClick={() => void addResponseModeFiles()}
                    >
                      {t(modeFilesBusy ? 'Working…' : billingStatus === 'loading' ? 'Checking plan…' : '+ Add files')}
                    </button>
                  </div>
                  {selectedResponseMode.attachments?.length > 0 && (
                    <div className="settings-mode-files-list" aria-label={t('Attached reference files')}>
                      {selectedResponseMode.attachments.map((attachment) => (
                        <div className="settings-mode-file" key={attachment.id}>
                          <div className="settings-mode-file-copy">
                            <span className="settings-mode-file-name" title={attachment.name}>{attachment.name}</span>
                            <span className="settings-mode-file-meta">
                              {attachment.extension ? attachment.extension.toUpperCase() : t('FILE')} · {t('{count} characters', { count: attachment.characters.toLocaleString(locale) })}{attachment.truncated ? ` · ${t('shortened')}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="settings-mode-file-remove"
                            disabled={modeFilesBusy}
                            onClick={() => void removeResponseModeFile(attachment.id)}
                          >
                            {t('Remove')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {hasProAccess && <p className="settings-mode-files-note">{t('Text notes, Markdown, CSV, JSON, Word, and text-based PDF files · up to 5 files per mode.')}</p>}
                  {modeFilesError && <p className="settings-inline-error" role="status">{modeFilesError}</p>}
                </div>
              </section>
            </div>

          </div>
        )}

        {activeTab === 'keybinds' && KEYBINDS_SECTIONS.map((section) => (
          <SettingsGroup title={section.title} key={section.title}>
            {section.items.map((item) => {
              const isEditing = editingKeybindId === item.id;
              const keys = isEditing ? recordedKeys : shortcutKeys(customKeybinds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-row keybind-row ${isEditing ? 'is-editing' : ''}`}
                  aria-pressed={isEditing}
                  disabled={keybindBusy}
                  onClick={() => {
                    setRecordedKeys([]);
                    setKeybindError('');
                    setEditingKeybindId(isEditing ? null : item.id);
                  }}
                >
                  <span className="keybind-row-left">
                    <span className="keybind-icon" aria-hidden="true"><item.Icon /></span>
                    <span className="keybind-label">{t(item.label)}</span>
                  </span>
                  <span className="keybind-keys">
                    {isEditing && !keys.length ? (
                      <span className="key-badge is-recording">{t('Press keys…')}</span>
                    ) : keys.map((key, index) => (
                      <ShortcutKeycap key={index} value={key} />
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
                <span className="settings-badge-pro">{t('{plan} PLAN', { plan: t(accountPlan) })}</span>
              </div>
            </div>
            <SettingsGroup title="Account details">
              <SettingRow title="Account status">
                <span className="settings-status-badge">{t('Signed in')}</span>
              </SettingRow>
              <SettingRow title="Member since">
                <span className="settings-value">{memberSince}</span>
              </SettingRow>
            </SettingsGroup>
          </>
        )}

        {activeTab === 'billing' && (
          <>
            <section className="billing-plans" aria-label={t('Solvely subscription plans')}>
              {recurringPlans.length > 1 && (
                <div className="billing-cycle-toggle" role="group" aria-label={t('Billing cycle')}>
                  {[['monthly', 'Monthly'], ['annual', 'Yearly']].map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={recurringPlan.id === id} onClick={() => setBillingCycle(id)}>
                      {t(label)}
                    </button>
                  ))}
                </div>
              )}
              <div className="billing-plan-grid">
                {billingCards.map(({ key, plan }) => (
                  <article className={`billing-plan-card${key === 'recurring' ? ' is-recurring' : ''}${key === 'quarterly' ? ' is-quarterly' : ''}${plan.featured ? ' is-featured' : ''}`} data-plan={plan.id} key={key}>
                    <div className="billing-plan-heading">
                      <h3 className="billing-plan-name">{t('Pro Plan')} <span aria-hidden="true">/</span> {t(plan.id === 'annual' ? 'Yearly' : plan.id === 'quarterly' ? '3-Month' : 'Monthly')}</h3>
                      {plan.featured && <span className="billing-plan-badge">{t('Best value')}</span>}
                    </div>
                    <div className="billing-plan-rate">
                      <del className="billing-plan-regular-price">{plan.regularPrice}</del>
                      <span className="billing-plan-price">{plan.price}</span>
                      <span className="billing-plan-cadence">{t(plan.cadence)}</span>
                    </div>
                    <p className="billing-plan-description">{t(plan.description)}</p>
                    <ul className="billing-plan-features">
                      <li className="is-unlimited"><span className="billing-feature-icon" aria-hidden="true">∞</span>{t('Unlimited AI Responses')}</li>
                      <li className="is-unlimited"><span className="billing-feature-icon" aria-hidden="true">∞</span>{t('Unlimited access to latest AI models')}</li>
                      <li><SettingsCheckIcon title="Included" />{t('Priority Support')}</li>
                    </ul>
                    <button type="button" className="btn-primary btn-primary--sky billing-plan-button" onClick={openPricingInBrowser}>
                      {t('Upgrade')}
                    </button>
                  </article>
                ))}
              </div>
            </section>
            <div className="settings-items-stack">
              <SettingRow title="Already subscribed?" description="Manage your subscription and invoices on the website.">
                <button type="button" className="settings-btn-secondary" onClick={openPricingInBrowser}>
                  {t('Manage plan')}
                </button>
              </SettingRow>
            </div>
          </>
        )}

      </div>
    </section>
  );
}
