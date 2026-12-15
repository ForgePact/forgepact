import { ethers } from 'ethers';

// ---------------------------------------------------------------------------
// Embedded wallet + local profile.
//
// The embedded wallet is created in the user's browser. Its seed phrase is
// encrypted with a password the user chooses (PBKDF2-HMAC-SHA256, 210k
// iterations -> AES-256-GCM) and stored only in this browser's localStorage.
// The seed phrase and private key are never sent anywhere: ForgePact has no
// server to send them to. Whoever holds the seed phrase controls the funds,
// exactly like MetaMask — the backup flow says this loudly.
//
// The profile (nickname, photo, connected X/Gmail status) is also local,
// keyed by wallet address, with JSON export/import so it can move devices.
// It is NOT on-chain and NOT public: other visitors cannot see it. That is
// stated in the UI wherever the profile is edited.
// ---------------------------------------------------------------------------

const KEYSTORE_KEY = 'forgepact.embedded.v1';
const profileKey = (address: string) => `forgepact.profile.${address.toLowerCase()}`;

export type Keystore = {
  version: 1;
  address: string;
  createdAt: number;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  cipher: string; // base64, AES-GCM of the seed phrase
};

export type XLink = {
  handle: string;
  // 'manual' = user attested by posting a code; not cryptographic proof.
  // 'oauth'  = verified through X OAuth (needs X_CLIENT_ID, see authConfig).
  status: 'manual' | 'oauth';
  code?: string;
  proofUrl?: string;
  linkedAt: number;
};

export type GmailLink = {
  email: string;
  // 'local' = address typed by the user, not yet verified by Google.
  // 'oauth' = verified through Google sign-in (needs GOOGLE_CLIENT_ID).
  status: 'local' | 'oauth';
  linkedAt: number;
};

export type Profile = {
  nickname: string;
  avatar: string | null; // data URL, square, <=256px
  x: XLink | null;
  gmail: GmailLink | null;
  updatedAt: number;
};

export const emptyProfile = (): Profile => ({
  nickname: '', avatar: null, x: null, gmail: null, updatedAt: 0,
});

// --- base64 helpers ---------------------------------------------------------
const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array, iterations: number) {
  const material = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptSeed(seed: string, password: string, address: string): Promise<Keystore> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 210_000;
  const key = await deriveKey(password, salt, iterations);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource }, key, new TextEncoder().encode(seed));
  return {
    version: 1, address, createdAt: Date.now(),
    kdf: 'PBKDF2-SHA256', iterations,
    salt: toB64(salt), iv: toB64(iv), cipher: toB64(cipher),
  };
}

export async function decryptSeed(ks: Keystore, password: string): Promise<string> {
  const key = await deriveKey(password, fromB64(ks.salt), ks.iterations);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(ks.iv) as BufferSource }, key, fromB64(ks.cipher) as BufferSource);
  return new TextDecoder().decode(plain);
}

// --- keystore storage -------------------------------------------------------
export function loadKeystore(): Keystore | null {
  try {
    const raw = localStorage.getItem(KEYSTORE_KEY);
    if (!raw) return null;
    const ks = JSON.parse(raw) as Keystore;
    return ks.version === 1 && ks.address && ks.cipher ? ks : null;
  } catch { return null; }
}
export function saveKeystore(ks: Keystore) {
  localStorage.setItem(KEYSTORE_KEY, JSON.stringify(ks));
}
export function forgetKeystore() {
  localStorage.removeItem(KEYSTORE_KEY);
}

// --- wallet creation / restore ----------------------------------------------
export function createEmbeddedWallet(): { seed: string; address: string } {
  const w = ethers.Wallet.createRandom();
  const seed = w.mnemonic?.phrase;
  if (!seed) throw new Error('Could not create a seed phrase in this browser.');
  return { seed, address: w.address };
}

export function walletFromSeed(seed: string): { address: string; privateKey: string } {
  const clean = seed.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!ethers.Mnemonic.isValidMnemonic(clean)) {
    throw new Error('That seed phrase is not valid. Check every word and the order.');
  }
  const w = ethers.Wallet.fromPhrase(clean);
  return { address: w.address, privateKey: w.privateKey };
}

// --- profile storage ----------------------------------------------------------
export function loadProfile(address: string | null): Profile {
  if (!address) return emptyProfile();
  try {
    const raw = localStorage.getItem(profileKey(address));
    if (!raw) return emptyProfile();
    return { ...emptyProfile(), ...(JSON.parse(raw) as Profile) };
  } catch { return emptyProfile(); }
}
export function saveProfile(address: string, profile: Profile) {
  localStorage.setItem(profileKey(address),
    JSON.stringify({ ...profile, updatedAt: Date.now() }));
}

/** Downscale an uploaded image to a square <=256px data URL (center crop). */
export function fileToAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Choose an image file.')); return; }
    if (file.size > 8 * 1024 * 1024) { reject(new Error('Image is larger than 8 MB.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.width, img.height);
      const out = Math.min(256, side);
      const canvas = document.createElement('canvas');
      canvas.width = out; canvas.height = out;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Could not process the image.')); return; }
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function randomCode(prefix = 'FP'): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`;
}
