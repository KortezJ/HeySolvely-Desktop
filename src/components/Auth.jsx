import './Auth.css';

export default function Auth({
  onContinueWithGoogle,
  busy,
  handoffState = 'idle',
}) {
  const handoffMessage = handoffState === 'opened'
    ? 'Finish signing in in your browser. This window will update automatically.'
    : handoffState === 'error'
      ? 'Secure sign-in could not be completed. Please start sign-in again from this app.'
      : '';

  return (
    <main className="onboarding-root" aria-label="Sign in">
      <button
        type="button"
        className="onboarding-sign-in"
        onClick={onContinueWithGoogle}
        disabled={busy}
      >
        {busy ? 'Opening browser...' : 'Sign in with Google'}
      </button>
      {handoffMessage ? (
        <p className={`onboarding-status onboarding-status-${handoffState}`} role="status">
          {handoffMessage}
        </p>
      ) : null}
    </main>
  );
}
