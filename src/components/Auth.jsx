import '@fontsource/open-runde/600.css';
import './Auth.css';
import PrimaryButtonChevron from './PrimaryButtonChevron.jsx';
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
  opened: 'Finish signing in in your browser. This window will update automatically.',
  error: 'The browser sign-in page could not be opened. Try again.',
};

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
  onUseDesignPreview,
  busy,
  checking = false,
  handoffState = 'idle',
  showDesignPreview = false,
}) {
  const handoffMessage = checking
    ? 'Checking your sign-in status…'
    : handoffState === 'error'
      ? 'Secure sign-in could not be completed. Please start sign-in again from this app.'
      : handoffMessages[handoffState];
  const win = window.app?.win;

  return (
    <main className="onboarding-root" aria-labelledby="onboarding-title">
      {win && (
        <div className="onboarding-window-bar">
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
        </div>
      )}
      <section className="onboarding-sign-in-panel">
        <div className="onboarding-form">
          <h1 id="onboarding-title">Welcome to HeySolvely</h1>
          <p className="onboarding-intro">Your private AI study assistant, always ready on your screen.</p>
          <button
            type="button"
            className="btn-primary btn-primary--sky"
            onClick={onContinueWithGoogle}
            disabled={checking || busy}
            aria-label={busy ? 'Opening browser' : 'Sign in with Google'}
          >
            {busy ? 'Opening browser…' : 'Sign in'}
            <PrimaryButtonChevron />
          </button>
          {showDesignPreview && (
            <>
              <div className="onboarding-preview-divider" aria-hidden="true">
                <span>or</span>
              </div>
              <button
                type="button"
                className="onboarding-preview"
                onClick={onUseDesignPreview}
                disabled={checking || busy}
                aria-label="Preview the design without signing in"
              >
                Preview design
              </button>
              <p className="onboarding-preview-note">Local development preview only</p>
            </>
          )}
          <p className={`onboarding-status onboarding-status-${handoffState}`} role="status">
            {handoffMessage}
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
