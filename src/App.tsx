import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AuthFlow } from './components/auth/AuthFlow';
import { SignIn } from './components/auth/SignIn';
import { CareerPilotView } from './components/career/CareerPilotView';
import { UnivexaLogo } from './components/common/BrandMark';
import { CommunityView } from './components/community/CommunityView';
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { CollegeDashboard } from './components/dashboards/CollegeDashboard';
import { StaffDashboard } from './components/dashboards/StaffDashboard';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { HomePage } from './components/home/HomePage';
import { AppStateProvider, useAppState } from './context/AppStateContext';

const ExplorerHeader: React.FC = () => {
  const { activeRole, logout, navigateTo } = useAppState();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 py-2.5 sm:py-3.5">
        <UnivexaLogo showTagline onClick={() => navigateTo('home')} />
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {activeRole ? (
            <>
              <button
                type="button"
                onClick={() => navigateTo('dashboard', { role: activeRole, tab: 'overview' })}
                className="rounded-lg bg-blue-600 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </button>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-slate-300 bg-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Logout
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo('login-select')}
              className="rounded-lg bg-blue-600 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useAppState();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 z-50 flex flex-col gap-2 pointer-events-none sm:left-auto sm:right-4 sm:w-full sm:max-w-xs"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          <span className="min-w-0 break-words">{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="shrink-0 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const CANONICAL_URL = 'https://univexa-2026-two.vercel.app/';

const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const SeoMetaSync: React.FC = () => {
  const { page, activeRole } = useAppState();

  useEffect(() => {
    let title = 'Univexa — Connect. Collaborate. Create.';
    let description =
      'A unified intercollege platform connecting students, faculty, and colleges with study resources, hackathons, project teams, placements, and CareerPilot AI.';
    let robots = 'index, follow';

    if (page === 'explorer-community') {
      title = 'Intercollege Community — Univexa';
      description =
        'Explore cross-campus discussions, student groups, projects, and academic updates on the Univexa Intercollege Community.';
    } else if (page === 'explorer-career') {
      title = 'CareerPilot AI Studio — Univexa';
      description =
        'Preview role-based skill-gap analysis, learning roadmaps, and ATS resume guidance powered by Univexa CareerPilot AI.';
    } else if (page === 'login' || page === 'login-select' || page === 'register') {
      title = 'Sign In — Univexa';
      robots = 'noindex, nofollow';
    } else if (page === 'dashboard') {
      const roleLabel =
        activeRole === 'admin'
          ? 'Admin'
          : activeRole === 'college'
          ? 'College'
          : activeRole === 'staff'
          ? 'Staff'
          : 'Student';
      title = `${roleLabel} Portal — Univexa`;
      robots = 'noindex, nofollow';
    }

    document.title = title;
    setMetaTag('name', 'description', description);
    setMetaTag('name', 'robots', robots);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:description', description);
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('name', 'twitter:description', description);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', CANONICAL_URL);
  }, [page, activeRole]);

  return null;
};

const UnivexaRouter: React.FC = () => {
  const { page, activeRole, authInitializing } = useAppState();

  if (authInitializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <UnivexaLogo showTagline />
        <div className="mt-6 flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span>Loading your workspace...</span>
        </div>
        <ToastStack />
      </div>
    );
  }

  return (
    <>
      <SeoMetaSync />
      {page === 'home' && <HomePage />}
      {(page === 'login-select' || page === 'register') && <AuthFlow mode="select" />}
      {page === 'login' && <SignIn />}
      {page === 'explorer-community' && (
        <div className="min-h-screen bg-slate-50">
          <ExplorerHeader />
          <CommunityView explorerMode />
        </div>
      )}
      {page === 'explorer-career' && (
        <div className="min-h-screen bg-slate-50">
          <ExplorerHeader />
          <CareerPilotView explorerMode />
        </div>
      )}
      {page === 'dashboard' && (
        <>
          {activeRole === 'student' && <StudentDashboard />}
          {activeRole === 'college' && <CollegeDashboard />}
          {activeRole === 'staff' && <StaffDashboard />}
          {activeRole === 'admin' && <AdminDashboard />}
          {!activeRole && <SignIn />}
        </>
      )}
      <ToastStack />
    </>
  );
};

export default function App() {
  return (
    <AppStateProvider>
      <UnivexaRouter />
    </AppStateProvider>
  );
}
