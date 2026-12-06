import React, { useState } from 'react';
import {
  LayoutDashboard,
  Lock,
  Unlock,
  HardDrive,
  KeyRound,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { CyberShieldLogo } from './CyberShieldLogo';
import { useAuth } from '../contexts/AuthContext';
import { NavRoute } from '../types';

interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'encrypt', label: 'Encrypt File', icon: Lock },
  { id: 'decrypt', label: 'Decrypt File', icon: Unlock },
  { id: 'storage', label: 'Secure Storage', icon: HardDrive },
  { id: 'passwords', label: 'Password Security', icon: KeyRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<NavRoute, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Security Overview',
    subtitle: 'Local cryptographic operations, vault metrics, and password protection',
  },
  encrypt: {
    title: 'File Encryption',
    subtitle: 'AES-256-GCM local browser encryption with PBKDF2-SHA256 key derivation',
  },
  decrypt: {
    title: 'File Decryption',
    subtitle: 'Verify AES-GCM authentication tag and recover original files',
  },
  storage: {
    title: 'Secure Storage',
    subtitle: 'Browser-local IndexedDB encrypted vault scoped to this device',
  },
  passwords: {
    title: 'Password Security',
    subtitle: 'Local password strength auditing and cryptographic password generation',
  },
  settings: {
    title: 'Settings & Profile',
    subtitle: 'Account details, theme preference, and cryptographic defaults',
  },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    isDemoMode,
    activeRoute,
    setActiveRoute,
    settings,
    toggleTheme,
    logout,
    resendVerificationEmail,
    refreshAuthUser,
  } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  const currentMeta = ROUTE_TITLES[activeRoute];
  const needsEmailVerification = Boolean(user && !user.emailVerified);

  const handleNavSelect = (route: NavRoute) => {
    setActiveRoute(route);
    setMobileOpen(false);
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      setVerifyFeedback('Verification email sent. Check your inbox, then click Refresh Status.');
    } catch {
      setVerifyFeedback('Verification email was recently sent. Please check your inbox.');
    }
  };

  const handleRefreshStatus = async () => {
    await refreshAuthUser();
    setVerifyFeedback(null);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
        <CyberShieldLogo size={32} />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600/90 to-violet-600/90 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center gap-3 px-2 py-1.5">
          <img
            src={user?.photoURL || '/src/assets/images/avatar_security_lead_1795937886171.jpg'}
            alt={settings.displayName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
              {settings.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isDemoMode ? 'Demonstration Mode' : settings.email || 'Signed In'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void toggleTheme()}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
            aria-label="Toggle color theme"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                Dark
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isDemoMode ? 'Exit Demo' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen cybershield-grid-bg text-slate-900 dark:text-slate-100 flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#070B19]/90 backdrop-blur-xl sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-[#070B19] border-r border-slate-200 dark:border-slate-800 h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#070B19]/80 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white truncate">
                  {currentMeta.title}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {currentMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{isDemoMode ? 'Local Sandbox' : 'Authenticated Account'}</span>
                <span aria-hidden="true">·</span>
                <span>AES-256-GCM</span>
              </div>

              {isDemoMode ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                >
                  Sign In Account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveRoute('settings')}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
                >
                  Account
                </button>
              )}
            </div>
          </div>
        </header>

        {needsEmailVerification && (
          <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <MailCheck className="w-4 h-4 shrink-0 text-amber-500" />
                <span>
                  Verify your email address ({user?.email}) to enable cloud profile and activity sync. Local file encryption and IndexedDB storage work normally.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  className="px-2.5 py-1 rounded-md border border-amber-500/40 hover:bg-amber-500/15 font-medium whitespace-nowrap"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => void handleRefreshStatus()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 font-medium whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh Status
                </button>
              </div>
            </div>
            {verifyFeedback && (
              <p className="max-w-6xl mx-auto mt-1 text-xs text-amber-700 dark:text-amber-300">
                {verifyFeedback}
              </p>
            )}
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          {children}
        </main>
      </div>
    </div>
  );
};
