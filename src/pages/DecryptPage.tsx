import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Unlock,
  Eye,
  EyeOff,
  Download,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { decryptFileAESGCM, inspectEncryptedHeader } from '../services/cryptoService';
import { DecryptionResult, EncryptedHeaderInfo } from '../types';
import { formatBytes, formatDateTime, triggerBrowserDownload } from '../utils/formatters';

export const DecryptPage: React.FC = () => {
  const {
    vaultFiles,
    pendingDecryptFile,
    setPendingDecryptFile,
    recordActivity,
  } = useAuth();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('');
  const [encryptedBuffer, setEncryptedBuffer] = useState<ArrayBuffer | null>(null);
  const [headerInfo, setHeaderInfo] = useState<EncryptedHeaderInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isDecrypting, setIsDecrypting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DecryptionResult | null>(null);

  // Load file if user clicked Decrypt from Secure Storage
  useEffect(() => {
    if (pendingDecryptFile) {
      const copy = pendingDecryptFile.cipherBuffer.slice(0);
      setSourceName(pendingDecryptFile.encryptedFileName);
      setEncryptedBuffer(copy);
      setHeaderInfo(inspectEncryptedHeader(copy));
      setResult(null);
      setErrorMsg(null);
      setProgress(0);
      setStageText('');
      setPendingDecryptFile(null);
    }
  }, [pendingDecryptFile, setPendingDecryptFile]);

  const loadEncryptedFile = async (file: File | null) => {
    if (!file) return;
    setResult(null);
    setErrorMsg(null);
    setProgress(0);
    setStageText('');

    const buffer = await file.arrayBuffer();
    const info = inspectEncryptedHeader(buffer);
    setSourceName(file.name);
    setEncryptedBuffer(buffer);
    setHeaderInfo(info);

    if (!info.valid) {
      setErrorMsg(
        'This file does not match the CyberShield (.csf) authenticated container format or its header is corrupted.'
      );
    }
  };

  const loadFromVaultId = (id: string) => {
    const found = vaultFiles.find((f) => f.id === id);
    if (!found) return;
    const copy = found.cipherBuffer.slice(0);
    setSourceName(found.encryptedFileName);
    setEncryptedBuffer(copy);
    setHeaderInfo(inspectEncryptedHeader(copy));
    setResult(null);
    setErrorMsg(null);
    setProgress(0);
    setStageText('');
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void loadEncryptedFile(dropped);
    }
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    if (!encryptedBuffer) {
      setErrorMsg('Please upload or select an encrypted .csf file first.');
      return;
    }
    if (!headerInfo?.valid) {
      setErrorMsg('Cannot decrypt: the selected file header is invalid or corrupted.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter the original encryption password.');
      return;
    }

    setIsDecrypting(true);
    setProgress(5);
    setStageText('Preparing authenticated decryption...');

    try {
      const decrypted = await decryptFileAESGCM(encryptedBuffer, password, (pct, stage) => {
        setProgress(pct);
        setStageText(stage);
      });
      setResult(decrypted);
      await recordActivity(
        'DECRYPT',
        decrypted.originalName,
        'AES-GCM tag verified · Original file recovered',
        decrypted.originalSize
      );
    } catch (err) {
      setProgress(0);
      setStageText('');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Decryption failed: incorrect password or modified ciphertext.'
      );
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleDownloadRecovered = () => {
    if (!result) return;
    const blob = new Blob([result.plainBuffer], { type: result.originalType });
    triggerBrowserDownload(blob, result.originalName);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <form onSubmit={(e) => void handleDecrypt(e)} className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Decrypt &amp; Authenticate File
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Upload a CyberShield <code className="font-mono">.csf</code> container or select one from your local vault. AES-GCM verifies file integrity before releasing recovered plaintext.
          </p>
        </div>

        {/* Optional quick-select from local IndexedDB Vault */}
        {vaultFiles.length > 0 && (
          <div className="space-y-1.5">
            <label
              htmlFor="vault-quick-pick"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Or Load Directly from Local Secure Storage
            </label>
            <select
              id="vault-quick-pick"
              value=""
              onChange={(e) => {
                if (e.target.value) loadFromVaultId(e.target.value);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="">Select an encrypted file from this browser&apos;s vault...</option>
              {vaultFiles.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.encryptedFileName} ({formatBytes(file.encryptedSize)})
                </option>
              ))}
            </select>
          </div>
        )}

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
              ? 'border-violet-500 bg-violet-500/10'
              : 'border-slate-300 dark:border-slate-700 hover:border-violet-500/60 bg-slate-50/60 dark:bg-slate-900/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csf,application/octet-stream"
            className="hidden"
            onChange={(e) => void loadEncryptedFile(e.target.files?.[0] ?? null)}
          />
          <div className="mx-auto w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-600 dark:text-violet-400 mb-3">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Drag and drop an encrypted .csf file here, or click to browse
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tampered ciphertext or incorrect passwords are automatically rejected
          </p>
        </div>

        {/* Loaded Container Status */}
        {encryptedBuffer && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                {sourceName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatBytes(encryptedBuffer.byteLength)} ·{' '}
                {headerInfo?.valid
                  ? `Valid CSFD v${headerInfo.version} · PBKDF2 ${headerInfo.iterations.toLocaleString()} rounds`
                  : 'Invalid container signature'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-medium text-blue-600 dark:text-sky-400 hover:underline shrink-0"
            >
              Choose Another File
            </button>
          </div>
        )}

        {/* Password Input */}
        <div className="space-y-2">
          <label
            htmlFor="decrypt-password"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Original Encryption Password
          </label>
          <div className="relative">
            <Unlock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="decrypt-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter the password used when encrypting this file"
              className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-sm font-mono text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label={showPassword ? 'Hide decryption password' : 'Show decryption password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Progress Indicator */}
        {(isDecrypting || progress > 0) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>{stageText}</span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all duration-200"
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
            <ShieldCheck className="w-4 h-4 text-violet-500" />
            <span>AES-GCM 128-bit authentication tag checked before output</span>
          </div>

          <button
            type="submit"
            disabled={isDecrypting || !encryptedBuffer || !headerInfo?.valid}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-medium hover:opacity-95 disabled:opacity-50 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Unlock className="w-4 h-4" />
            {isDecrypting ? 'Decrypting...' : 'Decrypt File'}
          </button>
        </div>
      </form>

      {/* Decryption Success */}
      {result && (
        <section
          role="status"
          className="glass-panel rounded-2xl p-6 border-emerald-500/35 bg-emerald-500/5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Authentication Verified &amp; File Recovered
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Original File: <span className="font-mono">{result.originalName}</span> ·{' '}
                {formatBytes(result.originalSize)} · {result.originalType} · Encrypted{' '}
                {formatDateTime(result.encryptedAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadRecovered}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download Recovered Original File
          </button>
        </section>
      )}
    </div>
  );
};
