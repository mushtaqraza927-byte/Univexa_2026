import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';
import {
  getPasswordChecks,
  parseRecoveryErrorMessage,
  validatePasswordStrength,
} from '../../lib/passwordPolicy';
import { isSupabaseConfigured, supabase } from '../../supabaseClient.js';

interface PasswordSettingsCardProps {
  onNotify?: (message: string) => void;
}

export const PasswordSettingsCard: React.FC<PasswordSettingsCardProps> = ({ onNotify }) => {
  const [hasEmailPassword, setHasEmailPassword] = useState<boolean>(true);
  const [hasGoogle, setHasGoogle] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [loadingProviders, setLoadingProviders] = useState<boolean>(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadAuthIdentities = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoadingProviders(false);
      return;
    }
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        return;
      }
      const user = data.user;
      setUserEmail(user.email || '');
      const identityProviders = (user.identities ?? []).map((id) => String(id.provider || '').toLowerCase());
      const appProviders = Array.isArray(user.app_metadata?.providers)
        ? user.app_metadata.providers.map((p: unknown) => String(p || '').toLowerCase())
        : [];
      const allProviders = new Set([...identityProviders, ...appProviders]);
      setHasGoogle(allProviders.has('google'));
      setHasEmailPassword(allProviders.has('email'));
    } catch {
      // Keep default Change Password view if provider metadata cannot be loaded
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthIdentities();
  }, [loadAuthIdentities]);

  const isGoogleOnlyAccount = hasGoogle && !hasEmailPassword;
  const checks = getPasswordChecks(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isSupabaseConfigured) {
      setErrorMsg('Authentication service is not configured.');
      return;
    }

    if (!isGoogleOnlyAccount && !currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      setErrorMsg(strengthError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    if (!isGoogleOnlyAccount && currentPassword === newPassword) {
      setErrorMsg('New password must be different from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isGoogleOnlyAccount) {
        await apiFetch<{ verified: boolean }>('/api/auth/verify-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword }),
        });
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        const message = /same password/i.test(error.message)
          ? 'New password must be different from your current password.'
          : parseRecoveryErrorMessage({ errorDescription: error.message });
        setErrorMsg(message);
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);

      const okText = isGoogleOnlyAccount
        ? 'Password set successfully. You can now sign in with either your email/password or Google.'
        : 'Password updated successfully.';
      setSuccessMsg(okText);
      onNotify?.(okText);
      await loadAuthIdentities();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            {isGoogleOnlyAccount ? (
              <KeyRound className="h-5 w-5" />
            ) : (
              <ShieldCheck className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              {isGoogleOnlyAccount ? 'Set Account Password' : 'Change Password'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isGoogleOnlyAccount
                ? 'You signed in with Google. Set a password below to also log in with your email and password without creating another account.'
                : 'Verify your current password to update your account password.'}
            </p>
          </div>
        </div>
      </div>

      {hasGoogle && (
        <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
          <span className="font-semibold">Google Sign-In Linked:</span>{' '}
          {isGoogleOnlyAccount
            ? `Your profile, role, college membership, and records for ${userEmail || 'your account'} stay intact. You can continue using Google login anytime.`
            : 'You can continue signing in with Google as well as your email and password.'}
        </div>
      )}

      {loadingProviders ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          Loading account security settings...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isGoogleOnlyAccount && (
            <div>
              <label
                htmlFor="settings-current-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Current Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="settings-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-new-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="settings-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-confirm-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="settings-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px]">
            {checks.map((rule) => (
              <li
                key={rule.id}
                className={rule.met ? 'text-emerald-700 font-medium' : 'text-slate-500'}
              >
                {rule.met ? '✓ ' : '• '}
                {rule.label}
              </li>
            ))}
          </ul>

          {errorMsg && (
            <p
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              role="alert"
            >
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {successMsg}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              {submitting && (
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {isGoogleOnlyAccount ? 'Set Password' : 'Update Password'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
