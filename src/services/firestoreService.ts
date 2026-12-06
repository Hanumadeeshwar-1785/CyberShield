import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ActivityAction, ActivityLogItem, UserSettings } from '../types';

function clampString(val: string, maxLen: number, fallback: string): string {
  const clean = val.trim().slice(0, maxLen);
  return clean.length > 0 ? clean : fallback;
}

function clampInt(val: number, min: number, max: number): number {
  const rounded = Math.round(Number.isFinite(val) ? val : min);
  return Math.min(Math.max(rounded, min), max);
}

export async function ensureCloudUserProfile(
  uid: string,
  defaults: UserSettings
): Promise<UserSettings> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName: typeof data.displayName === 'string' ? data.displayName : defaults.displayName,
        email: typeof data.email === 'string' ? data.email : defaults.email,
        theme: data.theme === 'light' ? 'light' : 'dark',
        defaultIterations:
          typeof data.defaultIterations === 'number'
            ? clampInt(data.defaultIterations, 100000, 1000000)
            : defaults.defaultIterations,
        autoSaveEncrypted:
          typeof data.autoSaveEncrypted === 'boolean'
            ? data.autoSaveEncrypted
            : defaults.autoSaveEncrypted,
        clearClipboardSeconds:
          typeof data.clearClipboardSeconds === 'number'
            ? clampInt(data.clearClipboardSeconds, 0, 300)
            : defaults.clearClipboardSeconds,
      };
    }

    const resolvedTheme: 'dark' | 'light' = defaults.theme === 'light' ? 'light' : 'dark';
    const payload = {
      uid,
      displayName: clampString(defaults.displayName, 80, 'CyberShield User'),
      email: clampString(defaults.email, 160, 'user@cybershield.local'),
      theme: resolvedTheme,
      defaultIterations: clampInt(defaults.defaultIterations, 100000, 1000000),
      autoSaveEncrypted: Boolean(defaults.autoSaveEncrypted),
      clearClipboardSeconds: clampInt(defaults.clearClipboardSeconds, 0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);
    return {
      displayName: payload.displayName,
      email: payload.email,
      theme: resolvedTheme,
      defaultIterations: payload.defaultIterations,
      autoSaveEncrypted: payload.autoSaveEncrypted,
      clearClipboardSeconds: payload.clearClipboardSeconds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateCloudUserProfile(
  uid: string,
  settings: UserSettings
): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      displayName: clampString(settings.displayName, 80, 'CyberShield User'),
      email: clampString(settings.email, 160, 'user@cybershield.local'),
      theme: settings.theme === 'light' ? 'light' : 'dark',
      defaultIterations: clampInt(settings.defaultIterations, 100000, 1000000),
      autoSaveEncrypted: Boolean(settings.autoSaveEncrypted),
      clearClipboardSeconds: clampInt(settings.clearClipboardSeconds, 0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function logCloudActivity(
  uid: string,
  activityId: string,
  action: ActivityAction,
  label: string,
  detail: string,
  sizeBytes: number
): Promise<void> {
  const safeId = activityId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `act_${Date.now()}`;
  const path = `users/${uid}/activities/${safeId}`;
  const actRef = doc(db, 'users', uid, 'activities', safeId);

  try {
    await setDoc(actRef, {
      uid,
      action,
      label: clampString(label, 160, 'Security operation'),
      detail: clampString(detail, 200, 'Completed locally'),
      sizeBytes: clampInt(sizeBytes, 0, 2147483647),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudActivity(uid: string, activityId: string): Promise<void> {
  const path = `users/${uid}/activities/${activityId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'activities', activityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeCloudActivities(
  uid: string,
  onData: (items: ActivityLogItem[]) => void
): () => void {
  const path = `users/${uid}/activities`;
  const q = query(
    collection(db, 'users', uid, 'activities'),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(25)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ActivityLogItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
        return {
          id: d.id,
          action: (data.action as ActivityAction) || 'ENCRYPT',
          label: typeof data.label === 'string' ? data.label : 'Operation',
          detail: typeof data.detail === 'string' ? data.detail : '',
          sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
          createdAt: ts.toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
