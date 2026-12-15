import '@fontsource/open-runde/600.css';
import { useEffect, useState } from 'react';
import './Auth.css';
import PrimaryButtonChevron from './PrimaryButtonChevron.jsx';
import { isResponseLanguage, RESPONSE_LANGUAGE_OPTIONS } from '../../shared/responseLanguages.js';
import berkeleyLogo from '../assets/school-berkeley.png';
import harvardLogo from '../assets/school-harvard.png';
import michiganLogo from '../assets/school-michigan.png';
import stanfordLogo from '../assets/school-stanford.png';

const additionalSchoolLogos = import.meta.glob('../assets/school-logos/*.png', {
  eager: true,
  import: 'default',
  query: '?no-inline',
});

const schoolLogos = [
  { name: 'UC Berkeley', src: berkeleyLogo },
  { name: 'Stanford University', src: stanfordLogo },
  { name: 'Harvard University', src: harvardLogo },
  { name: 'University of Michigan', src: michiganLogo },
  ...Object.entries(additionalSchoolLogos).map(([path, src]) => ({
    name: path.split('/').pop().replace(/\.png$/, ''),
    src,
  })),
];

const handoffMessages = {
  opened: 'Finish signing in through your browser.',
  error: 'The browser sign-in page could not be opened. Try again.',
};

function initialLanguage() {
  const saved = localStorage.getItem('overlay_response_language');
  if (isResponseLanguage(saved)) return saved;
  for (const tag of navigator.languages ?? []) {
    const locale = new Intl.Locale(tag).maximize();
    const language = locale.language === 'zh' ? `zh-${locale.script}` : locale.language;
    if (isResponseLanguage(tag)) return tag;
    if (isResponseLanguage(language)) return language;
  }
  return 'en';
}

function PolicyLink({ page, children }) {
  const href = `https://www.heysolvely.com/${page}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => {
        if (!window.app?.openLegalPage) return;
        event.preventDefault();
        void window.app.openLegalPage(page).catch((error) => {
          console.warn('Could not open the policy page:', error);
        });
      }}
    >
      {children}
    </a>
  );
}

export default function Auth({
  onContinueWithGoogle,
  busy,
  checking = false,
  handoffState = 'idle',
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [languageReady, setLanguageReady] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [languageError, setLanguageError] = useState('');
  useEffect(() => {
    let active = true;
    async function loadLanguage() {
      try {
        const preferences = await window.app?.settings?.getResponsePreferences?.();
        if (active && isResponseLanguage(preferences?.responseLanguage)) setLanguage(preferences.responseLanguage);
      } catch (error) {
        console.warn('Could not load preferred language:', error);
      } finally {
        if (active) setLanguageReady(true);
      }
    }
    void loadLanguage();
    return () => { active = false; };
  }, []);

  async function saveLanguage(value, continueSignIn = false) {
    setSavingLanguage(true);
    setLanguageError('');
    try {
      const result = await window.app?.settings?.setResponsePreferences?.({ responseLanguage: value });
      if (result?.ok === false) throw new Error(result.error);
      localStorage.setItem('overlay_response_language', value);
      setLanguage(value);
      if (continueSignIn) await onContinueWithGoogle();
    } catch {
      setLanguageError('Could not save your response language. Please try again.');
    } finally {
      setSavingLanguage(false);
    }
  }

  const handoffMessage = checking
    ? 'Checking your sign-in status…'
    : handoffState === 'error'
      ? 'Secure sign-in could not be completed. Please start sign-in again from this app.'
      : handoffMessages[handoffState];
  const win = window.app?.win;

  return (
    <main className="onboarding-root" aria-labelledby="onboarding-title">
      <div className="onboarding-window-bar">
        <label className="onboarding-language-icon" title="AI response language">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" x2="11" y1="5" y2="5" />
            <line x1="7" x2="7" y1="3" y2="5" />
            <line x1="11.037" x2="16.222" y1="15" y2="15" />
            <path d="m9.5,5c-.479,6.354-6.5,6.5-6.5,6.5" />
            <path d="m9.299,11.191c-1.819-.545-4.487-2.049-4.799-6.191" />
            <polyline points="10.259 17 13.37 9 13.889 9 17 17" />
          </svg>
          <select
            aria-label="AI response language"
            value={language}
            disabled={!languageReady || savingLanguage || busy}
            onChange={(event) => void saveLanguage(event.target.value)}
          >
            {RESPONSE_LANGUAGE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {win && (
          <div className="onboarding-window-controls" role="group" aria-label="Window controls">
            <button type="button" aria-label="Minimize" title="Minimize" onClick={() => win.minimize()}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M1 6h10" />
              </svg>
            </button>
            <button type="button" aria-label="Close" title="Close" onClick={() => win.close()}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="m1.5 1.5 9 9m0-9-9 9" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <section className="onboarding-sign-in-panel">
        <div className="onboarding-form">
          <h1 id="onboarding-title">Welcome to HeySolvely</h1>
          <p className="onboarding-intro">Your private AI study assistant, always ready on your screen.</p>
          <button
            type="button"
            className="btn-primary btn-primary--sky"
            onClick={() => void saveLanguage(language, true)}
            disabled={checking || busy || !languageReady || savingLanguage}
            aria-label={busy ? 'Opening browser' : 'Sign in with Google'}
          >
            {busy ? 'Opening browser…' : 'Sign in'}
            <PrimaryButtonChevron />
          </button>
          <p className={`onboarding-status onboarding-status-${handoffState}`} role="status">
            {languageError || handoffMessage}
          </p>
        </div>
        <footer className="onboarding-footer">
          <p className="onboarding-consent">
            By signing up, you agree to our <PolicyLink page="terms">Terms of Service</PolicyLink>
            {' and '}<PolicyLink page="privacy">Privacy Policy</PolicyLink>.
          </p>
          <div className="onboarding-school-logos" role="region" aria-label="School logos" tabIndex={0}>
            <div className="onboarding-school-track" style={{ '--school-cycle-duration': `${schoolLogos.length * 9}s` }}>
              {[false, true].map((repeat) => (
                <div
                  key={String(repeat)}
                  className={`onboarding-school-group${repeat ? ' onboarding-school-repeat' : ''}`}
                  aria-hidden={repeat || undefined}
                >
                  {schoolLogos.map(({ name, src }) => (
                    <img key={name} src={src} alt={repeat ? '' : name} draggable="false" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </footer>
      </section>
    </main>
  );
}
