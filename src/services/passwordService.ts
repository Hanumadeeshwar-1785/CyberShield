import {
  PasswordAnalysis,
  PasswordGeneratorOptions,
  PasswordStrengthLevel,
} from '../types';

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password123',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty',
  'qwerty123',
  'admin',
  'admin123',
  'letmein',
  'welcome',
  'monkey',
  'dragon',
  'iloveyou',
  'football',
  'baseball',
  'abc123',
  'passw0rd',
  'p@ssword',
  'cybershield',
  'changeme',
  'trustno1',
  'sunshine',
  'master',
]);

const KEYBOARD_WALKS = ['qwerty', 'asdfgh', 'zxcvbn', 'qazwsx', '1qaz2wsx', '123qwe'];

function hasSequentialChars(value: string, minRun = 3): boolean {
  const lower = value.toLowerCase();
  let ascCount = 1;
  let descCount = 1;

  for (let i = 1; i < lower.length; i += 1) {
    const prev = lower.charCodeAt(i - 1);
    const curr = lower.charCodeAt(i);
    const isAlnum =
      ((prev >= 48 && prev <= 57) && (curr >= 48 && curr <= 57)) ||
      ((prev >= 97 && prev <= 122) && (curr >= 97 && curr <= 122));

    if (isAlnum && curr - prev === 1) {
      ascCount += 1;
      descCount = 1;
    } else if (isAlnum && prev - curr === 1) {
      descCount += 1;
      ascCount = 1;
    } else {
      ascCount = 1;
      descCount = 1;
    }

    if (ascCount >= minRun || descCount >= minRun) {
      return true;
    }
  }
  return false;
}

