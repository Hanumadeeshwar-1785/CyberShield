import { DecryptionResult, EncryptedHeaderInfo, EncryptionResult } from '../types';
import { sanitizeFileName } from '../utils/formatters';

/**
 * CyberShield Binary Container (.csf) Format v1
 * Header (37 bytes — authenticated via AES-GCM Additional Authenticated Data):
 *   [0..3]   Magic bytes: "CSFD" (0x43, 0x53, 0x46, 0x44)
 *   [4]      Format version: 0x01
 *   [5..8]   PBKDF2-SHA256 iteration count (Uint32 big-endian)
 *   [9..24]  Cryptographically random Salt (16 bytes)
 *   [25..36] Cryptographically random AES-GCM IV (12 bytes)
 *
 * Ciphertext [37..end] (AES-256-GCM encrypted + 128-bit auth tag):
 *   [0..3]                Metadata JSON byte length (Uint32 big-endian)
 *   [4..4+metaLen-1]      UTF-8 JSON: { name, type, size, encryptedAt }
 *   [4+metaLen..end]      Original plaintext file bytes
 */

const MAGIC_BYTES = new Uint8Array([0x43, 0x53, 0x46, 0x44]); // "CSFD"
const FORMAT_VERSION = 0x01;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const HEADER_LENGTH = 4 + 1 + 4 + SALT_LENGTH + IV_LENGTH; // 37 bytes
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000;

interface InnerFileMetadata {
  name: string;
  type: string;
  size: number;
  encryptedAt: string;
}

function assertWebCrypto(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }
  return window.crypto.subtle;
}

async function deriveAesGcmKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = assertWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    usage
  );
}

export function inspectEncryptedHeader(buffer: ArrayBuffer): EncryptedHeaderInfo {
  if (buffer.byteLength < HEADER_LENGTH + 16) {
    return { valid: false, version: 0, iterations: 0, payloadBytes: 0 };
  }
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer, 0, HEADER_LENGTH);
  for (let i = 0; i < MAGIC_BYTES.length; i += 1) {
    if (bytes[i] !== MAGIC_BYTES[i]) {
      return { valid: false, version: 0, iterations: 0, payloadBytes: 0 };
    }
  }
  const version = bytes[4];
  const iterations = view.getUint32(5, false);
  if (version !== FORMAT_VERSION || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    return { valid: false, version, iterations, payloadBytes: 0 };
  }
  return {
    valid: true,
    version,
    iterations,
    payloadBytes: buffer.byteLength - HEADER_LENGTH,
  };
}

export async function encryptFileAESGCM(
  file: File,
  password: string,
  iterations = 600_000,
  onProgress?: (percent: number, stage: string) => void
): Promise<EncryptionResult> {
  if (!password) {
    throw new Error('An encryption password is required.');
  }
  const clampedIterations = Math.min(Math.max(Math.round(iterations), MIN_ITERATIONS), MAX_ITERATIONS);
  const subtle = assertWebCrypto();

  onProgress?.(12, 'Reading file into local memory...');
  const fileBuffer = await file.arrayBuffer();
  const fileBytes = new Uint8Array(fileBuffer);

  onProgress?.(28, 'Generating cryptographic salt and 96-bit IV...');
  const salt = new Uint8Array(new ArrayBuffer(SALT_LENGTH));
  const iv = new Uint8Array(new ArrayBuffer(IV_LENGTH));
  window.crypto.getRandomValues(salt);
  window.crypto.getRandomValues(iv);

  onProgress?.(45, `Deriving 256-bit AES key (PBKDF2-SHA256, ${clampedIterations.toLocaleString()} rounds)...`);
  const aesKey = await deriveAesGcmKey(password, salt, clampedIterations, ['encrypt']);

  onProgress?.(72, 'Packaging authenticated metadata and encrypting payload...');
  const encryptedAt = new Date().toISOString();
  const safeName = sanitizeFileName(file.name);
  const metadata: InnerFileMetadata = {
    name: safeName,
    type: file.type || 'application/octet-stream',
    size: file.size,
    encryptedAt,
  };
  const metaBytes = new TextEncoder().encode(JSON.stringify(metadata));

  const innerPayload = new Uint8Array(4 + metaBytes.byteLength + fileBytes.byteLength);
  new DataView(innerPayload.buffer).setUint32(0, metaBytes.byteLength, false);
  innerPayload.set(metaBytes, 4);
  innerPayload.set(fileBytes, 4 + metaBytes.byteLength);

  // Build 37-byte header and authenticate it as AAD
  const header = new Uint8Array(HEADER_LENGTH);
  header.set(MAGIC_BYTES, 0);
  header[4] = FORMAT_VERSION;
  new DataView(header.buffer).setUint32(5, clampedIterations, false);
  header.set(salt, 9);
  header.set(iv, 9 + SALT_LENGTH);

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: header,
      tagLength: 128,
    },
    aesKey,
    innerPayload
  );

  onProgress?.(94, 'Finalizing CyberShield encrypted container (.csf)...');
  const finalContainer = new Uint8Array(HEADER_LENGTH + cipherBuffer.byteLength);
  finalContainer.set(header, 0);
  finalContainer.set(new Uint8Array(cipherBuffer), HEADER_LENGTH);

  onProgress?.(100, 'Encryption complete.');

  return {
    encryptedBuffer: finalContainer.buffer,
    encryptedFileName: `${safeName}.csf`,
    originalName: safeName,
    originalType: metadata.type,
    originalSize: file.size,
    encryptedSize: finalContainer.byteLength,
    encryptedAt,
    iterations: clampedIterations,
  };
}

