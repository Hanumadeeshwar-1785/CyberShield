export type NavRoute =
  | 'dashboard'
  | 'encrypt'
  | 'decrypt'
  | 'storage'
  | 'passwords'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export type ActivityAction =
  | 'ENCRYPT'
  | 'DECRYPT'
  | 'STORE'
  | 'DELETE'
  | 'PASSWORD_CHECK'
  | 'PASSWORD_GEN';

export interface UserSettings {
  displayName: string;
  email: string;
  theme: ThemeMode;
  defaultIterations: number;
  autoSaveEncrypted: boolean;
  clearClipboardSeconds: number;
}

export interface ActivityLogItem {
  id: string;
  action: ActivityAction;
  label: string;
  detail: string;
  sizeBytes: number;
  createdAt: string;
}

export interface VaultFileRecord {
  id: string;
  ownerKey: string;
  displayName: string;
  encryptedFileName: string;
  originalSize: number;
  encryptedSize: number;
  originalType: string;
  encryptedAt: string;
  iterations: number;
  cipherBuffer: ArrayBuffer;
}

export interface EncryptedHeaderInfo {
  valid: boolean;
  version: number;
  iterations: number;
  payloadBytes: number;
}

export interface EncryptionResult {
  encryptedBuffer: ArrayBuffer;
  encryptedFileName: string;
  originalName: string;
  originalType: string;
  originalSize: number;
  encryptedSize: number;
  encryptedAt: string;
  iterations: number;
}

export interface DecryptionResult {
  plainBuffer: ArrayBuffer;
  originalName: string;
  originalType: string;
  originalSize: number;
  encryptedAt: string;
  iterations: number;
}

export type PasswordStrengthLevel =
  | 'Very Weak'
  | 'Weak'
  | 'Medium'
  | 'Strong'
  | 'Very Strong';

export interface PasswordAnalysis {
  score: number; // 0 to 4
  level: PasswordStrengthLevel;
  length: number;
  entropyBits: number;
  estimatedCrackTime: string;
  checks: {
    minLength8: boolean;
    recommendedLength12: boolean;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    noWeakPatterns: boolean;
  };
  detectedPatterns: string[];
  suggestions: string[];
}

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  special: boolean;
}
