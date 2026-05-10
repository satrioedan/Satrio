import CryptoJS from "crypto-js";

const KEY = process.env.ENCRYPTION_KEY ?? "nexusai-fallback-dev-key-32chars!";

export function encrypt(text: string): string {
  return CryptoJS.AES.encrypt(text, KEY).toString();
}

export function decrypt(cipherText: string): string {
  const bytes = CryptoJS.AES.decrypt(cipherText, KEY);
  return bytes.toString(CryptoJS.enc.Utf8);
}

export function getKeyHint(key: string): string {
  if (key.length <= 8) return "••••";
  return "..." + key.slice(-4);
}
