import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { analyzePasswordLocally, generateSecurePassword } from '../services/passwordService';
import { PasswordAnalysis, PasswordGeneratorOptions } from '../types';

const STRENGTH_BAR_COLORS = [
  'bg-red-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-emerald-500',
];

const STRENGTH_TEXT_COLORS = [
  'text-red-600 dark:text-red-400',
  'text-orange-600 dark:text-orange-400',
  'text-amber-600 dark:text-amber-400',
  'text-sky-600 dark:text-sky-400',
  'text-emerald-600 dark:text-emerald-400',
];

export const PasswordSecurityPage: React.FC = () => {
  const { settings, recordActivity } = useAuth();

  // Section A: Password Strength Analyzer
  const [candidate, setCandidate] = useState('');
  const [showCandidate, setShowCandidate] = useState(false);
  const [analysis, setAnalysis] = useState<PasswordAnalysis | null>(null);

  // Section B: Password Generator
  const [genOptions, setGenOptions] = useState<PasswordGeneratorOptions>({
    length: 18,
    uppercase: true,
    lowercase: true,
    numbers: true,
    special: true,
  });
  const [generatedPassword, setGeneratedPassword] = useState<string>(() =>
    generateSecurePassword({
      length: 18,
      uppercase: true,
      lowercase: true,
      numbers: true,
      special: true,
    })
  );
  const [copied, setCopied] = useState(false);
  const [clipboardTimer, setClipboardTimer] = useState<number | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (clipboardTimer === null) return;
    if (clipboardTimer <= 0) {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText('');
      }
      setClipboardTimer(null);
      setCopied(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setClipboardTimer((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [clipboardTimer]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = analyzePasswordLocally(candidate);
    setAnalysis(res);
    if (candidate.length > 0) {
      await recordActivity(
        'PASSWORD_CHECK',
        'Password Strength Audit',
        `Result: ${res.level} · ${res.entropyBits} bits entropy (${res.length} chars)`,
        0
      );
    }
  };

  const handleOptionToggle = (key: keyof Omit<PasswordGeneratorOptions, 'length'>) => {
    setGenError(null);
    const next = { ...genOptions, [key]: !genOptions[key] };
    if (!next.uppercase && !next.lowercase && !next.numbers && !next.special) {
      setGenError('At least one character type must remain selected.');
      return;
    }
    setGenOptions(next);
  };

  const handleGenerate = async (logEvent = true) => {
    setGenError(null);
    try {
      const next = generateSecurePassword(genOptions);
      setGeneratedPassword(next);
      setCopied(false);
      setClipboardTimer(null);
      if (logEvent) {
        await recordActivity(
          'PASSWORD_GEN',
          'Secure Password Generated',
          `CSPRNG ${genOptions.length} characters · local browser generation`,
          0
        );
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate password.');
    }
  };

  const handleCopyPassword = async () => {
    if (!generatedPassword) return;
    await navigator.clipboard.writeText(generatedPassword);
    setCopied(true);
    if (settings.clearClipboardSeconds > 0) {
      setClipboardTimer(settings.clearClipboardSeconds);
    }
  };

  const livePreviewAnalysis = candidate ? analyzePasswordLocally(candidate) : null;
  const activeAnalysis = analysis ?? livePreviewAnalysis;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Section A: Password Strength Analyzer */}
      <section className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-sky-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>Section A · Local Browser Analysis</span>
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Password Strength Analyzer
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Evaluate entropy, character diversity, and weak patterns locally in your browser. Entered passwords are never sent over the network.
          </p>
        </div>

        <form onSubmit={(e) => void handleAnalyze(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="analyzer-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Password to Analyze
            </label>
            <div className="relative">
              <input
                id="analyzer-input"
                type={showCandidate ? 'text' : 'password'}
                value={candidate}
                onChange={(e) => {
                  setCandidate(e.target.value);
                  setAnalysis(null);
                }}
                placeholder="Type or paste a password to inspect..."
                className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm font-mono text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowCandidate((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label={showCandidate ? 'Hide password' : 'Show password'}
              >
                {showCandidate ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={!candidate}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            Analyze Password
          </button>
        </form>

        {activeAnalysis ? (
          <div className="space-y-5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
            {/* Strength Meter */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <span className={`text-sm font-semibold ${STRENGTH_TEXT_COLORS[activeAnalysis.score]}`}>
                  {activeAnalysis.level}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeAnalysis.entropyBits} bits entropy · Est. crack: {activeAnalysis.estimatedCrackTime}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5" aria-label="Password strength meter">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className={`h-2 rounded-full transition-colors ${
                      idx <= activeAnalysis.score
                        ? STRENGTH_BAR_COLORS[activeAnalysis.score]
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Criteria Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                { ok: activeAnalysis.checks.minLength8, label: 'At least 8 characters' },
                { ok: activeAnalysis.checks.recommendedLength12, label: '12+ characters recommended' },
                { ok: activeAnalysis.checks.hasUppercase, label: 'Uppercase letters (A–Z)' },
                { ok: activeAnalysis.checks.hasLowercase, label: 'Lowercase letters (a–z)' },
                { ok: activeAnalysis.checks.hasNumber, label: 'Numbers (0–9)' },
                { ok: activeAnalysis.checks.hasSpecial, label: 'Special characters (!@#$)' },
                { ok: activeAnalysis.checks.noWeakPatterns, label: 'No weak patterns detected' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span
                    className={
                      item.ok
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Weak Patterns */}
            {activeAnalysis.detectedPatterns.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Weak Patterns Detected</span>
                </div>
                <ul className="list-disc pl-5 text-xs text-amber-800 dark:text-amber-200 space-y-0.5">
                  {activeAnalysis.detectedPatterns.map((pat) => (
                    <li key={pat}>{pat}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Suggestions */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Recommendations
              </p>
              <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1 leading-relaxed">
                {activeAnalysis.suggestions.map((sug) => (
                  <li key={sug}>{sug}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
            Enter a password above to evaluate length, character classes, common patterns, and estimated resistance against offline cracking.
          </div>
        )}
      </section>

      {/* Section B: Password Generator */}
      <section className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400 font-medium">
            <KeyRound className="w-4 h-4" />
            <span>Section B · crypto.getRandomValues()</span>
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Password Generator
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Generate unbiased, cryptographically random passwords using the browser&apos;s hardware-backed CSPRNG.
          </p>
        </div>

        {/* Generated Password Output Box */}
        <div className="rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-100/80 dark:bg-slate-950/80 p-4 space-y-3">
          <p className="font-mono text-base sm:text-lg text-slate-900 dark:text-sky-300 break-all select-all leading-relaxed">
            {generatedPassword}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {generatedPassword.length} characters ·{' '}
              {analyzePasswordLocally(generatedPassword).entropyBits} bits entropy
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPassword()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied
                  ? clipboardTimer !== null
                    ? `Copied (${clipboardTimer}s)`
                    : 'Copied'
                  : 'Copy Password'}
              </button>
              <button
                type="button"
                onClick={() => void handleGenerate(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate
              </button>
            </div>
          </div>
        </div>

        {/* Length Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="pw-length-range" className="font-medium text-slate-700 dark:text-slate-300">
              Password Length
            </label>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {genOptions.length} characters
            </span>
          </div>
          <input
            id="pw-length-range"
            type="range"
            min={8}
            max={64}
            value={genOptions.length}
            onChange={(e) =>
              setGenOptions((prev) => ({ ...prev, length: Number(e.target.value) }))
            }
            className="w-full accent-blue-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
            <span>8</span>
            <span>24</span>
            <span>40</span>
            <span>64</span>
          </div>
        </div>

        {/* Character Set Checkboxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { key: 'uppercase', label: 'Uppercase (A–Z)' },
              { key: 'lowercase', label: 'Lowercase (a–z)' },
              { key: 'numbers', label: 'Numbers (0–9)' },
              { key: 'special', label: 'Special Characters (!@#$)' },
            ] as const
          ).map((opt) => (
            <label
              key={opt.key}
              className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 cursor-pointer text-xs text-slate-800 dark:text-slate-200"
            >
              <input
                type="checkbox"
                checked={genOptions[opt.key]}
                onChange={() => handleOptionToggle(opt.key)}
                className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        {genError && <p className="text-xs text-red-500">{genError}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleGenerate(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-medium hover:opacity-95 transition-opacity"
          >
            Generate Password
          </button>
          <button
            type="button"
            onClick={() => {
              setCandidate(generatedPassword);
              setAnalysis(analyzePasswordLocally(generatedPassword));
            }}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Test in Analyzer
          </button>
        </div>
      </section>
    </div>
  );
};
