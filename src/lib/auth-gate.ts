const KEY = "nxt.unlocked";
export const ACCESS_CODE = "Nxtagent1";

export function isUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function unlock() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {}
}

export function lock() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {}
}
