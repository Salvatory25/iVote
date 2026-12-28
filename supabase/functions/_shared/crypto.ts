// Shared cryptographic & CORS utilities for iVote Edge Functions

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function errorResponse(code: string, message: string, status = 400): Response {
  return jsonResponse({ error: { code, message } }, status);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateNumericOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export function generateReceiptCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes).map((b) => alphabet[b % alphabet.length]);
  return `IVT-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

// HMAC-SHA256 signing & verification for single-use voting credentials
export async function hmacSignHex(secretHex: string, message: string): Promise<string> {
  const keyBytes = new TextEncoder().encode(secretHex);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacVerifyHex(
  secretHex: string,
  message: string,
  signatureHex: string
): Promise<boolean> {
  const expected = await hmacSignHex(secretHex, message);
  if (expected.length !== signatureHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return diff === 0;
}

// AES-256-GCM encryption/decryption for ballot payloads
async function importAesKeyFromHex(keyHex: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(keyHex));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptBallotPayload(
  ballotKeyHex: string,
  plaintextJson: string
): Promise<{ ciphertext: string; iv: string; authTag: string }> {
  const key = await importAesKeyFromHex(ballotKeyHex);
  const ivBytes = new Uint8Array(12);
  crypto.getRandomValues(ivBytes);
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes, tagLength: 128 },
    key,
    new TextEncoder().encode(plaintextJson)
  );
  const full = new Uint8Array(encryptedBuffer);
  const ct = full.slice(0, full.length - 16);
  const tag = full.slice(full.length - 16);
  return {
    ciphertext: bytesToBase64(ct),
    iv: bytesToBase64(ivBytes),
    authTag: bytesToBase64(tag),
  };
}

export async function decryptBallotPayload(
  ballotKeyHex: string,
  ciphertextB64: string,
  ivB64: string,
  authTagB64: string
): Promise<string> {
  const key = await importAesKeyFromHex(ballotKeyHex);
  const ct = base64ToBytes(ciphertextB64);
  const tag = base64ToBytes(authTagB64);
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct, 0);
  combined.set(tag, ct.length);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivB64), tagLength: 128 },
    key,
    combined
  );
  return new TextDecoder().decode(decrypted);
}
