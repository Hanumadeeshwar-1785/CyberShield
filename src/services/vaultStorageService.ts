import { ActivityLogItem, UserSettings, VaultFileRecord } from '../types';

const DB_NAME = 'CyberShieldVaultDB';
const DB_VERSION = 1;
const STORE_FILES = 'encryptedFiles';
const STORE_ACTIVITIES = 'localActivities';

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        const fileStore = db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        fileStore.createIndex('ownerKey', 'ownerKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_ACTIVITIES)) {
        const actStore = db.createObjectStore(STORE_ACTIVITIES, { keyPath: 'id' });
        actStore.createIndex('ownerKey', 'ownerKey', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function saveEncryptedFileToVault(record: VaultFileRecord): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to store encrypted file in IndexedDB.'));
    };
  });
}

export async function listVaultFiles(ownerKey: string): Promise<VaultFileRecord[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const index = tx.objectStore(STORE_FILES).index('ownerKey');
    const request = index.getAll(IDBKeyRange.only(ownerKey));
    request.onsuccess = () => {
      const records = (request.result as VaultFileRecord[]) ?? [];
      records.sort((a, b) => new Date(b.encryptedAt).getTime() - new Date(a.encryptedAt).getTime());
      db.close();
      resolve(records);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Failed to read files from IndexedDB.'));
    };
  });
}

export async function getVaultFileById(id: string): Promise<VaultFileRecord | null> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const request = tx.objectStore(STORE_FILES).get(id);
    request.onsuccess = () => {
      db.close();
      resolve((request.result as VaultFileRecord) ?? null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Failed to read file from IndexedDB.'));
    };
  });
}

export async function deleteVaultFile(id: string, ownerKey: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as VaultFileRecord | undefined;
      if (existing && existing.ownerKey === ownerKey) {
        store.delete(id);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete encrypted file.'));
    };
  });
}

export async function clearOwnerVaultFiles(ownerKey: string): Promise<void> {
  const files = await listVaultFiles(ownerKey);
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    for (const file of files) {
      store.delete(file.id);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear vault files.'));
    };
  });
}

export interface LocalActivityStored extends ActivityLogItem {
  ownerKey: string;
}

export async function saveLocalActivity(ownerKey: string, item: ActivityLogItem): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, 'readwrite');
    tx.objectStore(STORE_ACTIVITIES).put({ ...item, ownerKey });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to log local activity.'));
    };
  });
}

export async function listLocalActivities(ownerKey: string): Promise<ActivityLogItem[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, 'readonly');
    const index = tx.objectStore(STORE_ACTIVITIES).index('ownerKey');
    const request = index.getAll(IDBKeyRange.only(ownerKey));
    request.onsuccess = () => {
      const items = ((request.result as LocalActivityStored[]) ?? []).map(
        ({ ownerKey: _ignored, ...rest }) => rest
      );
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      db.close();
      resolve(items.slice(0, 30));
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Failed to load local activities.'));
    };
  });
}

export async function getBrowserStorageEstimate(): Promise<{
  quotaBytes: number | null;
  originUsageBytes: number | null;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      return {
        quotaBytes: typeof estimate.quota === 'number' ? estimate.quota : null,
        originUsageBytes: typeof estimate.usage === 'number' ? estimate.usage : null,
      };
    } catch {
      return { quotaBytes: null, originUsageBytes: null };
    }
  }
  return { quotaBytes: null, originUsageBytes: null };
}

const LOCAL_SETTINGS_PREFIX = 'cybershield_settings_';

export function loadLocalSettings(ownerKey: string, fallback: UserSettings): UserSettings {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_SETTINGS_PREFIX}${ownerKey}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      displayName: parsed.displayName || fallback.displayName,
      email: parsed.email || fallback.email,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      defaultIterations:
        typeof parsed.defaultIterations === 'number' &&
        parsed.defaultIterations >= 100000 &&
        parsed.defaultIterations <= 1000000
          ? parsed.defaultIterations
          : fallback.defaultIterations,
      autoSaveEncrypted:
        typeof parsed.autoSaveEncrypted === 'boolean'
          ? parsed.autoSaveEncrypted
          : fallback.autoSaveEncrypted,
      clearClipboardSeconds:
        typeof parsed.clearClipboardSeconds === 'number' &&
        parsed.clearClipboardSeconds >= 0 &&
        parsed.clearClipboardSeconds <= 300
          ? parsed.clearClipboardSeconds
          : fallback.clearClipboardSeconds,
    };
  } catch {
    return fallback;
  }
}

export function saveLocalSettings(ownerKey: string, settings: UserSettings): void {
  try {
    window.localStorage.setItem(`${LOCAL_SETTINGS_PREFIX}${ownerKey}`, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors on preferences
  }
}