export async function decryptFileAESGCM(
  encryptedBuffer: ArrayBuffer,
  password: string,
  onProgress?: (percent: number, stage: string) => void
): Promise<DecryptionResult> {
  if (!password) {
    throw new Error('Please enter the original encryption password.');
  }
  const subtle = assertWebCrypto();

  onProgress?.(15, 'Inspecting CyberShield container header...');
  const headerInfo = inspectEncryptedHeader(encryptedBuffer);
  if (!headerInfo.valid) {
    throw new Error('Invalid or corrupted CyberShield (.csf) file header.');
  }

  const headerBytes = new Uint8Array(encryptedBuffer, 0, HEADER_LENGTH);
  const salt = new Uint8Array(new ArrayBuffer(SALT_LENGTH));
  salt.set(new Uint8Array(encryptedBuffer, 9, SALT_LENGTH));
  const iv = new Uint8Array(new ArrayBuffer(IV_LENGTH));
  iv.set(new Uint8Array(encryptedBuffer, 9 + SALT_LENGTH, IV_LENGTH));
  const cipherBytes = new Uint8Array(encryptedBuffer, HEADER_LENGTH);

  onProgress?.(42, `Deriving decryption key (PBKDF2-SHA256, ${headerInfo.iterations.toLocaleString()} rounds)...`);
  const aesKey = await deriveAesGcmKey(password, salt, headerInfo.iterations, ['decrypt']);

  onProgress?.(74, 'Verifying AES-GCM authentication tag and decrypting...');
  let plainInnerBuffer: ArrayBuffer;
  try {
    plainInnerBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: headerBytes,
        tagLength: 128,
      },
      aesKey,
      cipherBytes
    );
  } catch {
    throw new Error('Decryption failed: incorrect password or the encrypted file was modified.');
  }

  onProgress?.(92, 'Recovering authenticated file metadata...');
  if (plainInnerBuffer.byteLength < 4) {
    throw new Error('Recovered payload is malformed.');
  }
  const metaLen = new DataView(plainInnerBuffer).getUint32(0, false);
  if (metaLen <= 0 || 4 + metaLen > plainInnerBuffer.byteLength) {
    throw new Error('Authenticated metadata header is invalid.');
  }

  const metaJson = new TextDecoder().decode(new Uint8Array(plainInnerBuffer, 4, metaLen));
  const metadata = JSON.parse(metaJson) as InnerFileMetadata;
  const originalBytes = new Uint8Array(plainInnerBuffer, 4 + metaLen);
  const recoveredBuffer = new ArrayBuffer(originalBytes.byteLength);
  new Uint8Array(recoveredBuffer).set(originalBytes);

  onProgress?.(100, 'File recovered and integrity verified.');

  return {
    plainBuffer: recoveredBuffer,
    originalName: sanitizeFileName(metadata.name || 'recovered_file'),
    originalType: metadata.type || 'application/octet-stream',
    originalSize: recoveredBuffer.byteLength,
    encryptedAt: metadata.encryptedAt,
    iterations: headerInfo.iterations,
  };
}