function formatCrackTime(entropyBits: number): string {
  if (entropyBits <= 0) return 'Instant';
  // Offline GPU cluster benchmark: 10^10 guesses/sec (average 50% keyspace = 2^(entropy-1))
  const guessesPerSecond = 1e10;
  const seconds = Math.pow(2, Math.max(entropyBits - 1, 0)) / guessesPerSecond;

  if (seconds < 1) return 'Under 1 second';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.round(minutes)} minutes`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  if (days < 365) return `${Math.round(days)} days`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1_000_000) return `${Math.round(years / 1000)} thousand years`;
  if (years < 1_000_000_000) return `${Math.round(years / 1_000_000)} million years`;
  return 'Billions of years';
}

export function analyzePasswordLocally(password: string): PasswordAnalysis {
  const length = password.length;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const minLength8 = length >= 8;
  const recommendedLength12 = length >= 12;

  const detectedPatterns: string[] = [];
  const lower = password.toLowerCase();

  if (length > 0 && COMMON_WEAK_PASSWORDS.has(lower)) {
    detectedPatterns.push('Matches a commonly breached or default password');
  }
  if (length >= 4 && hasSequentialChars(password, 4)) {
    detectedPatterns.push('Contains predictable sequential characters (e.g., 1234 or abcd)');
  }
  if (/(.)\1{2,}/.test(password)) {
    detectedPatterns.push('Contains 3 or more repeated consecutive characters');
  }
  if (KEYBOARD_WALKS.some((walk) => lower.includes(walk))) {
    detectedPatterns.push('Contains a common keyboard row pattern (e.g., qwerty or asdf)');
  }
  if (/(19|20)\d{2}/.test(password)) {
    detectedPatterns.push('Contains a four-digit year pattern');
  }
  if (length > 0 && /^[a-z]+$/.test(password) && length < 14) {
    detectedPatterns.push('Single-case alphabetic structure is vulnerable to dictionary attacks');
  }

  let poolSize = 0;
  if (hasLowercase) poolSize += 26;
  if (hasUppercase) poolSize += 26;
  if (hasNumber) poolSize += 10;
  if (hasSpecial) poolSize += 33;

  let rawEntropy = poolSize > 0 && length > 0 ? length * Math.log2(poolSize) : 0;
  // Penalize entropy when predictable weak patterns are detected
  if (detectedPatterns.length > 0) {
    rawEntropy = Math.max(0, rawEntropy - detectedPatterns.length * 18);
  }
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    rawEntropy = Math.min(rawEntropy, 14);
  }
  const entropyBits = Math.round(rawEntropy);

  let score = 0;
  if (length === 0) {
    score = 0;
  } else {
    const classCount = [hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(Boolean).length;
    if (entropyBits >= 82 && recommendedLength12 && classCount >= 3 && detectedPatterns.length === 0) {
      score = 4;
    } else if (entropyBits >= 62 && length >= 10 && classCount >= 3 && detectedPatterns.length === 0) {
      score = 3;
    } else if (entropyBits >= 44 && minLength8 && classCount >= 2) {
      score = 2;
    } else if (entropyBits >= 26 && length >= 6) {
      score = 1;
    } else {
      score = 0;
    }
  }

  const levelMap: Record<number, PasswordStrengthLevel> = {
    0: 'Very Weak',
    1: 'Weak',
    2: 'Medium',
    3: 'Strong',
    4: 'Very Strong',
  };

  const suggestions: string[] = [];
  if (!minLength8) {
    suggestions.push('Increase length to at least 8 characters (14+ characters recommended for encryption passphrases).');
  } else if (!recommendedLength12) {
    suggestions.push('Extend length to 12–16+ characters to resist offline brute-force attacks.');
  }
  if (!hasUppercase) suggestions.push('Add uppercase letters (A–Z) to expand character diversity.');
  if (!hasLowercase) suggestions.push('Add lowercase letters (a–z) alongside other character classes.');
  if (!hasNumber) suggestions.push('Include unpredictable digits (0–9) in non-trailing positions.');
  if (!hasSpecial) suggestions.push('Include symbols (e.g., !@#$%^&*) to increase keyspace entropy.');
  if (detectedPatterns.length > 0) {
    suggestions.push('Replace common words, keyboard walks, years, or repeated sequences with random characters or unrelated diceware words.');
  }
  if (suggestions.length === 0) {
    suggestions.push('Strong cryptographic keyspace. Avoid reusing this password across different services or files.');
  }

  return {
    score,
    level: levelMap[score],
    length,
    entropyBits,
    estimatedCrackTime: formatCrackTime(entropyBits),
    checks: {
      minLength8,
      recommendedLength12,
      hasUppercase,
      hasLowercase,
      hasNumber,
      hasSpecial,
      noWeakPatterns: detectedPatterns.length === 0,
    },
    detectedPatterns,
    suggestions,
  };
}

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) {
    throw new Error('Range must be positive.');
  }
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    window.crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export function generateSecurePassword(options: PasswordGeneratorOptions): string {
  const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const LOWER = 'abcdefghijkmnopqrstuvwxyz';
  const NUMS = '23456789';
  const SPECIAL = '!@#$%^&*()-_=+[]{}|;:,.<>?';
  // Note: full standard sets included below while avoiding empty sets
  const FULL_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const FULL_LOWER = 'abcdefghijklmnopqrstuvwxyz';
  const FULL_NUMS = '0123456789';

  const activeSets: string[] = [];
  if (options.uppercase) activeSets.push(FULL_UPPER || UPPER);
  if (options.lowercase) activeSets.push(FULL_LOWER || LOWER);
  if (options.numbers) activeSets.push(FULL_NUMS || NUMS);
  if (options.special) activeSets.push(SPECIAL);

  if (activeSets.length === 0) {
    throw new Error('Select at least one character set to generate a password.');
  }

  const length = Math.min(Math.max(Math.round(options.length), Math.max(8, activeSets.length)), 64);
  const combinedPool = activeSets.join('');
  const chars: string[] = [];

  // Guarantee at least one character from each enabled set
  for (const set of activeSets) {
    chars.push(set[secureRandomInt(set.length)]);
  }

  while (chars.length < length) {
    chars.push(combinedPool[secureRandomInt(combinedPool.length)]);
  }

  // Fisher-Yates shuffle using crypto.getRandomValues
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}
