import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UserRole } from '../../types/univexa';
import { UnivexaLogo } from '../common/BrandMark';
import { apiFetch } from '../../lib/apiClient';
import { isSupabaseConfigured, supabase } from '../../supabaseClient.js';

const ROLE_META: Record<
  UserRole,
  {
    label: string;
    loginTitle: string;
    registerTitle: string;
    idLabel: string;
    idPlaceholder: string;
    heroHeadline: string;
    heroSub: string;
    accentBg: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  student: {
    label: 'Student',
    loginTitle: 'Student Login',
    registerTitle: 'Create Student Account',
    idLabel: 'Email',
    idPlaceholder: 'student@college.edu.in',
    heroHeadline: 'Your Growth, Our Priority',
    heroSub: 'Learn across campuses, collaborate on real projects, and plan your placement journey.',
    accentBg: 'from-blue-50 to-indigo-50 border-blue-100',
    Icon: GraduationCap,
  },
  college: {
    label: 'College',
    loginTitle: 'College Login',
    registerTitle: 'Register Institution',
    idLabel: 'Official College Email',
    idPlaceholder: 'office@college.edu.in',
    heroHeadline: 'Stronger Colleges, Bigger Impact',
    heroSub: 'Manage authorized staff, publish official hackathons, and track campus engagement.',
    accentBg: 'from-slate-100 to-blue-50 border-slate-200',
    Icon: Building2,
  },
  staff: {
    label: 'Staff',
    loginTitle: 'Staff Login',
    registerTitle: 'Faculty Registration',
    idLabel: 'Faculty Email',
    idPlaceholder: 'faculty@college.edu.in',
    heroHeadline: 'Mentor Classes With Clarity',
    heroSub: 'Manage students class-wise, upload verified materials, and monitor placement readiness.',
    accentBg: 'from-emerald-50 to-slate-50 border-emerald-100',
    Icon: UserCheck,
  },
  admin: {
    label: 'Admin',
    loginTitle: 'Admin Login',
    registerTitle: 'Administrator Access',
    idLabel: 'Admin Email ID',
    idPlaceholder: 'admin@univexa.in',
    heroHeadline: 'Safe. Fair. Trusted.',
    heroSub: 'Verify institutions, review flagged opportunities, and keep the ecosystem reliable.',
    accentBg: 'from-slate-100 to-violet-50 border-slate-200',
    Icon: ShieldCheck,
  },
};

