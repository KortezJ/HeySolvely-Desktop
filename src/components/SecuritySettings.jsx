import { useEffect, useRef, useState } from 'react';
import { useAppLanguage } from '../../shared/AppLanguageProvider.jsx';
import { supabase } from '../lib/supabase.js';
import { SettingRow, SettingsGroup } from './SettingsRows.jsx';

const deleteErrors = {
  reauthenticate: 'Sign out and sign back in before deleting your account.',
  confirmation_required: 'Type DELETE to confirm.',
  billing_active: 'Cancel your subscription and wait for it to end before deleting your account.',
  checkout_open: 'An open checkout is linked to your account. Try again after it expires.',
  account_busy: 'An account change is already in progress. Try again shortly.',
};

function deviceLabel(agent, t) {
  const ua = agent || '';
  const platform = /Windows/i.test(ua) ? 'Windows'
    : /Android/i.test(ua) ? 'Android'
    : /iPad|iPhone|iPod/i.test(ua) ? 'iOS'
    : /CrOS/i.test(ua) ? 'ChromeOS'
    : /Macintosh|Mac OS/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux'
    : null;
  const browser = /Electron/i.test(ua) ? t('HeySolvely desktop')
    : /Edg\//i.test(ua) ? 'Microsoft Edge'
    : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /Chrome|CriOS/i.test(ua) ? 'Chrome'
    : /Safari/i.test(ua) ? 'Safari'
    : null;
  return [platform, browser].filter(Boolean).join(' · ') || t('Unknown device');
}

function SecurityDialog({ dialogRef, title, busy, onReset, children }) {
  const { t } = useAppLanguage();
  return (
    <dialog
      ref={dialogRef}
      className="dashboard-search-dialog security-dialog"
      aria-label={t(title)}
      onClose={onReset}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
    >
      <h3>{t(title)}</h3>
      {children}
    </dialog>
  );
}

