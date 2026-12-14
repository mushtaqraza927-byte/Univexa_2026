import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  RotateCcw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UserRole } from '../../types/univexa';
import { UnivexaLogo } from '../common/BrandMark';

export interface NavItem {
  id: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  onSelect: () => void;
}

interface DashboardShellProps {
  roleLabel: string;
  userName: string;
  userSubtitle: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchResults?: SearchResultItem[];
  navItems: NavItem[];
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  roleLabel,
  userName,
  userSubtitle,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  searchResults,
  navItems,
  children,
}) => {
  const {
    activeRole,
    activeDashboardTab,
    setActiveDashboardTab,
    canGoBack,
    goBack,
    loginAsRole,
    logout,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    clearWorkspaceData,
    navigateTo,
    platformSettings,
  } = useAppState();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const notifBoxRef = useRef<HTMLDivElement | null>(null);
  const profileBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifBoxRef.current && !notifBoxRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileBoxRef.current && !profileBoxRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const initials =
    userName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || roleLabel.slice(0, 2).toUpperCase();

  const renderSidebarLinks = (closeOnClick = false) => (
    <div className="flex flex-1 flex-col justify-between px-3 py-4">
      <nav className="space-y-1" aria-label={`${roleLabel} navigation`}>
        {navItems.map(({ id, label, Icon }) => {
          const active = activeDashboardTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveDashboardTab(id);
                if (closeOnClick) setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-6 border-t border-slate-200 pt-4 space-y-1">
        <button
          type="button"
          onClick={() => {
            setActiveDashboardTab('settings');
            if (closeOnClick) setMobileMenuOpen(false);
          }}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
            activeDashboardTab === 'settings'
              ? 'bg-blue-50 text-blue-700 font-semibold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <UnivexaLogo size="sm" onClick={() => navigateTo('home')} />
        </div>
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-full flex-col bg-white border-r border-slate-200">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <UnivexaLogo size="sm" onClick={() => navigateTo('home')} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Optional Admin-configured System Banner */}
        {platformSettings.maintenanceBanner.trim() && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
            {platformSettings.maintenanceBanner}
          </div>
        )}

        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={goBack}
              disabled={!canGoBack}
              aria-label="Go back to previous tab"
              title={canGoBack ? 'Go back to previous tab' : 'No previous tab'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors shrink-0 ${
                canGoBack
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                  : 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
              }`}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div ref={searchBoxRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchValue}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {searchValue.trim() && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {searchFocused && searchValue.trim().length > 0 && searchResults && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-lg z-30 max-h-72 overflow-y-auto">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-slate-500">
                      No results found for &ldquo;{searchValue.trim()}&rdquo;.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.slice(0, 8).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            item.onSelect();
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">{item.subtitle}</p>
                          </div>
                          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {item.category}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications */}
            <div ref={notifBoxRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-display text-xs font-bold text-slate-950">
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                    </span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-medium text-blue-600 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearNotifications}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors ${
                            n.read ? 'hover:bg-slate-50' : 'bg-blue-50/50 hover:bg-blue-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {!n.read && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                              )}
                              <p
                                className={`truncate text-xs font-semibold ${
                                  n.read ? 'text-slate-600' : 'text-slate-950'
                                }`}
                              >
                                {n.title}
                              </p>
                            </div>
                            <span className="text-[11px] text-slate-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">{n.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account & Role Switcher Menu */}
            <div ref={profileBoxRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 font-display text-[11px] font-bold text-white">
                  {initials}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-slate-950 whitespace-nowrap">{userName}</p>
                  <p className="text-[11px] text-slate-500 whitespace-nowrap">{userSubtitle}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg z-30">
                  <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                    Switch Role Workspace
                  </p>
                  {(
                    [
                      { id: 'student', label: 'Student Dashboard' },
                      { id: 'college', label: 'College Dashboard' },
                      { id: 'staff', label: 'Staff Dashboard' },
                      ...(activeRole === 'admin'
                        ? [{ id: 'admin' as UserRole, label: 'Admin Dashboard' }]
                        : []),
                    ] as { id: UserRole; label: string }[]
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        loginAsRole(r.id);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium ${
                        activeRole === r.id
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{r.label}</span>
                      {activeRole === r.id && <span>Active</span>}
                    </button>
                  ))}

                  <div className="my-1.5 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      clearWorkspaceData();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear Saved Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout to Home
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
