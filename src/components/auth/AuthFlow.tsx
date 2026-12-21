import React, { useState, useEffect } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UnivexaLogo } from '../common/BrandMark';
import { apiFetch } from '../../lib/apiClient';
import { isSupabaseConfigured, supabase } from '../../supabaseClient.js';

export const AuthFlow: React.FC<{ mode?: 'select' | 'login' | 'register' }> = () => {
  const {
    selectedAuthRole,
    setSelectedAuthRole,
    bootstrapWorkspace,
    setManualAuthInFlight,
    setSuppressSignOutRedirect,
    isPasswordRecovery,
    setIsPasswordRecovery,
    authError,
    setAuthError,
    navigateTo,
    canGoBack,
    goBack,
    notify,
  } = useAppState();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const isAdminMode = selectedAuthRole === 'admin';
  const displayError = errorMsg || authError || '';

  useEffect(() => {
    setErrorMsg('');
  }, [isPasswordRecovery, selectedAuthRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setAuthError(null);
    setInfoMsg('');

    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
      );
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail || !cleanPassword) {
      setErrorMsg('Please enter your email and password.');
      return;
    }

    if (!emailPattern.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    try {
      if (rememberMe) {
        localStorage.removeItem('univexa_ephemeral_session');
        sessionStorage.removeItem('univexa_tab_alive');
      } else {
        localStorage.setItem('univexa_ephemeral_session', '1');
        sessionStorage.setItem('univexa_tab_alive', '1');
      }
    } catch {
      // Ignore storage restrictions
    }

    setIsLoading(true);
    setManualAuthInFlight(true);
    try {
      let signInRes = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (signInRes.error && isAdminMode) {
        const initialErrorMsg = signInRes.error.message || 'Invalid login credentials.';
        try {
          await apiFetch('/api/auth/admin-bootstrap', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
              email: cleanEmail,
              password: cleanPassword,
            }),
          });
          signInRes = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password: cleanPassword,
          });
        } catch (bootstrapErr: unknown) {
          setErrorMsg(bootstrapErr instanceof Error ? bootstrapErr.message : initialErrorMsg);
          return;
        }
      }

      if (signInRes.error || !signInRes.data.session) {
        setErrorMsg(signInRes.error?.message || 'Invalid email or password.');
        return;
      }

      const activeSessionToken = signInRes.data.session.access_token;

      let resolvedRole = await bootstrapWorkspace({
        redirectToDashboard: true,
        preferredRole: isAdminMode ? 'admin' : undefined,
        accessToken: activeSessionToken,
      });

      if (isAdminMode && resolvedRole !== 'admin' && resolvedRole !== null) {
        let adminBootstrapErrorMsg = '';
        try {
          await apiFetch('/api/auth/admin-bootstrap', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
              email: cleanEmail,
              password: cleanPassword,
            }),
          });
          resolvedRole = await bootstrapWorkspace({
            redirectToDashboard: true,
            preferredRole: 'admin',
            accessToken: activeSessionToken,
          });
        } catch (bootstrapErr: unknown) {
          adminBootstrapErrorMsg =
            bootstrapErr instanceof Error ? bootstrapErr.message : 'Admin verification failed.';
        }

        if (resolvedRole !== 'admin') {
          setSuppressSignOutRedirect(true);
          await supabase.auth.signOut().catch(() => {});
          setErrorMsg(adminBootstrapErrorMsg || 'You are not authorized for Admin Panel access.');
          return;
        }
      }

      if (!resolvedRole) {
        setSuppressSignOutRedirect(true);
        await supabase.auth.signOut().catch(() => {});
        return;
      }

      notify(
        resolvedRole === 'college'
          ? 'Welcome to the College Portal!'
          : resolvedRole === 'staff'
          ? 'Welcome to the Staff Portal!'
          : resolvedRole === 'admin'
          ? 'Welcome to Admin Panel!'
          : 'Welcome back to your Student Dashboard!'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during sign in.';
      setErrorMsg(message);
    } finally {
      setManualAuthInFlight(false);
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter your registered email address first, then click Forgot Password.');
      return;
    }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setInfoMsg(`Password reset instructions sent to ${cleanEmail}.`);
        notify(`Password reset instructions sent to ${cleanEmail}.`);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to send password reset instructions.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setAuthError(null);
    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
      );
      return;
    }
    setIsLoading(true);
    try {
      try {
        sessionStorage.setItem('univexa_pending_oauth_role', 'auto');
      } catch {
        // Ignore sessionStorage restrictions
      }
      try {
        localStorage.setItem(
          'univexa_pending_oauth_role',
          JSON.stringify({ role: 'auto', ts: Date.now() })
        );
      } catch {
        // Ignore localStorage restrictions
      }
      const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: currentOrigin,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        setIsLoading(false);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred during Google authentication.'
      );
      setIsLoading(false);
    }
  };

  const handlePasswordRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    const trimmed = newPassword.trim();
    if (trimmed.length < 8) {
      setErrorMsg('Password must consist of at least 8 characters.');
      return;
    }
    if (!/[^a-zA-Z0-9\s]/.test(trimmed)) {
      setErrorMsg('Password must contain at least one special character (e.g. @, #, $, %, etc.).');
      return;
    }
    if (trimmed !== confirmNewPassword.trim()) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: trimmed });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setIsPasswordRecovery(false);
      setNewPassword('');
      setConfirmNewPassword('');
      setSuppressSignOutRedirect(true);
      await supabase.auth.signOut().catch(() => {});
      const okMsg = 'Your password has been updated. Please sign in with your new password.';
      setInfoMsg(okMsg);
      notify(okMsg);
      navigateTo('login');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isPasswordRecovery) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <UnivexaLogo showTagline onClick={() => navigateTo('home')} />
            <h1 className="mt-6 font-display text-2xl font-bold text-slate-950">Set New Password</h1>
            <p className="mt-1 text-xs text-slate-500">
              Create a strong new password for your Univexa account.
            </p>
          </div>

          <form onSubmit={handlePasswordRecoverySubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 chars & 1 special character"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isLoading && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              Update Password
            </button>
          </form>

          {displayError && (
            <p className="mt-3 text-center text-xs font-medium text-rose-600" role="alert">
              {displayError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (canGoBack ? goBack() : navigateTo('home'))}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {canGoBack ? 'Back' : 'Back to Home'}
          </button>
          {isAdminMode && (
            <button
              type="button"
              onClick={() => setSelectedAuthRole('student')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
              Admin Mode
            </button>
          )}
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <UnivexaLogo showTagline onClick={() => navigateTo('home')} />
          <h1 className="mt-6 font-display text-2xl font-bold text-slate-950">
            {isAdminMode ? 'Admin Login' : 'Login'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter your email and password to access your account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={isLoading}
              className="font-medium text-blue-600 hover:underline disabled:opacity-60"
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isLoading && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            Login
          </button>
        </form>

        {!isAdminMode && (
          <div className="mt-4">
            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="flex-shrink mx-4 text-slate-400 text-[11px]">Or continue with</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="mt-1 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              Continue with Google
            </button>
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800">
            {infoMsg}
          </div>
        )}

        {displayError && (
          <p className="mt-4 text-center text-xs font-medium text-rose-600" role="alert">
            {displayError}
          </p>
        )}
      </div>

      <footer className="mt-8 flex items-center justify-center gap-4 text-xs text-slate-500">
        <span>© 2026 Univexa</span>
        <span aria-hidden="true">•</span>
        <button
          type="button"
          onClick={() => setSelectedAuthRole(isAdminMode ? 'student' : 'admin')}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
            isAdminMode ? 'text-blue-700' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {isAdminMode ? 'Standard Login' : 'Admin Panel'}
        </button>
      </footer>
    </div>
  );
};

export const SignIn: React.FC = () => <AuthFlow mode="login" />;
export const SignUp: React.FC = () => <AuthFlow mode="login" />;
