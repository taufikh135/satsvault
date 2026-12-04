const PIN_HASH_KEY = "satsvault-pin-hash";
const SESSION_UNLOCK_KEY = "satsvault-unlocked";
const LOCK_EVENT = "satsvault-lock-changed";

export async function hashPin(pin: string): Promise<string> {
  const salted = `satsvault:${pin}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback deterministic hash for non-HTTPS contexts
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function getStoredPinHash(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(PIN_HASH_KEY);
}

export function setStoredPinHash(hash: string | null): void {
  if (typeof window === "undefined") return;
  if (hash) {
    localStorage.setItem(PIN_HASH_KEY, hash);
  } else {
    localStorage.removeItem(PIN_HASH_KEY);
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  }
  window.dispatchEvent(new Event(LOCK_EVENT));
}

export function isSessionUnlocked(): boolean {
  if (typeof window === "undefined") return true;
  return sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
}

export function setSessionUnlocked(unlocked: boolean): void {
  if (typeof window === "undefined") return;
  if (unlocked) {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
  } else {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  }
  window.dispatchEvent(new Event(LOCK_EVENT));
}

export function subscribeLockChanges(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(LOCK_EVENT, cb);
  return () => window.removeEventListener(LOCK_EVENT, cb);
}