function PasswordDialog({ dialogRef, onSaved }) {
  const { t } = useAppLanguage();
  const formRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [codeStep, setCodeStep] = useState(null);
  const [requireCurrentPassword, setRequireCurrentPassword] = useState(false);

  const sendCode = async () => {
    setBusy(true);
    setError('');
    try {
      const { error: sendError } = await supabase.auth.reauthenticate();
      if (sendError) throw sendError;
      setCodeStep('sent');
    } catch {
      setError('Could not send a verification code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (busy || codeStep === 'required') return;
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (password !== fields.get('confirm-password')) {
      setError('Passwords do not match.');
      return;
    }

    const nonce = fields.get('nonce')?.trim();
    const currentPassword = fields.get('current-password');
    setBusy(true);
    setError('');
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        ...(nonce ? { nonce } : {}),
        ...(currentPassword ? { current_password: currentPassword } : {}),
      });
      if (updateError) throw updateError;
      dialogRef.current?.close();
      onSaved();
    } catch (updateError) {
      if (updateError.code === 'reauthentication_needed') {
        setCodeStep('required');
      } else if (updateError.code === 'reauthentication_not_valid') {
        setError('That verification code is invalid or expired.');
      } else if (updateError.code === 'same_password') {
        setError('Choose a different password.');
      } else if (updateError.code === 'weak_password') {
        setError('Choose a stronger password.');
      } else if (updateError.code === 'current_password_required' || updateError.code === 'current_password_mismatch') {
        setRequireCurrentPassword(true);
        setError('Enter your current password to continue.');
      } else {
        setError('Could not save your password. Try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SecurityDialog
      dialogRef={dialogRef}
      title="Set password"
      busy={busy}
      onReset={() => {
        formRef.current?.reset();
        setCodeStep(null);
        setRequireCurrentPassword(false);
        setError('');
      }}
    >
      <form ref={formRef} onSubmit={savePassword}>
        {requireCurrentPassword && (
          <label>
            {t('Current password')}
            <input type="password" name="current-password" autoComplete="current-password" required disabled={busy} />
          </label>
        )}
        <label>
          {t('New password')}
          <input type="password" name="password" autoComplete="new-password" required autoFocus disabled={busy} />
        </label>
        <label>
          {t('Confirm password')}
          <input type="password" name="confirm-password" autoComplete="new-password" required disabled={busy} />
        </label>
        {codeStep === 'sent' && (
          <label>
            {t('Verification code')}
            <input name="nonce" autoComplete="one-time-code" inputMode="numeric" required disabled={busy} />
          </label>
        )}
        {codeStep && (
          <div className="security-verification">
            <p className="settings-item-sub" role="status">{t(codeStep === 'sent' ? 'Check your email for the verification code.' : 'Verify your email to save a password.')}</p>
            <button type="button" className="settings-btn-secondary" disabled={busy} onClick={() => void sendCode()}>
              {t(codeStep === 'sent' ? 'Send a new code' : 'Send code')}
            </button>
          </div>
        )}
        {error && <p className="settings-inline-error" role="alert">{t(error)}</p>}
        <div className="security-dialog-actions">
          <button type="button" className="settings-btn-secondary" disabled={busy} onClick={() => dialogRef.current?.close()}>{t('Cancel')}</button>
          <button type="submit" className="settings-btn-secondary" disabled={busy || codeStep === 'required'}>{t('Save password')}</button>
        </div>
      </form>
    </SecurityDialog>
  );
}

function DeleteAccountDialog({ dialogRef, serviceOrigin, userId, onDeleted, onOpenBilling }) {
  const { t } = useAppLanguage();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState('');

  const deleteAccount = async (event) => {
    event.preventDefault();
    if (busy || confirmation !== 'DELETE') return;
    setBusy(true);
    setErrorCode('');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || data.session?.user.id !== userId) {
        setErrorCode('reauthenticate');
        return;
      }
      const response = await fetch(`${serviceOrigin}/api/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation }),
        redirect: 'error',
        signal: AbortSignal.timeout(65_000),
      });
      if (response.status !== 204) {
        const payload = await response.json().catch(() => null);
        setErrorCode(response.status === 401 ? 'reauthenticate' : typeof payload?.code === 'string' ? payload.code : 'unavailable');
        return;
      }
      dialogRef.current?.close();
      await onDeleted(userId);
    } catch {
      setErrorCode('unavailable');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SecurityDialog
      dialogRef={dialogRef}
      title="Delete account"
      busy={busy}
      onReset={() => { setConfirmation(''); setErrorCode(''); }}
    >
      <p className="settings-item-sub">{t('Deleting your account permanently removes your sign-in and saved HeySolvely sessions.')}</p>
      <form onSubmit={deleteAccount}>
        <label>
          {t('Type DELETE to confirm.')}
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            autoFocus
          />
        </label>
        {errorCode && (
          <p className="settings-inline-error" role="alert">
            {t(Object.hasOwn(deleteErrors, errorCode) ? deleteErrors[errorCode] : 'Could not delete your account. Try again shortly.')}
          </p>
        )}
        <div className="security-dialog-actions">
          {errorCode === 'billing_active' && (
            <button
              type="button"
              className="settings-btn-secondary"
              onClick={() => { dialogRef.current?.close(); onOpenBilling(); }}
            >
              {t('Open Billing')}
            </button>
          )}
          <button type="button" className="settings-btn-secondary" disabled={busy} onClick={() => dialogRef.current?.close()}>{t('Cancel')}</button>
          <button type="submit" className="settings-btn-secondary security-delete-action" disabled={busy || confirmation !== 'DELETE'}>
            {t(busy ? 'Deleting account…' : 'Delete account')}
          </button>
        </div>
      </form>
    </SecurityDialog>
  );
}

export default function SecuritySettings({ session, serviceOrigin, onAccountDeleted, onOpenBilling }) {
  const { locale, t } = useAppLanguage();
  const signedIn = Boolean(supabase && session?.access_token);
  const [devices, setDevices] = useState(null);
  const [deviceError, setDeviceError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [notice, setNotice] = useState('');
  const passwordDialog = useRef(null);
  const deleteDialog = useRef(null);
  const refreshDevices = () => setRefreshCount((count) => count + 1);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    const loadDevices = async () => {
      setDevices(null);
      setDeviceError('');
      try {
        const { data, error } = await supabase.rpc('list_active_devices').abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        setDevices(data || []);
      } catch {
        if (!controller.signal.aborted) setDeviceError('Could not load active devices.');
      }
    };
    void loadDevices();
    return () => controller.abort();
  }, [signedIn, refreshCount]);

  const signOutOthers = async () => {
    if (signingOutOthers) return;
    setSigningOutOthers(true);
    setNotice('');
    setDeviceError('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) throw error;
      setDevices((current) => current?.filter(({ is_current }) => is_current) ?? null);
      setNotice('Other sign-ins were revoked.');
      refreshDevices();
    } catch {
      setDeviceError('Could not sign out other devices. Try again.');
    } finally {
      setSigningOutOthers(false);
    }
  };

  const timeFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      {!signedIn && <p className="settings-item-sub security-status">{t('Sign in with a Solvely account to manage security.')}</p>}
      {notice && <p className="settings-item-sub security-status" role="status">{t(notice)}</p>}
      <SettingsGroup title="Password">
        <SettingRow title="Account password" description="Set a password to sign in with your email.">
          <button type="button" className="settings-btn-secondary" aria-haspopup="dialog" disabled={!signedIn} onClick={() => passwordDialog.current?.showModal()}>
            {t('Set password')}
          </button>
        </SettingRow>
      </SettingsGroup>
      <SettingsGroup title="Active devices">
        {signedIn && devices?.map((device) => (
          <SettingRow
            key={device.id}
            title={deviceLabel(device.user_agent, t)}
            description={device.last_seen_at && t('Last active {date}', { date: timeFormat.format(new Date(device.last_seen_at)) })}
          >
            {device.is_current && <span className="security-device-badge">{t('This session')}</span>}
          </SettingRow>
        ))}
        {signedIn && (deviceError || !devices?.length) && (
          <SettingRow title={deviceError || (devices ? 'No active devices found.' : 'Loading devices…')}>
            {(deviceError || devices) && <button type="button" className="settings-btn-secondary" onClick={refreshDevices}>{t('Refresh')}</button>}
          </SettingRow>
        )}
        <SettingRow title="Manage device access" description="The desktop app and your browser may share a sign-in.">
          <button
            type="button"
            className="settings-btn-secondary"
            disabled={!signedIn || signingOutOthers || !devices?.some((device) => !device.is_current)}
            onClick={() => void signOutOthers()}
          >
            {t('Sign out other devices')}
          </button>
        </SettingRow>
      </SettingsGroup>
      <SettingsGroup title="Account deletion">
        <SettingRow title="Permanently delete your account" description="Remove your account and saved sessions.">
          <button type="button" className="settings-btn-secondary security-delete-action" aria-haspopup="dialog" disabled={!signedIn} onClick={() => deleteDialog.current?.showModal()}>
            {t('Delete account')}
          </button>
        </SettingRow>
      </SettingsGroup>
      {signedIn && (
        <>
          <PasswordDialog
            dialogRef={passwordDialog}
            onSaved={() => { setNotice('Password saved.'); refreshDevices(); }}
          />
          <DeleteAccountDialog
            dialogRef={deleteDialog}
            serviceOrigin={serviceOrigin}
            userId={session.user.id}
            onDeleted={onAccountDeleted}
            onOpenBilling={onOpenBilling}
          />
        </>
      )}
    </>
  );
}
