import React, { useEffect, useState } from 'react';
import {
  User as UserIcon,
  Shield,
  Sun,
  Moon,
  LogOut,
  CheckCircle2,
  Trash2,
  Save,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ThemeMode } from '../types';

export const SettingsPage: React.FC = () => {
  const {
    user,
    isDemoMode,
    settings,
    updateSettings,
    vaultFiles,
    clearAllVaultFiles,
    logout,
  } = useAuth();

  const [displayName, setDisplayName] = useState(settings.displayName);
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [defaultIterations, setDefaultIterations] = useState(settings.defaultIterations);
  const [autoSaveEncrypted, setAutoSaveEncrypted] = useState(settings.autoSaveEncrypted);
  const [clearClipboardSeconds, setClearClipboardSeconds] = useState(settings.clearClipboardSeconds);

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmClearVault, setConfirmClearVault] = useState(false);

  useEffect(() => {
    setDisplayName(settings.displayName);
    setTheme(settings.theme);
    setDefaultIterations(settings.defaultIterations);
    setAutoSaveEncrypted(settings.autoSaveEncrypted);
    setClearClipboardSeconds(settings.clearClipboardSeconds);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await updateSettings({
        displayName: displayName.trim() || settings.displayName,
        theme,
        defaultIterations,
        autoSaveEncrypted,
        clearClipboardSeconds,
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* User Profile Header */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src={user?.photoURL || '/src/assets/images/avatar_security_lead_1795937886171.jpg'}
            alt={settings.displayName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-slate-300 dark:border-slate-700 shrink-0"
          />
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              {settings.displayName}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isDemoMode ? 'Demonstration Mode (Local Browser Sandbox)' : settings.email}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isDemoMode
                ? 'Settings persist locally in this browser'
                : user?.emailVerified
                  ? 'Verified Firebase Account · Cloud profile sync active'
                  : 'Pending Email Verification · Local settings active'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="px-4 py-2.5 rounded-xl border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" />
          {isDemoMode ? 'Exit Demonstration Mode' : 'Sign Out'}
        </button>
      </section>

      {/* Account, Theme & Security Preferences Form */}
      <form onSubmit={(e) => void handleSave(e)} className="glass-panel rounded-2xl p-6 sm:p-7 space-y-7">
        {/* Account Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-blue-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Account Settings
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Display Name
              </label>
              <input
                id="settings-display-name"
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Account Email
              </label>
              <input
                id="settings-email"
                type="email"
                disabled
                value={isDemoMode ? 'demo@local-browser.sandbox' : settings.email}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Theme Settings */}
        <div className="space-y-3 pt-5 border-t border-slate-200/80 dark:border-slate-800/80">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Theme Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-4 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                theme === 'dark'
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/50'
              }`}
            >
              <Moon className="w-5 h-5 text-blue-500 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Cyber Navy Dark
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Deep obsidian navy canvas with high-contrast text
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-4 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                theme === 'light'
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/50'
              }`}
            >
              <Sun className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Crisp Daylight
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Clean high-legibility light surface for bright rooms
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Security Preferences */}
        <div className="space-y-4 pt-5 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-violet-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Security Preferences
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-iterations"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                PBKDF2-SHA256 Key Derivation Rounds
              </label>
              <select
                id="settings-iterations"
                value={defaultIterations}
                onChange={(e) => setDefaultIterations(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              >
                <option value={100000}>100,000 rounds (Fastest)</option>
                <option value={310000}>310,000 rounds (Balanced)</option>
                <option value={600000}>600,000 rounds (OWASP Recommended)</option>
                <option value={1000000}>1,000,000 rounds (Maximum Hardening)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-clipboard"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Generated Password Clipboard Auto-Clear
              </label>
              <select
                id="settings-clipboard"
                value={clearClipboardSeconds}
                onChange={(e) => setClearClipboardSeconds(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              >
                <option value={0}>Disabled (Keep in clipboard)</option>
                <option value={15}>Clear after 15 seconds</option>
                <option value={30}>Clear after 30 seconds</option>
                <option value={60}>Clear after 60 seconds</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-3 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={autoSaveEncrypted}
              onChange={(e) => setAutoSaveEncrypted(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Default to saving newly encrypted <code className="font-mono">.csf</code> files into local IndexedDB Secure Storage
            </span>
          </label>
        </div>

        {savedBanner && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Preferences saved successfully.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 disabled:opacity-60 transition-opacity inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Local Vault Data Management */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Local Browser Vault Data
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Remove all {vaultFiles.length} encrypted files stored locally in this browser&apos;s IndexedDB for the active workspace.
          </p>
        </div>

        {confirmClearVault ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void clearAllVaultFiles();
                setConfirmClearVault(false);
              }}
              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
            >
              Confirm Clear Vault
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearVault(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={vaultFiles.length === 0}
            onClick={() => setConfirmClearVault(true)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-red-500 hover:border-red-500/40 disabled:opacity-40 transition-colors inline-flex items-center gap-2 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Local Vault
          </button>
        )}
      </section>
    </div>
  );
};
