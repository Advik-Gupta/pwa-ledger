import { getSettings, updateSettings } from "./db";

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, key, 256);
  return toBase64(bits);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export async function setPin(pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await updateSettings({ pinHash: await derive(pin, salt), pinSalt: toBase64(salt), pinLength: pin.length });
}

export async function clearPin(): Promise<void> {
  await updateSettings({ pinHash: undefined, pinSalt: undefined, pinLength: undefined });
}

export async function verifyPin(pin: string): Promise<boolean> {
  const settings = await getSettings();
  if (!settings.pinHash || !settings.pinSalt) return true;
  return (await derive(pin, fromBase64(settings.pinSalt))) === settings.pinHash;
}
