import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  HardDrive,
} from 'lucide-react';
import { CyberShieldLogo } from '../components/CyberShieldLogo';
import { useAuth } from '../contexts/AuthContext';
import { firebaseProjectInfo } from '../firebase';
import { isValidEmail } from '../utils/formatters';

type AuthTab = 'login' | 'register' | 'forgot';

function mapFirebaseAuthError(err: unknown): { message: string; isProviderDisabled?: boolean } {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        message:
          'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Use Google Sign-In below, enter Demonstration Mode, or enable Email/Password under Authentication → Sign-in method.',
        isProviderDisabled: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Invalid email address or password.' };
    case 'auth/email-already-in-use':
      return { message: 'An account with this email address already exists.' };
    case 'auth/weak-password':
      return { message: 'Password should be at least 6 characters long.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Please wait a moment and try again.' };
    case 'auth/popup-closed-by-user':
      return { message: 'Google sign-in popup was closed before completing.' };
    default:
      return {
        message: err instanceof Error ? err.message : 'Authentication failed. Please try again.',
      };
  }
}

export const AuthPage: React.FC = () => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, requestPasswordReset, enterDemoMode } =
    useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetMessages = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setProviderNotice(false);
  };

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    resetMessages();
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (tab === 'forgot') {
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setSuccessMsg(
          'Password reset instructions have been sent if an account exists for that email address.'
        );
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setErrorMsg(mapped.message);
        setProviderNotice(Boolean(mapped.isProviderDisabled));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    if (tab === 'register') {
      if (name.trim().length < 2) {
        setErrorMsg('Please enter your name (at least 2 characters).');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(name, email, password);
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
      setProviderNotice(Boolean(mapped.isProviderDisabled));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen cybershield-grid-bg text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left showcase panel */}
        <section className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800/80 bg-[#070B19] text-white flex flex-col justify-between min-h-[380px] lg:min-h-[640px]">
          <img
            src="/src/assets/images/cybershield_vault_hero_1795937886727.jpg"
            alt="Precision titanium security vault mechanism"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#050814]/70 to-[#050814]/45"
            aria-hidden="true"
          />

          <div className="relative z-10 p-7 sm:p-9 flex items-center justify-between">
            <CyberShieldLogo size={36} />
            <span className="text-xs text-sky-300/90 font-mono">Web Crypto · AES-256-GCM</span>
          </div>

          <div className="relative z-10 p-7 sm:p-9 space-y-6">
            <div className="space-y-3 max-w-lg">
              <p className="text-xs font-medium tracking-wide text-sky-300">
                Integrated File Storage &amp; Password Security
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-balance">
                Client-side encryption engineered for zero plaintext exposure.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Encrypt files locally in your browser with AES-256-GCM and PBKDF2-SHA256, manage your IndexedDB vault, and audit passwords without transmitting sensitive data.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Authenticated</span>
                </div>
                <p className="text-xs text-slate-300">Unique salt, 96-bit IV, and GCM tag</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium text-violet-300">
                  <HardDrive className="w-4 h-4" />
                  <span>Browser Vault</span>
                </div>
                <p className="text-xs text-slate-300">Device-local IndexedDB persistence</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                  <KeyRound className="w-4 h-4" />
                  <span>Password Suite</span>
                </div>
                <p className="text-xs text-slate-300">CSPRNG generation &amp; entropy check</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right authentication card */}
        <section className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-9 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {tab === 'login' && 'Sign in to CyberShield'}
                  {tab === 'register' && 'Create your account'}
                  {tab === 'forgot' && 'Reset your password'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {tab === 'login' && 'Access your encrypted workspace and security preferences.'}
                  {tab === 'register' && 'Register with email verification or continue with Google.'}
                  {tab === 'forgot' && 'Enter your email address to receive a reset link.'}
                </p>
              </div>
            </div>

            {/* Mode switcher */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'login'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'register'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => switchTab('forgot')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'forgot'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Forgot Password
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300 space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
                {providerNotice && (
                  <p className="pl-6 text-slate-600 dark:text-slate-300">
                    Firebase Project ID: <code className="font-mono">{firebaseProjectInfo.projectId}</code>
                  </p>
                )}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                <p className="leading-relaxed">{successMsg}</p>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
              {tab === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analyst@company.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                  />
                </div>
              </div>

              {tab !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    {tab === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchTab('forgot')}
                        className="text-xs text-blue-600 dark:text-sky-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {tab === 'register' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 disabled:opacity-60 transition-opacity flex items-center justify-center gap-2"
              >
                <span>
                  {submitting
                    ? 'Processing...'
                    : tab === 'login'
                      ? 'Sign In'
                      : tab === 'register'
                        ? 'Create Account'
                        : 'Send Reset Email'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="shrink mx-3 text-xs text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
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
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>

          {/* Clearly separated Demonstration Mode */}
          <div className="mt-7 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Demonstration Mode (Local Browser Sandbox)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separate from real Firebase accounts. Stores encrypted files only in this browser.
                </p>
              </div>
              <button
                type="button"
                onClick={enterDemoMode}
                className="px-3.5 py-2 rounded-lg border border-blue-500/35 bg-blue-500/10 hover:bg-blue-500/20 text-xs font-medium text-blue-700 dark:text-sky-300 transition-colors whitespace-nowrap shrink-0"
              >
                Launch Demo
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
