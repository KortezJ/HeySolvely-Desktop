import { useEffect, useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import Auth from './components/Auth.jsx';
import './components/UpdateNotice.css';
import { DESKTOP_AUTH_STORAGE_KEY, supabase, supabasePublishableKey, supabaseUrl } from './lib/supabase.js';
import { useAppLanguage } from '../shared/AppLanguageProvider.jsx';

const BILLING_WEB_ORIGIN = String(import.meta.env.VITE_BILLING_WEB_URL || 'https://www.heysolvely.com').replace(/\/+$/, '');

function UpdateNotice({ notice, onDismiss, onRetry, onRestart, t }) {
  if (!notice) return null;
  const version = notice.version ? `v${notice.version}` : 'HeySolvely';
  const downloading = notice.status === 'downloading';
  const ready = notice.status === 'ready';
  const error = notice.status === 'error';
  const installing = notice.status === 'installing';
  const percent = Number.isFinite(notice.percent) ? notice.percent : null;

  return (
    <section className="desktop-update-notice" role="status" aria-live="polite">
      <button className="desktop-update-dismiss" type="button" onClick={onDismiss} aria-label={t('Dismiss')}>×</button>
      <span className={`desktop-update-indicator${error ? ' is-error' : ''}${ready ? ' is-ready' : ''}`} aria-hidden="true">
        {ready ? '✓' : error ? '!' : <span />}
      </span>
      <div className="desktop-update-copy">
        <strong>{t(downloading ? 'Downloading update' : ready ? 'Update ready' : error ? 'Update failed' : installing ? 'Installing update' : 'Update')}</strong>
        <p>{downloading
          ? t('Downloading {version}…', { version })
          : ready
            ? t('{version} is ready. Restart HeySolvely to finish installing.', { version })
            : error
              ? notice.message || t('The update could not be downloaded.')
              : installing
                ? t('Restarting HeySolvely to finish the update…')
                : ''}</p>
        {downloading && (
          <div className={`desktop-update-progress${percent === null ? ' is-indeterminate' : ''}`}>
            <span style={percent === null ? undefined : { width: `${percent}%` }} />
          </div>
        )}
      </div>
      {ready && <button className="desktop-update-action" type="button" onClick={onRestart}>{t('Restart to update')}</button>}
      {error && <button className="desktop-update-action" type="button" onClick={onRetry}>{t('Try again')}</button>}
    </section>
  );
}

export default function App() {
  const { t } = useAppLanguage();
  const authBypassEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_AUTH_BYPASS === 'true';
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState(null);
  const [authHandoff, setAuthHandoff] = useState('idle');
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [designPreviewEnabled, setDesignPreviewEnabled] = useState(authBypassEnabled);
  const [updateNotice, setUpdateNotice] = useState(null);

  useEffect(() => window.app?.updates?.onStatus?.((notice) => setUpdateNotice(notice)), []);

  const handleUpdateRetry = async () => {
    setUpdateNotice({ status: 'downloading', version: null, percent: null });
    try {
      const check = await window.app?.updates?.check?.();
      if (check?.ready) {
        setUpdateNotice({ status: 'ready', version: check.remoteVersion });
        return;
      }
      if (!check?.ok || !check.available || !check.canInstall) {
        throw new Error(check?.error || 'No downloadable update is available.');
      }
      const downloaded = await window.app?.updates?.download?.();
      if (!downloaded?.ok) throw new Error(downloaded?.error || 'Could not download the update.');
      setUpdateNotice({ status: 'ready', version: downloaded.version });
    } catch (error) {
      setUpdateNotice({ status: 'error', message: error?.message || 'The update could not be downloaded.' });
    }
  };

  const handleUpdateRestart = async () => {
    setUpdateNotice((notice) => ({ ...notice, status: 'installing' }));
    const result = await window.app?.updates?.install?.();
    if (!result?.ok) setUpdateNotice({ status: 'error', message: result?.error || 'Could not install the update.' });
  };

  useEffect(() => {
    let mounted = true;

    if (authBypassEnabled) {
      setAuthReady(true);
      return () => { mounted = false; };
    }

    if (!supabase) {
      setAuthReady(true);
      return () => { mounted = false; };
    }

    void window.app?.auth?.configure?.({ url: supabaseUrl, publishableKey: supabasePublishableKey });

    const syncSession = async (nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (nextSession) {
        setAuthHandoff('idle');
        await window.app?.auth?.syncSession?.(nextSession);
      } else {
        await window.app?.auth?.clearSession?.();
      }
    };

    const initialize = async () => {
      // The browser can return through the custom protocol while the desktop
      // renderer is still mounting. Read the main-process copy first so a
      // one-time deep-link event cannot leave the app stuck on the Welcome
      // screen.
      const pendingSession = await window.app?.auth?.getSession?.();
      if (pendingSession?.access_token && pendingSession?.refresh_token) {
        const { data, error } = await supabase.auth.setSession({
          access_token: pendingSession.access_token,
          refresh_token: pendingSession.refresh_token,
        });
        if (error) console.error('[auth] Could not restore desktop handoff:', error.message);
        if (data.session) {
          await syncSession(data.session);
          if (mounted) setAuthReady(true);
          return;
        }
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) console.error('[auth] Could not restore desktop session:', error.message);
      if (!mounted) return;
      await syncSession(data.session);
      if (mounted) setAuthReady(true);
    };

    const { data: authSubscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'INITIAL_SESSION') return;
      void syncSession(nextSession);
    });

    const removeDeepLinkListener = window.app?.auth?.onDeepLink?.((nextSession) => {
      if (mounted) setAuthHandoff('finishing');
      void (async () => {
        try {
          if (!nextSession?.access_token || !nextSession?.refresh_token) {
            throw new Error('The desktop sign-in response was incomplete.');
          }
          const { data, error } = await supabase.auth.setSession({
            access_token: nextSession.access_token,
            refresh_token: nextSession.refresh_token,
          });
          if (error) throw error;
          if (!data.session) throw new Error('The desktop sign-in session could not be restored.');
          await syncSession(data.session);
        } catch (error) {
          console.error('[auth] Could not apply desktop sign-in:', error?.message || error);
          if (mounted) setAuthHandoff('error');
        }
      })();
    });
    const removeDeepLinkErrorListener = window.app?.auth?.onDeepLinkError?.(() => {
      if (mounted) setAuthHandoff('error');
    });

    const removeSessionListener = window.app?.auth?.onSessionUpdated?.((nextSession) => {
      void syncSession(nextSession);
    });
    const removeSignedOutListener = window.app?.auth?.onSignedOut?.(() => {
      void supabase.auth.signOut();
    });

    void initialize();

    return () => {
      mounted = false;
      authSubscription.subscription.unsubscribe();
      removeDeepLinkListener?.();
      removeDeepLinkErrorListener?.();
      removeSessionListener?.();
      removeSignedOutListener?.();
    };
  }, []);

  const handleSignIn = async () => {
    setAccountDeleted(false);
    setAuthHandoff('opening');
    try {
      const result = await window.app?.auth?.openWeb?.({ view: 'sign-in', provider: 'google' });
      if (!result?.ok) {
        throw new Error(result?.error || 'The browser sign-in page could not be opened.');
      }
      setAuthHandoff((state) => state === 'opening' ? 'opened' : state);
    } catch (error) {
      console.error('[auth] Could not open browser sign-in:', error?.message || error);
      setAuthHandoff('error');
    }
  };

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    setStartError('');
    try {
      if (session?.user && supabase) {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('free_ai_uses')
          .eq('id', session.user.id)
          .maybeSingle();
        if (error) throw error;

        if (profile?.free_ai_uses >= 5) {
          const response = await fetch(`${BILLING_WEB_ORIGIN}/api/pass-status`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) throw new Error('Could not verify your subscription. Please try again.');
          const { pass } = await response.json();
          const plan = String(pass?.plan || pass?.tier || '').toLowerCase();
          const hasPro = pass?.status === 'active' && plan !== '' && !['free', 'basic'].includes(plan);
          if (!hasPro) {
            const opened = await window.app?.openExternal?.(`${BILLING_WEB_ORIGIN}/pricing`);
            if (!opened) throw new Error('Could not open the pricing page. Please try again.');
            return { ok: true, redirectedToPricing: true };
          }
        }
      }
      // Use the persisted setting from the main process instead of forcing
      // the overlay back into stealth mode every time it opens.
      const openOverlay = window.app?.overlay?.open;
      if (typeof openOverlay !== 'function') {
        throw new Error('The desktop overlay is unavailable. Please restart HeySolvely.');
      }
      const result = await openOverlay();
      if (!result?.ok) {
        throw new Error(result?.error || 'The overlay could not be opened.');
      }
      return result;
    } catch (error) {
      const message = error?.message || 'The overlay could not be opened.';
      console.error('[overlay] Could not start:', message);
      setStartError(message);
      throw error;
    } finally {
      setStarting(false);
    }
  };

  const handleSignOut = async () => {
    setAccountDeleted(false);
    setDesignPreviewEnabled(false);
    try {
      await window.app?.session?.stop?.();
      await window.app?.overlay?.close?.();
      if (supabase) await supabase.auth.signOut();
      await window.app?.auth?.clearSession?.();
    } catch (err) {
      console.error('[auth] sign-out error:', err);
    }
  };

  const handleAccountDeleted = async (userId) => {
    if (session?.user?.id !== userId) return;
    try {
      const result = await window.app?.auth?.clearDeletedAccount?.(userId);
      if (result?.ok === false) console.warn('[auth] Could not clear all local account data.');
    } catch (error) {
      console.error('[auth] Could not clear local account data:', error);
    }
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id === userId) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
    } catch (error) {
      console.warn('[auth] Could not complete local sign-out:', error);
    } finally {
      try {
        const storedSession = JSON.parse(localStorage.getItem(DESKTOP_AUTH_STORAGE_KEY));
        if (storedSession?.user?.id === userId) localStorage.removeItem(DESKTOP_AUTH_STORAGE_KEY);
      } catch {
        // Leave unreadable local storage to the auth client on its next load.
      }
      setSession((current) => current?.user?.id === userId ? null : current);
      setAccountDeleted(true);
      setAuthHandoff('idle');
    }
  };

  // The preview path is intentionally limited to Vite development builds and
  // must be explicitly enabled in local environment configuration. It never
  // becomes an authentication path in a packaged or production build.
  const bypassSession = authBypassEnabled && designPreviewEnabled && !session
    ? {
        user: {
          id: 'local-dev-user',
          email: 'dev@heysolvely.local',
          user_metadata: { full_name: 'Developer' },
        },
      }
    : session;
  const showingDashboard = authReady && Boolean(bypassSession);

  useEffect(() => {
    window.app?.win?.setDashboardSizeLocked?.(showingDashboard);
  }, [showingDashboard]);

  if (!showingDashboard) {
    return <>
      <Auth
        onContinueWithGoogle={handleSignIn}
        checking={!authReady}
        busy={authHandoff === 'opening' || authHandoff === 'finishing'}
        handoffState={authHandoff}
        accountDeleted={accountDeleted}
      />
      <UpdateNotice notice={updateNotice} onDismiss={() => setUpdateNotice(null)} onRetry={handleUpdateRetry} onRestart={handleUpdateRestart} t={t} />
    </>;
  }

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <Dashboard
        onStart={handleStart}
        starting={starting}
        onSignOut={handleSignOut}
        onAccountDeleted={handleAccountDeleted}
        userSession={bypassSession}
      />
      {startError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 24,
            zIndex: 100,
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            maxWidth: 'min(520px, calc(100vw - 32px))',
            padding: '12px 14px',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            borderRadius: 12,
            background: 'rgba(40, 17, 22, 0.96)',
            color: '#fecaca',
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.35)',
            fontSize: 13,
          }}
        >
          <span>{startError}</span>
          <button
            type="button"
            onClick={() => setStartError('')}
            style={{
              border: 0,
              background: 'transparent',
              color: '#fecaca',
              cursor: 'pointer',
              fontSize: 18,
              lineHeight: 1,
            }}
            aria-label="Dismiss overlay error"
          >
            ×
          </button>
        </div>
      )}
      <UpdateNotice notice={updateNotice} onDismiss={() => setUpdateNotice(null)} onRetry={handleUpdateRetry} onRestart={handleUpdateRestart} t={t} />
    </div>
  );
}

