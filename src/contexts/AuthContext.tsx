import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  ensureCloudUserProfile,
  logCloudActivity,
  subscribeCloudActivities,
  updateCloudUserProfile,
} from '../services/firestoreService';
import {
  clearOwnerVaultFiles,
  deleteVaultFile,
  getBrowserStorageEstimate,
  listLocalActivities,
  listVaultFiles,
  loadLocalSettings,
  saveEncryptedFileToVault,
  saveLocalActivity,
  saveLocalSettings,
} from '../services/vaultStorageService';
import {
  ActivityAction,
  ActivityLogItem,
  NavRoute,
  ThemeMode,
  UserSettings,
  VaultFileRecord,
} from '../types';

const DEMO_OWNER_KEY = 'demo-local-workspace';

const DEFAULT_SETTINGS: UserSettings = {
  displayName: 'Security Analyst',
  email: '',
  theme: 'dark',
  defaultIterations: 600000,
  autoSaveEncrypted: true,
  clearClipboardSeconds: 30,
};

interface AuthContextValue {
  user: User | null;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  ownerKey: string;
  activeRoute: NavRoute;
  setActiveRoute: (route: NavRoute) => void;
  settings: UserSettings;
  updateSettings: (partial: Partial<UserSettings>) => Promise<void>;
  toggleTheme: () => Promise<void>;
  vaultFiles: VaultFileRecord[];
  vaultLoading: boolean;
  storageEstimate: { quotaBytes: number | null; originUsageBytes: number | null };
  refreshVault: () => Promise<void>;
  saveFileRecord: (record: Omit<VaultFileRecord, 'ownerKey'>) => Promise<void>;
  deleteFileRecord: (id: string) => Promise<void>;
  clearAllVaultFiles: () => Promise<void>;
  activities: ActivityLogItem[];
  recordActivity: (
    action: ActivityAction,
    label: string,
    detail: string,
    sizeBytes?: number
  ) => Promise<void>;
  pendingDecryptFile: VaultFileRecord | null;
  setPendingDecryptFile: (record: VaultFileRecord | null) => void;
  // Auth actions
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');

  const [settings, setSettings] = useState<UserSettings>(() =>
    loadLocalSettings('guest', DEFAULT_SETTINGS)
  );
  const [vaultFiles, setVaultFiles] = useState<VaultFileRecord[]>([]);
  const [vaultLoading, setVaultLoading] = useState<boolean>(false);
  const [storageEstimate, setStorageEstimate] = useState<{
    quotaBytes: number | null;
    originUsageBytes: number | null;
  }>({ quotaBytes: null, originUsageBytes: null });
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [pendingDecryptFile, setPendingDecryptFile] = useState<VaultFileRecord | null>(null);

  const isAuthenticated = Boolean(user) || isDemoMode;
  const ownerKey = user ? `firebase:${user.uid}` : isDemoMode ? DEMO_OWNER_KEY : 'guest';

