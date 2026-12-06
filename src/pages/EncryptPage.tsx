import React, { useRef, useState } from 'react';
import {
  Upload,
  Lock,
  Eye,
  EyeOff,
  Download,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  File as FileIcon,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { encryptFileAESGCM } from '../services/cryptoService';
import { analyzePasswordLocally, generateSecurePassword } from '../services/passwordService';
import { EncryptionResult } from '../types';
import { formatBytes, triggerBrowserDownload } from '../utils/formatters';

export const EncryptPage: React.FC = () => {
  const { settings, saveFileRecord, recordActivity, setActiveRoute } = useAuth();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saveToVault, setSaveToVault] = useState(settings.autoSaveEncrypted);

  const [isEncrypting, setIsEncrypting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EncryptionResult | null>(null);
  const [savedToVaultSuccess, setSavedToVaultSuccess] = useState(false);

  const passwordCheck = password ? analyzePasswordLocally(password) : null;

  const handleFilePicked = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setResult(null);
    setErrorMsg(null);
    setProgress(0);
    setStageText('');
    setSavedToVaultSuccess(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      handleFilePicked(dropped);
    }
  };

  const handleUseGeneratedPassword = () => {
    const generated = generateSecurePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      special: true,
    });
    setPassword(generated);
    setShowPassword(true);
  };

  const handleEncrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);
    setSavedToVaultSuccess(false);

    if (!selectedFile) {
      setErrorMsg('Please select or drop a file to encrypt.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Enter an encryption password of at least 6 characters.');
      return;
    }

    setIsEncrypting(true);
    setProgress(5);
    setStageText('Initializing Web Crypto AES-256-GCM engine...');

    try {
      const encrypted = await encryptFileAESGCM(
        selectedFile,
        password,
        settings.defaultIterations,
        (pct, stage) => {
          setProgress(pct);
          setStageText(stage);
        }
      );

      setResult(encrypted);

      if (saveToVault) {
        await saveFileRecord({
          id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          displayName: encrypted.originalName,
          encryptedFileName: encrypted.encryptedFileName,
          originalSize: encrypted.originalSize,
          encryptedSize: encrypted.encryptedSize,
          originalType: encrypted.originalType,
          encryptedAt: encrypted.encryptedAt,
          iterations: encrypted.iterations,
          cipherBuffer: encrypted.encryptedBuffer.slice(0),
        });
        setSavedToVaultSuccess(true);
        await recordActivity(
          'STORE',
          encrypted.encryptedFileName,
          `Saved to local IndexedDB vault · AES-256-GCM`,
          encrypted.encryptedSize
        );
      }

      await recordActivity(
        'ENCRYPT',
        encrypted.originalName,
        `Encrypted locally · PBKDF2 ${encrypted.iterations.toLocaleString()} rounds`,
        encrypted.encryptedSize
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleDownloadEncrypted = () => {
    if (!result) return;
    const blob = new Blob([result.encryptedBuffer], { type: 'application/octet-stream' });
    triggerBrowserDownload(blob, result.encryptedFileName);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <form onSubmit={(e) => void handleEncrypt(e)} className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Encrypt File Locally (AES-256-GCM)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Files are encrypted strictly inside your browser using a unique 128-bit random salt, 96-bit IV, and PBKDF2-SHA256 key derivation. Neither your file nor your password ever leaves this device.
          </p>
        </div>

        {/* Drag and Drop Area */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50/60 dark:bg-slate-900/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
          />
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-sky-400 mb-3">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Drag and drop any file here, or click to browse
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports documents, archives, images, keys, and binaries of any format
          </p>
        </div>

        {/* Selected File Metadata */}
        {selectedFile && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <FileIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(selectedFile.size)} · {selectedFile.type || 'application/octet-stream'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-medium text-blue-600 dark:text-sky-400 hover:underline shrink-0"
            >
              Change File
            </button>
          </div>
        )}

        {/* Encryption Password */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="encrypt-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Encryption Password
            </label>
            <button
              type="button"
              onClick={handleUseGeneratedPassword}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-sky-400 hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate Strong Password
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="encrypt-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter a strong encryption password (not stored anywhere)"
              className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm font-mono text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label={showPassword ? 'Hide encryption password' : 'Show encryption password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {passwordCheck && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>
                Strength: <strong className="text-slate-800 dark:text-slate-200">{passwordCheck.level}</strong>
              </span>
              <span className="tabular-nums">
                {passwordCheck.entropyBits} bits entropy · Est. crack time: {passwordCheck.estimatedCrackTime}
              </span>
            </div>
          )}
        </div>

        {/* Save to IndexedDB option */}
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saveToVault}
            onChange={(e) => setSaveToVault(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Automatically store the encrypted <code className="font-mono">.csf</code> copy inside this browser&apos;s IndexedDB Secure Storage vault.
          </span>
        </label>

        {/* Progress Indicator */}
        {(isEncrypting || progress > 0) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>{stageText}</span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-blue-500" />
            <span className="tabular-nums">
              PBKDF2-SHA256 ({settings.defaultIterations.toLocaleString()} iterations) · AES-256-GCM
            </span>
          </div>

          <button
            type="submit"
            disabled={isEncrypting || !selectedFile}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 disabled:opacity-50 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Lock className="w-4 h-4" />
            {isEncrypting ? 'Encrypting...' : 'Encrypt File'}
          </button>
        </div>
      </form>

      {/* Encryption Success Result */}
      {result && (
        <section
          role="status"
          className="glass-panel rounded-2xl p-6 border-emerald-500/35 bg-emerald-500/5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                File Encrypted Successfully
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Output: <span className="font-mono">{result.encryptedFileName}</span> ·{' '}
                {formatBytes(result.encryptedSize)} (original {formatBytes(result.originalSize)})
                {savedToVaultSuccess ? ' · Saved to Secure Storage' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadEncrypted}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download Encrypted File
            </button>
            {savedToVaultSuccess && (
              <button
                type="button"
                onClick={() => setActiveRoute('storage')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                View in Secure Storage
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
