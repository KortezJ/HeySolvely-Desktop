import { useEffect, useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import Auth from './components/Auth.jsx';
import { supabase, supabasePublishableKey, supabaseUrl } from './lib/supabase.js';

export default function App() {
  const [starting, setStarting] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState(null);
  const [authHandoff, setAuthHandoff] = useState('idle');

  useEffect(() => {
    let mounted = true;

    if (!supabase) {
      setAuthReady(true);
      return () => { mounted = false; };
    }

    void window.app?.auth?.configure?.({ url: supabaseUrl, publishableKey: supabasePublishableKey });

    const syncSession = async (nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (nextSession) {
        await window.app?.auth?.syncSession?.(nextSession);
      } else {
        await window.app?.auth?.clearSession?.();
      }
    };

    const initialize = async () => {
      // The browser can return through the custom protocol while the desktop
      // renderer is still mounting. Read the main-process copy first so a
      // one-time deep-link event cannot leave the app stuck on onboarding.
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
      void (async () => {
        const { data, error } = await supabase.auth.setSession({
          access_token: nextSession.access_token,
          refresh_token: nextSession.refresh_token,
        });
        if (error) {
          console.error('[auth] Could not apply desktop sign-in:', error.message);
          return;
        }
        await syncSession(data.session);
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
    setAuthHandoff('opening');
    try {
      const result = await window.app?.auth?.openWeb?.({ view: 'sign-in', provider: 'google' });
      if (!result?.ok) {
        throw new Error(result?.error || 'The browser sign-in page could not be opened.');
      }
      setAuthHandoff('opened');
    } catch (error) {
      console.error('[auth] Could not open browser sign-in:', error?.message || error);
      setAuthHandoff('error');
    }
  };

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    try {
      // Use the persisted setting from the main process instead of forcing
      // the overlay back into stealth mode every time it opens.
      const result = await window.app?.overlay?.open?.();
      if (!result?.ok) {
        throw new Error(result?.error || 'The overlay could not be opened.');
      }
    } catch (error) {
      console.error('[overlay] Could not start:', error?.message || error);
    } finally {
      setStarting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await window.app?.session?.stop?.();
      await window.app?.overlay?.close?.();
      if (supabase) await supabase.auth.signOut();
      await window.app?.auth?.clearSession?.();
    } catch (err) {
      console.error('[auth] sign-out error:', err);
    }
  };

  const authBypassEnabled = import.meta.env.VITE_ENABLE_AUTH_BYPASS === 'true';
  const bypassSession = authBypassEnabled && !session
    ? {
        user: {
          id: 'local-dev-user',
          email: 'dev@heysolvely.local',
          user_metadata: { full_name: 'Developer' },
        },
      }
    : session;

  if (!authReady) {
    return (
      <main className="onboarding-root" aria-label="Loading sign-in">
        <p className="onboarding-status">Checking your sign-in status...</p>
      </main>
    );
  }

  if (!bypassSession) {
    return (
      <Auth
        onContinueWithGoogle={handleSignIn}
        busy={authHandoff === 'opening'}
        handoffState={authHandoff}
      />
    );
  }

  return (
    <Dashboard
      onStart={handleStart}
      starting={starting}
      onSignOut={handleSignOut}
      userSession={bypassSession}
    />
  );
}

