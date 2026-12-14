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
import { useAppState, normalizeCollegeName } from '../../context/AppStateContext';
import { UserRole } from '../../types/univexa';
import { UnivexaLogo } from '../common/BrandMark';
import { supabase } from '../../supabaseClient.js';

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
    idLabel: 'Official College Email or AISHE ID',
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
    idLabel: 'Faculty Email or Staff ID',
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
    collegeProfile,
    registeredStudents,
    authorizedStaff,
    authorizedStudents,
    pendingColleges,
    navigateTo,
    canGoBack,
    goBack,
    loginAsRole,
    notify,
  } = useAppState();
  const [usn, setUsn] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const meta = ROLE_META[selectedAuthRole];
  const RoleIcon = meta.Icon;

  useEffect(() => {
    if (selectedAuthRole === 'admin' && mode === 'register') {
      navigateTo('login', { role: 'admin' });
    }
  }, [selectedAuthRole, mode, navigateTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const hasStudentIdentifier =
      selectedAuthRole === 'student' ? Boolean(email.trim() || usn.trim()) : Boolean(email.trim());

    if (!hasStudentIdentifier || !password.trim()) {
      setErrorMsg('Please enter your credentials to continue.');
      return;
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const identifier = email.trim();
    const allowsIdInstead = selectedAuthRole === 'college' || selectedAuthRole === 'staff';

    if (identifier && !allowsIdInstead && !emailPattern.test(identifier)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.trim().length < 8) {
      setErrorMsg('Password must consist of at least 8 characters.');
      return;
    }
    const specialCharPattern = /[^a-zA-Z0-9\s]/;
    if (!specialCharPattern.test(password.trim())) {
      setErrorMsg('Password must contain at least one special character (e.g. @, #, $, %, etc.).');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsn = usn.trim().toLowerCase();
    const userEmail = cleanEmail || (selectedAuthRole === 'student' && cleanUsn ? `${cleanUsn}@college.edu.in` : '');

    if (!userEmail || !emailPattern.test(userEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    // Admin login: No registration required, direct verification and redirect to Admin Panel
    if (selectedAuthRole === 'admin') {
      if (
        cleanEmail !== 'admin.univexa@gmail.com' ||
        password.trim() !== '2026@Univexa'
      ) {
        setErrorMsg('U are not Authorized By Admin');
        return;
      }

      loginAsRole('admin', 'Administrator', 'admin.univexa@gmail.com');
      navigateTo('dashboard', { role: 'admin' });
      notify('Welcome to Admin Panel!');
      return;
    }

    if (mode === 'register' && !fullName.trim()) {
      setErrorMsg('Please provide your full name.');
      return;
    }
    if (
      selectedAuthRole === 'college' &&
      !collegeName.trim() &&
      (mode === 'register' || !collegeProfile.name.trim())
    ) {
      setErrorMsg('Please enter your College / Institution Name.');
      return;
    }

    if (mode === 'login') {
      if (selectedAuthRole === 'staff') {
        const staffMatch = authorizedStaff.find(
          (st) => st.email.trim().toLowerCase() === cleanEmail && st.status === 'Active'
        );
        if (!staffMatch) {
          setErrorMsg('U are not Authorized By institute');
          return;
        }
      } else if (selectedAuthRole === 'student') {
        const studentMatch = authorizedStudents.find(
          (stu) =>
            (cleanEmail && stu.email.trim().toLowerCase() === cleanEmail) ||
            (cleanUsn && stu.rollNo.trim().toLowerCase() === cleanUsn)
        );
        if (!studentMatch || studentMatch.status !== 'Active') {
          setErrorMsg('U are not Authorized By institute');
          return;
        }
        if (
          collegeName.trim() &&
          collegeProfile.name.trim() &&
          normalizeCollegeName(collegeName) !== normalizeCollegeName(collegeProfile.name)
        ) {
          setErrorMsg('U are not Authorized By institute');
          return;
        }
      } else if (selectedAuthRole === 'college') {
        const collegeMatch = pendingColleges.find(
          (c) =>
            (c.officialEmail.trim().toLowerCase() === cleanEmail ||
              c.aisheCode.trim().toLowerCase() === cleanEmail) &&
            c.status === 'Approved'
        );
        if (!collegeMatch) {
          setErrorMsg('U are not Authorized By Admin');
          return;
        }
        if (
          collegeName.trim() &&
          normalizeCollegeName(collegeName) !== normalizeCollegeName(collegeMatch.name)
        ) {
          setErrorMsg('U are not Authorized By Admin');
          return;
        }
      }
    }

    setIsLoading(true);
    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email: userEmail,
          password: password.trim(),
        });

        if (error) {
          setErrorMsg(error.message);
          setIsLoading(false);
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: userEmail,
          password: password.trim(),
        });

        if (error) {
          setErrorMsg(error.message);
          setIsLoading(false);
          return;
        }
      }

      loginAsRole(
        selectedAuthRole,
        fullName.trim() || undefined,
        userEmail || undefined,
        collegeName.trim() || undefined,
        selectedAuthRole === 'student' ? usn.trim() || undefined : undefined
      );

      if (selectedAuthRole === 'college') {
        navigateTo('dashboard', { role: 'college' });
      } else {
        // Redirect user to the Home page ("/")
        navigateTo('home');
        if (typeof window !== 'undefined') {
          window.history.pushState({}, '', '/');
        }
      }
      notify(
        selectedAuthRole === 'college'
          ? 'Welcome to the College Portal!'
          : mode === 'register'
          ? 'Registration successful! Welcome to Univexa.'
          : 'Welcome back to Univexa!'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during authentication.';
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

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
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="Enter college or institution name"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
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
                  onClick={() =>
                    notify('Password reset instructions sent to your institutional email.')
                  }
                  className="font-medium text-blue-600 hover:underline"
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

          {errorMsg && (
            <p className="mt-3 text-center text-xs font-medium text-rose-600">
              {errorMsg}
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

