import React, { useMemo, useRef, useState } from 'react';
import {
  HardDrive,
  Search,
  Download,
  Trash2,
  Unlock,
  Lock,
  Info,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { inspectEncryptedHeader } from '../services/cryptoService';
import { VaultFileRecord } from '../types';
import { formatBytes, formatDateTime, sanitizeFileName, triggerBrowserDownload } from '../utils/formatters';

export const VaultStoragePage: React.FC = () => {
  const {
    vaultFiles,
    vaultLoading,
    storageEstimate,
    saveFileRecord,
    deleteFileRecord,
    recordActivity,
    setPendingDecryptFile,
    setActiveRoute,
  } = useAuth();

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vaultFiles;
    return vaultFiles.filter(
      (f) =>
        f.encryptedFileName.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q)
    );
  }, [searchQuery, vaultFiles]);

  const totalVaultBytes = useMemo(
    () => vaultFiles.reduce((acc, f) => acc + f.encryptedSize, 0),
    [vaultFiles]
  );

  const quotaRatio =
    storageEstimate.quotaBytes && storageEstimate.quotaBytes > 0
      ? Math.min((totalVaultBytes / storageEstimate.quotaBytes) * 100, 100)
      : 0;

  const handleDownload = (record: VaultFileRecord) => {
    const blob = new Blob([record.cipherBuffer], { type: 'application/octet-stream' });
    triggerBrowserDownload(blob, record.encryptedFileName);
  };

  const handleQuickDecrypt = (record: VaultFileRecord) => {
    setPendingDecryptFile(record);
    setActiveRoute('decrypt');
  };

  const handleImportCsf = async (file: File | null) => {
    if (!file) return;
    setImportError(null);
    const buffer = await file.arrayBuffer();
    const header = inspectEncryptedHeader(buffer);
    if (!header.valid) {
      setImportError(
        'Only valid CyberShield (.csf) encrypted files can be stored in Secure Storage. Use Encrypt File first to encrypt plaintext files.'
      );
      return;
    }

    const safeName = sanitizeFileName(file.name);
    const display = safeName.endsWith('.csf') ? safeName.slice(0, -4) : safeName;
    await saveFileRecord({
      id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      displayName: display,
      encryptedFileName: safeName.endsWith('.csf') ? safeName : `${safeName}.csf`,
      originalSize: header.payloadBytes,
      encryptedSize: buffer.byteLength,
      originalType: 'application/octet-stream',
      encryptedAt: new Date().toISOString(),
      iterations: header.iterations,
      cipherBuffer: buffer,
    });
    await recordActivity(
      'STORE',
      safeName,
      'Imported encrypted .csf container into browser IndexedDB vault',
      buffer.byteLength
    );
  };

  return (
    <div className="space-y-6">
      {/* Device-local storage transparency banner */}
      <section className="glass-panel rounded-2xl p-5 flex items-start gap-3.5">
        <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Browser-Local IndexedDB Storage Notice
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Encrypted files listed here are stored strictly inside this device and browser&apos;s local IndexedDB database. They are never uploaded to external servers. Clearing your browser site data removes local files, so download your <code className="font-mono">.csf</code> backups for long-term archival.
          </p>
        </div>
      </section>

      {/* Storage Usage & Actions */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <HardDrive className="w-4 h-4 text-blue-500" />
              <span>Local Encrypted Vault Usage</span>
            </div>
            <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {formatBytes(totalVaultBytes)}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                across {vaultFiles.length} {vaultFiles.length === 1 ? 'file' : 'files'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={importInputRef}
              type="file"
              accept=".csf"
              className="hidden"
              onChange={(e) => {
                void handleImportCsf(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import .csf File
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('encrypt')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-medium hover:opacity-95 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Encrypt New File
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>IndexedDB Storage Footprint</span>
            <span>
              {storageEstimate.quotaBytes
                ? `${formatBytes(totalVaultBytes)} / ${formatBytes(storageEstimate.quotaBytes)} browser quota`
                : formatBytes(totalVaultBytes)}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-300"
              style={{ width: `${Math.max(quotaRatio, vaultFiles.length > 0 ? 1.5 : 0)}%` }}
            />
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
            <span>{importError}</span>
          </div>
        )}
      </section>

      {/* Search & Stored Files Table */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Encrypted Vault Files
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search stored files..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
        </div>

        {vaultLoading ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Reading IndexedDB encrypted vault...
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {vaultFiles.length === 0
                ? 'No encrypted files are stored in this browser yet.'
                : 'No stored files match your search query.'}
            </p>
            {vaultFiles.length === 0 && (
              <button
                type="button"
                onClick={() => setActiveRoute('encrypt')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-medium hover:opacity-95 transition-opacity"
              >
                Encrypt Your First File
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">File Name</th>
                  <th className="py-3 px-4 font-medium">Encrypted Size</th>
                  <th className="py-3 px-4 font-medium">Date Encrypted</th>
                  <th className="py-3 px-4 font-medium">Protection</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                {filteredFiles.map((file) => (
                  <tr
                    key={file.id}
                    className="hover:bg-slate-100/60 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-slate-900 dark:text-white truncate max-w-xs">
                        {file.encryptedFileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                        {file.displayName} · {file.originalType}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      {formatBytes(file.encryptedSize)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDateTime(file.encryptedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      AES-256-GCM · {file.iterations.toLocaleString()} rounds
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === file.id ? (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs text-red-500">Delete?</span>
                          <button
                            type="button"
                            onClick={() => {
                              void deleteFileRecord(file.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickDecrypt(file)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1"
                            title="Decrypt file"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            Decrypt
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                            aria-label={`Download ${file.encryptedFileName}`}
                            title="Download .csf"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(file.id)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-500/40 transition-colors"
                            aria-label={`Delete ${file.encryptedFileName}`}
                            title="Delete from vault"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