export const AuthFlow: React.FC<{ mode: 'select' | 'login' | 'register' }> = ({ mode }) => {
  const {
    selectedAuthRole,
    setSelectedAuthRole,
    publicColleges,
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
  const [usn, setUsn] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const meta = ROLE_META[selectedAuthRole];
  const RoleIcon = meta.Icon;
  const displayError = errorMsg || authError || '';

  useEffect(() => {
    setErrorMsg('');
  }, [mode, selectedAuthRole, isPasswordRecovery]);

  useEffect(() => {
    if (selectedAuthRole === 'admin' && mode === 'register') {
      navigateTo('login', { role: 'admin' });
    }
  }, [selectedAuthRole, mode, navigateTo]);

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

    const hasStudentIdentifier =
      selectedAuthRole === 'student' ? Boolean(email.trim() || usn.trim()) : Boolean(email.trim());

    if (!hasStudentIdentifier || !password.trim()) {
      setErrorMsg('Please enter your credentials to continue.');
      return;
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const identifier = email.trim();

    if (identifier && !emailPattern.test(identifier)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (mode === 'register') {
      if (password.trim().length < 8) {
        setErrorMsg('Password must consist of at least 8 characters.');
        return;
      }
      const specialCharPattern = /[^a-zA-Z0-9\s]/;
      if (!specialCharPattern.test(password.trim())) {
        setErrorMsg('Password must contain at least one special character (e.g. @, #, $, %, etc.).');
        return;
      }
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsn = usn.trim().toLowerCase();
    const userEmail = cleanEmail || (selectedAuthRole === 'student' && cleanUsn ? `${cleanUsn}@college.edu.in` : '');

    if (!userEmail || !emailPattern.test(userEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'register' && selectedAuthRole !== 'admin' && !fullName.trim()) {
      setErrorMsg('Please provide your full name.');
      return;
    }
    if (selectedAuthRole === 'college' && mode === 'register' && !collegeName.trim()) {
      setErrorMsg('Please enter your College / Institution Name.');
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
      // Admin login: verify via Supabase Auth + server-side /api/auth/admin-bootstrap
      if (selectedAuthRole === 'admin') {
        let signInRes = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password.trim(),
        });

        if (signInRes.error) {
          await apiFetch('/api/auth/admin-bootstrap', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
              email: cleanEmail,
              password: password.trim(),
            }),
          });
          signInRes = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password: password.trim(),
          });
        }

        if (signInRes.error || !signInRes.data.session) {
          setErrorMsg(signInRes.error?.message || 'Unable to sign in as Administrator.');
          return;
        }

        let resolvedRole = await bootstrapWorkspace({
          redirectToDashboard: true,
          preferredRole: 'admin',
          accessToken: signInRes.data.session.access_token,
        });

        if (resolvedRole === null) {
          setSuppressSignOutRedirect(true);
          await supabase.auth.signOut().catch(() => {});
          return;
        }

        let adminBootstrapErrorMsg = '';
        if (resolvedRole !== 'admin') {
          try {
            await apiFetch('/api/auth/admin-bootstrap', {
              method: 'POST',
              skipAuth: true,
              body: JSON.stringify({
                email: cleanEmail,
                password: password.trim(),
              }),
            });
            resolvedRole = await bootstrapWorkspace({
              redirectToDashboard: true,
              preferredRole: 'admin',
              accessToken: signInRes.data.session.access_token,
            });
          } catch (bootstrapErr: unknown) {
            adminBootstrapErrorMsg =
              bootstrapErr instanceof Error ? bootstrapErr.message : 'Admin verification failed.';
          }
        }

        if (resolvedRole !== 'admin') {
          setSuppressSignOutRedirect(true);
          await supabase.auth.signOut().catch(() => {});
          if (adminBootstrapErrorMsg) {
            setErrorMsg(adminBootstrapErrorMsg);
          } else if (resolvedRole !== null) {
            setErrorMsg('You are not authorized for Admin Panel access.');
          }
          return;
        }
        notify('Welcome to Admin Panel!');
        return;
      }

      let activeSessionToken = '';
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: userEmail,
          password: password.trim(),
          options: {
            emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
            data: {
              full_name: fullName.trim(),
              requested_role: selectedAuthRole,
              college_name: collegeName.trim(),
              usn: usn.trim(),
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        if (!data.session) {
          setInfoMsg(
            `Verification link sent to ${userEmail}. Please confirm your email (check Inbox/Spam), then sign in below.`
          );
          notify('Verification email sent! Please confirm your email, then log in.');
          navigateTo('login', { role: selectedAuthRole });
          return;
        }
        activeSessionToken = data.session.access_token;
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: userEmail,
          password: password.trim(),
        });

        if (error || !data.session) {
          setErrorMsg(error?.message || 'Invalid login credentials.');
          return;
        }
        activeSessionToken = data.session.access_token;
      }

      try {
        const onboarding = await apiFetch<{
          ok: boolean;
          role: UserRole;
          verificationStatus?: string;
          membershipStatus?: string;
          message?: string;
        }>('/api/auth/complete-onboarding', {
          method: 'POST',
          accessToken: activeSessionToken,
          body: JSON.stringify({
            mode,
            requestedRole: selectedAuthRole,
            fullName: fullName.trim(),
            collegeName: collegeName.trim(),
            usn: usn.trim(),
          }),
        });

        if (selectedAuthRole === 'college' && onboarding.verificationStatus === 'Pending') {
          setSuppressSignOutRedirect(true);
          await supabase.auth.signOut();
          const msg =
            onboarding.message ||
            'Institution submitted for Admin approval. You can log in once approved.';
          setInfoMsg(msg);
          notify(msg);
          navigateTo('login', { role: 'college' });
          return;
        }

        if (selectedAuthRole === 'staff' && onboarding.membershipStatus === 'Pending') {
          setSuppressSignOutRedirect(true);
          await supabase.auth.signOut();
          const msg =
            onboarding.message ||
            'Faculty registration submitted. Your College Portal administrator must authorize your email before Staff Portal login is enabled.';
          setInfoMsg(msg);
          notify(msg);
          navigateTo('login', { role: 'staff' });
          return;
        }
      } catch (onboardingErr) {
        setSuppressSignOutRedirect(true);
        await supabase.auth.signOut();
        throw onboardingErr;
      }

      const resolvedRole = await bootstrapWorkspace({
        redirectToDashboard: true,
        preferredRole: selectedAuthRole,
        accessToken: activeSessionToken,
      });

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
          : mode === 'register'
          ? 'Registration successful! Welcome to your Student Dashboard.'
          : 'Welcome back to your Student Dashboard!'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during authentication.';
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
      const pendingRoleValue =
        mode === 'select'
          ? 'auto'
          : selectedAuthRole === 'admin'
          ? 'auto'
          : selectedAuthRole;
      try {
        sessionStorage.setItem('univexa_pending_oauth_role', pendingRoleValue);
      } catch {
        // Ignore sessionStorage restrictions
      }
      try {
        localStorage.setItem(
          'univexa_pending_oauth_role',
          JSON.stringify({ role: pendingRoleValue, ts: Date.now() })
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
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during Google authentication.';
      setErrorMsg(message);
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
      navigateTo('login', { role: selectedAuthRole });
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

  if (mode === 'select') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
          <div className="mb-4 flex items-center justify-start">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : navigateTo('home'))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {canGoBack ? 'Back' : 'Back to Home'}
            </button>
          </div>

          <div className="flex flex-col items-center text-center">
            <UnivexaLogo showTagline onClick={() => navigateTo('home')} />
            <h1 className="mt-6 font-display text-2xl font-bold text-slate-950">Login</h1>
            <p className="mt-1 text-sm text-slate-500">Choose your login type</p>
          </div>

          <div className="mt-6 space-y-3">
            {(['student', 'college', 'staff'] as UserRole[]).map((role) => {
              const item = ROLE_META[role];
              const ItemIcon = item.Icon;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedAuthRole(role);
                    navigateTo('login', { role });
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-blue-500 hover:bg-blue-50/40"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                      <ItemIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-slate-950">{item.label}</p>
                      <p className="text-xs text-slate-500">{item.heroSub.slice(0, 48)}...</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-center border-t border-slate-100 pt-5 text-xs">
            <span className="text-slate-500">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => navigateTo('register', { role: 'student' })}
                className="font-semibold text-blue-600 hover:underline"
              >
                Register
              </button>
            </span>
          </div>

          <div className="mt-4">
            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-slate-400 text-[11px]">Or continue with</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="mt-2 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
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
            {displayError && (
              <p className="mt-3 text-center text-xs font-medium text-rose-600" role="alert">
                {displayError}
              </p>
            )}
          </div>
        </div>

        <footer className="mt-8 flex items-center justify-center gap-4 text-xs text-slate-500">
          <span>© 2026 Univexa</span>
          <span aria-hidden="true">•</span>
          <button
            type="button"
            onClick={() => {
              setSelectedAuthRole('admin');
              navigateTo('login', { role: 'admin' });
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-950 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
            Admin Panel
          </button>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Form Column */}
        <div className="md:col-span-7 p-6 sm:p-9">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : navigateTo('home'))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {canGoBack ? 'Back' : 'Back to Home'}
            </button>
            {selectedAuthRole === 'admin' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
                Admin Panel
              </span>
            )}
          </div>

          <div className="mt-5">
            <UnivexaLogo showTagline size="sm" onClick={() => navigateTo('home')} />
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold text-slate-950">
            {mode === 'login' ? meta.loginTitle : meta.registerTitle}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'login'
              ? `Sign in to access your ${meta.label.toLowerCase()} dashboard.`
              : `Register as a ${meta.label.toLowerCase()} on Univexa.`}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {selectedAuthRole === 'student' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">USN</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={usn}
                    onChange={(e) => setUsn(e.target.value.toUpperCase())}
                    placeholder="Enter your USN"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {selectedAuthRole !== 'admin' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College / Institution Name
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      list="univexa-approved-colleges"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="Enter college or institution name"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                    <datalist id="univexa-approved-colleges">
                      {publicColleges.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  {mode === 'register' && selectedAuthRole === 'college' && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      New institutions are reviewed by Platform Admin before College Portal login is activated.
                    </p>
                  )}
                  {mode === 'register' && selectedAuthRole === 'staff' && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Your faculty email must be authorized by your College Portal administrator.
                    </p>
                  )}
                </div>
              )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {meta.idLabel}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={meta.idPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <span className="text-[10px] text-slate-400">Min. 8 chars &amp; 1 special character</span>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (e.g. Pass@2026)"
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

            {mode === 'login' && (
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
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isLoading && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {mode === 'login' ? `Login as ${meta.label}` : `Register as ${meta.label}`}
            </button>
          </form>

          {selectedAuthRole !== 'admin' && (
            <div className="mt-4">
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-4 text-slate-400 text-[11px]">Or continue with</span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="mt-1 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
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
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800">
              {infoMsg}
            </div>
          )}

          {displayError && (
            <p className="mt-3 text-center text-xs font-medium text-rose-600" role="alert">
              {displayError}
            </p>
          )}

          <div className="mt-6 flex items-center justify-center border-t border-slate-100 pt-4 text-xs text-slate-500">
            {selectedAuthRole === 'admin' ? (
              <span className="text-slate-400">
                Administrator access is restricted to verified credentials.
              </span>
            ) : mode === 'login' ? (
              <span>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigateTo('register', { role: selectedAuthRole })}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Register
                </button>
              </span>
            ) : (
              <span>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => navigateTo('login', { role: selectedAuthRole })}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Login
                </button>
              </span>
            )}
          </div>
        </div>

        {/* Right Visual / Role Value Column */}
        <div
          className={`md:col-span-5 bg-gradient-to-br ${meta.accentBg} border-t md:border-t-0 md:border-l p-8 flex flex-col justify-center items-center text-center`}
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/80 bg-white shadow-sm text-blue-700">
            <RoleIcon className="h-10 w-10" />
          </div>
          <h2 className="mt-6 font-display text-xl font-bold text-slate-950">
            {meta.heroHeadline}
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-xs">{meta.heroSub}</p>

          <div className="mt-8 w-full rounded-xl border border-white/80 bg-white/80 p-4 text-left space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">
              {selectedAuthRole === 'admin' ? 'Switch to Campus Role' : 'Select Portal Role'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['student', 'college', 'staff'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedAuthRole(r)}
                  className={`rounded-lg border px-2.5 py-1.5 text-center font-medium transition-colors ${
                    selectedAuthRole === r
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-500 hover:text-blue-700'
                  }`}
                >
                  {ROLE_META[r].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <footer className="mt-8 flex items-center justify-center gap-4 text-xs text-slate-500">
        <span>© 2026 Univexa</span>
        <span aria-hidden="true">•</span>
        <button
          type="button"
          onClick={() => {
            setSelectedAuthRole('admin');
            navigateTo('login', { role: 'admin' });
          }}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
            selectedAuthRole === 'admin'
              ? 'text-blue-700'
              : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Admin Panel
        </button>
      </footer>
    </div>
  );
};

export const SignIn: React.FC = () => <AuthFlow mode="login" />;
export const SignUp: React.FC = () => <AuthFlow mode="register" />;

