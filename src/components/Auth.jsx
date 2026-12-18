import '@fontsource/open-runde/600.css';
import { useEffect, useState } from 'react';
import './Auth.css';
import PrimaryButtonChevron from './PrimaryButtonChevron.jsx';
import { useAppLanguage } from '../../shared/AppLanguageProvider.jsx';
import { isResponseLanguage, RESPONSE_LANGUAGE_OPTIONS } from '../../shared/responseLanguages.js';
import heysolvelyMark from '../assets/heysolvely-mark.png';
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
  opening: 'Opening your browser…',
  finishing: 'Finishing sign-in…',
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
  accountDeleted = false,
}) {
  const { t } = useAppLanguage();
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

  const handoffMessage = accountDeleted ? 'Your account was deleted.' : checking
    ? 'Checking your sign-in status…'
    : handoffState === 'error'
      ? 'Secure sign-in could not be completed. Please start sign-in again from this app.'
      : handoffMessages[handoffState];
  const win = window.app?.win;
  const showProgress = !languageError && (checking || busy || handoffState === 'opened');
  const signInLabel = busy ? handoffMessages[handoffState]
    : handoffState === 'opened' ? 'Open browser again' : 'Sign in';

  return (
    <main className="welcome-root" aria-labelledby="welcome-title">
      <div className="welcome-window-bar">
        <label className="welcome-language-icon" title={t('AI response language')}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" x2="11" y1="5" y2="5" />
            <line x1="7" x2="7" y1="3" y2="5" />
            <line x1="11.037" x2="16.222" y1="15" y2="15" />
            <path d="m9.5,5c-.479,6.354-6.5,6.5-6.5,6.5" />
            <path d="m9.299,11.191c-1.819-.545-4.487-2.049-4.799-6.191" />
            <polyline points="10.259 17 13.37 9 13.889 9 17 17" />
          </svg>
          <select
            aria-label={t('AI response language')}
            value={language}
            disabled={!languageReady || savingLanguage || busy}
            onChange={(event) => void saveLanguage(event.target.value)}
          >
            {RESPONSE_LANGUAGE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        {win && (
          <div className="welcome-window-controls" role="group" aria-label={t('Window controls')}>
            <button type="button" aria-label={t('Minimize')} title={t('Minimize')} onClick={() => win.minimize()}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M1 6h10" />
              </svg>
            </button>
            <button type="button" aria-label={t('Close')} title={t('Close')} onClick={() => win.close()}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="m1.5 1.5 9 9m0-9-9 9" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <section className="welcome-sign-in-panel">
        <div className="welcome-form">
          <img className="welcome-brand-mark" src={heysolvelyMark} alt="" aria-hidden="true" />
          <h1 id="welcome-title">{t('Welcome to HeySolvely')}</h1>
          <p className="welcome-intro">{t('Sign in once to open your private AI study workspace.')}</p>
          <button
            type="button"
            className="btn-primary btn-primary--sky"
            onClick={() => void saveLanguage(language, true)}
            disabled={checking || busy || !languageReady || savingLanguage}
            aria-label={t(signInLabel === 'Sign in' ? 'Sign in with Google' : signInLabel)}
          >
            {t(signInLabel)}
            <PrimaryButtonChevron />
          </button>
          <p className={`welcome-status welcome-status-${handoffState}`} role="status">
            {showProgress && <span className="welcome-status-spinner" aria-hidden="true" />}
            {(languageError || handoffMessage) && t(languageError || handoffMessage)}
          </p>
        </div>
        <footer className="welcome-footer">
          <p className="welcome-consent">
            {t('By continuing, you agree to our')}{' '}<PolicyLink page="terms">{t('Terms of Service')}</PolicyLink>
            {' '}{t('and')}{' '}<PolicyLink page="privacy">{t('Privacy Policy')}</PolicyLink>.
          </p>
          <div className="welcome-school-logos" role="region" aria-label={t('School logos')} tabIndex={0}>
            <div className="welcome-school-track" style={{ '--school-cycle-duration': `${schoolLogos.length * 9}s` }}>
              {[false, true].map((repeat) => (
                <div
                  key={String(repeat)}
                  className={`welcome-school-group${repeat ? ' welcome-school-repeat' : ''}`}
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
