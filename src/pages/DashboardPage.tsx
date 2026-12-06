import React from 'react';
import {
  Lock,
  Unlock,
  HardDrive,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  FileKey2,
  Database,
  Activity,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatBytes, formatDateTime } from '../utils/formatters';
import { NavRoute } from '../types';

const SECURITY_TIPS = [
  {
    title: 'Use High-Entropy Passphrases for File Encryption',
    body: 'Encryption keys are derived directly from your password using PBKDF2-SHA256. Use 14+ random characters or unrelated words so offline guessing remains infeasible.',
  },
  {
    title: 'Back Up Downloaded .csf Containers Externally',
    body: 'Browser IndexedDB storage is scoped to this device and browser profile. Always download your .csf files when archiving critical documents long term.',
  },
  {
    title: 'Never Reuse Encryption Passwords Across Accounts',
    body: 'Use the built-in Password Generator to create unique credentials per file or service so a single compromise cannot expose other encrypted assets.',
  },
];

export const DashboardPage: React.FC = () => {
  const {
    user,
    isDemoMode,
    settings,
    vaultFiles,
    storageEstimate,
    activities,
    setActiveRoute,
  } = useAuth();

  const totalVaultBytes = vaultFiles.reduce((acc, f) => acc + f.encryptedSize, 0);
  const passwordEvents = activities.filter(
    (a) => a.action === 'PASSWORD_CHECK' || a.action === 'PASSWORD_GEN'
  ).length;
  const encryptionEvents = activities.filter((a) => a.action === 'ENCRYPT').length;

  const quickModules: {
    route: NavRoute;
    title: string;
    description: string;
    cta: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      route: 'encrypt',
      title: 'File Encryption',
      description: 'Encrypt documents locally using AES-256-GCM with unique salt and IV.',
      cta: 'Encrypt File',
      icon: Lock,
    },
    {
      route: 'decrypt',
      title: 'File Decryption',
      description: 'Verify container integrity and recover original files with your password.',
      cta: 'Decrypt File',
      icon: Unlock,
    },
    {
      route: 'storage',
      title: 'Secure Storage',
      description: 'Inspect, search, download, or delete encrypted files stored in IndexedDB.',
      cta: 'Open Vault',
      icon: HardDrive,
    },
    {
      route: 'passwords',
      title: 'Password Security',
      description: 'Audit password entropy locally and generate unbiased random passwords.',
      cta: 'Open Tools',
      icon: KeyRound,
    },
  ];

  const quotaPct =
    storageEstimate.quotaBytes && storageEstimate.quotaBytes > 0
      ? Math.min((totalVaultBytes / storageEstimate.quotaBytes) * 100, 100)
      : null;

  return (
    <div className="space-y-8">
      {/* Welcome & User Profile Summary */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={user?.photoURL || '/src/assets/images/avatar_security_lead_1795937886171.jpg'}
            alt={settings.displayName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-slate-300 dark:border-slate-700 shrink-0"
          />
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isDemoMode ? 'Demonstration Workspace' : 'Authenticated Session'} ·{' '}
              {settings.defaultIterations.toLocaleString()} PBKDF2 rounds
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              Welcome back, {settings.displayName}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              All encryption, decryption, and password analysis runs locally inside your browser.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveRoute('encrypt')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Lock className="w-4 h-4" />
            Encrypt a File
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('passwords')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
          >
            Password Suite
          </button>
        </div>
      </section>

      {/* Core Metrics Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Encrypted Files</span>
            <FileKey2 className="w-4 h-4 text-blue-500" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {vaultFiles.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored in this browser&apos;s IndexedDB
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Local Storage Usage</span>
            <Database className="w-4 h-4 text-violet-500" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatBytes(totalVaultBytes)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {quotaPct !== null && storageEstimate.quotaBytes
              ? `${quotaPct.toFixed(3)}% of ${formatBytes(storageEstimate.quotaBytes)} browser quota`
              : 'Measured directly from stored encrypted bytes'}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Password Security Overview</span>
            <KeyRound className="w-4 h-4 text-sky-500" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {passwordEvents}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Local audits &amp; CSPRNG generations logged
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cryptographic Standard</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            AES-256-GCM
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {encryptionEvents} encryption operations recorded
          </p>
        </div>
      </section>

      {/* Quick Access Modules */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Security Modules
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select a module to begin
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.route}
                type="button"
                onClick={() => setActiveRoute(mod.route)}
                className="glass-panel rounded-2xl p-5 text-left hover:border-blue-500/45 transition-colors flex flex-col justify-between gap-5 group"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600/15 to-violet-600/20 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-sky-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {mod.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                  {mod.cta}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activity & Security Tips */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent File &amp; Security Activity
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activities.length} entries
            </span>
          </div>

          {activities.length === 0 ? (
            <div className="py-10 text-center space-y-3 border-t border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No file encryption or password audit activity recorded yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveRoute('encrypt')}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Encrypt Your First File
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {activities.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.action.replace('_', ' ')} · {item.detail}
                    </p>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0 sm:text-right">
                    {item.sizeBytes > 0 && <span className="mr-2">{formatBytes(item.sizeBytes)}</span>}
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Security Best Practices
          </h3>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {SECURITY_TIPS.map((tip) => (
              <div key={tip.title} className="py-3.5 first:pt-1 last:pb-0 space-y-1">
                <h4 className="text-sm font-medium text-slate-900 dark:text-white">
                  {tip.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {tip.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