  // Apply theme class to document root
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsDemoMode(false);
      }
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  const refreshVault = useCallback(async () => {
    if (!isAuthenticated) {
      setVaultFiles([]);
      return;
    }
    setVaultLoading(true);
    try {
      const [files, estimate] = await Promise.all([
        listVaultFiles(ownerKey),
        getBrowserStorageEstimate(),
      ]);
      setVaultFiles(files);
      setStorageEstimate(estimate);
    } finally {
      setVaultLoading(false);
    }
  }, [isAuthenticated, ownerKey]);

  // Load settings, vault files, and activities whenever auth/workspace mode changes
  useEffect(() => {
    if (!isAuthenticated) {
      setVaultFiles([]);
      setActivities([]);
      return;
    }

    let unsubscribeCloudActivities: (() => void) | undefined;
    let cancelled = false;

    const initWorkspace = async () => {
      const baseDefaults: UserSettings = {
        ...DEFAULT_SETTINGS,
        displayName: user?.displayName || (isDemoMode ? 'Demo Workspace User' : 'CyberShield User'),
        email: user?.email || (isDemoMode ? 'demo@local-browser.sandbox' : ''),
      };

      const localLoaded = loadLocalSettings(ownerKey, baseDefaults);
      if (!cancelled) {
        setSettings(localLoaded);
      }

      await refreshVault();

      if (user && user.emailVerified) {
        try {
          const cloudSettings = await ensureCloudUserProfile(user.uid, localLoaded);
          if (!cancelled) {
            setSettings(cloudSettings);
            saveLocalSettings(ownerKey, cloudSettings);
          }
          unsubscribeCloudActivities = subscribeCloudActivities(user.uid, (items) => {
            if (!cancelled) {
              setActivities(items);
            }
          });
        } catch (err) {
          console.error('Cloud profile sync warning:', err);
        }
      } else {
        const localActs = await listLocalActivities(ownerKey);
        if (!cancelled) {
          setActivities(localActs);
        }
      }
    };

    void initWorkspace();

    return () => {
      cancelled = true;
      if (unsubscribeCloudActivities) {
        unsubscribeCloudActivities();
      }
    };
  }, [isAuthenticated, isDemoMode, ownerKey, refreshVault, user]);

  const updateSettings = useCallback(
    async (partial: Partial<UserSettings>) => {
      const next: UserSettings = { ...settings, ...partial };
      setSettings(next);
      saveLocalSettings(ownerKey, next);

      if (user && partial.displayName && partial.displayName !== user.displayName) {
        await updateProfile(user, { displayName: partial.displayName });
      }
      if (user && user.emailVerified) {
        await updateCloudUserProfile(user.uid, next);
      }
    },
    [ownerKey, settings, user]
  );

  const toggleTheme = useCallback(async () => {
    const nextTheme: ThemeMode = settings.theme === 'dark' ? 'light' : 'dark';
    await updateSettings({ theme: nextTheme });
  }, [settings.theme, updateSettings]);

  const recordActivity = useCallback(
    async (action: ActivityAction, label: string, detail: string, sizeBytes = 0) => {
      const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const item: ActivityLogItem = {
        id,
        action,
        label,
        detail,
        sizeBytes,
        createdAt: new Date().toISOString(),
      };

      if (user && user.emailVerified) {
        await logCloudActivity(user.uid, id, action, label, detail, sizeBytes);
      } else {
        await saveLocalActivity(ownerKey, item);
        setActivities((prev) => [item, ...prev].slice(0, 30));
      }
    },
    [ownerKey, user]
  );

  const saveFileRecord = useCallback(
    async (record: Omit<VaultFileRecord, 'ownerKey'>) => {
      await saveEncryptedFileToVault({ ...record, ownerKey });
      await refreshVault();
    },
    [ownerKey, refreshVault]
  );

  const deleteFileRecord = useCallback(
    async (id: string) => {
      const target = vaultFiles.find((f) => f.id === id);
      await deleteVaultFile(id, ownerKey);
      await refreshVault();
      if (target) {
        await recordActivity(
          'DELETE',
          target.encryptedFileName,
          'Removed encrypted container from local vault',
          target.encryptedSize
        );
      }
    },
    [ownerKey, recordActivity, refreshVault, vaultFiles]
  );

  const clearAllVaultFiles = useCallback(async () => {
    await clearOwnerVaultFiles(ownerKey);
    await refreshVault();
    await recordActivity('DELETE', 'Local Vault Cleared', 'All locally stored encrypted files removed', 0);
  }, [ownerKey, recordActivity, refreshVault]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    setActiveRoute('dashboard');
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    setActiveRoute('dashboard');
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if verification email dispatch is throttled
      }
      setActiveRoute('dashboard');
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (auth.currentUser) {
      await reload(auth.currentUser);
      setUser({ ...auth.currentUser } as User);
    }
  }, []);

  const enterDemoMode = useCallback(() => {
    setIsDemoMode(true);
    setActiveRoute('dashboard');
  }, []);

  const logout = useCallback(async () => {
    setPendingDecryptFile(null);
    if (user) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setActiveRoute('dashboard');
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isDemoMode,
      isAuthenticated,
      authLoading,
      ownerKey,
      activeRoute,
      setActiveRoute,
      settings,
      updateSettings,
      toggleTheme,
      vaultFiles,
      vaultLoading,
      storageEstimate,
      refreshVault,
      saveFileRecord,
      deleteFileRecord,
      clearAllVaultFiles,
      activities,
      recordActivity,
      pendingDecryptFile,
      setPendingDecryptFile,
      loginWithGoogle,
      loginWithEmail,
      registerWithEmail,
      requestPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      enterDemoMode,
      logout,
    }),
    [
      activeRoute,
      activities,
      authLoading,
      clearAllVaultFiles,
      deleteFileRecord,
      enterDemoMode,
      isAuthenticated,
      isDemoMode,
      loginWithEmail,
      loginWithGoogle,
      logout,
      ownerKey,
      pendingDecryptFile,
      recordActivity,
      refreshAuthUser,
      refreshVault,
      registerWithEmail,
      requestPasswordReset,
      resendVerificationEmail,
      saveFileRecord,
      settings,
      storageEstimate,
      toggleTheme,
      updateSettings,
      user,
      vaultFiles,
      vaultLoading,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
