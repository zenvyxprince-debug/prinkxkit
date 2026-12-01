export type PrinkxUser = {
  name: string;
  email: string;
  signedInAt: string;
};

const USER_KEY = "prinkxkit_user_session";
const USAGE_KEY = "prinkxkit_usage_count";
const SNOOZE_UNTIL_KEY = "prinkxkit_auth_snooze_until";

export const SOFT_LOGIN_THRESHOLD = 3;

export function getStoredUser(): PrinkxUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.email === "string") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: PrinkxUser | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      window.localStorage.removeItem(USER_KEY);
    } else {
      window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
}

export function getUsageCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(USAGE_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function incrementUsageCount(): number {
  const next = getUsageCount() + 1;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(USAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function shouldShowSoftPrompt(currentCount: number): boolean {
  if (typeof window === "undefined") return false;
  if (getStoredUser()) return false;
  if (currentCount < SOFT_LOGIN_THRESHOLD) return false;

  try {
    const snoozeUntil = Number(window.localStorage.getItem(SNOOZE_UNTIL_KEY) || "0");
    if (Number.isFinite(snoozeUntil) && currentCount < snoozeUntil) {
      return false;
    }
  } catch {
    // Ignore storage errors
  }

  return true;
}

export function snoozeSoftPrompt(currentCount: number, graceActions = 4): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SNOOZE_UNTIL_KEY,
      String(currentCount + graceActions)
    );
  } catch {
    // Ignore storage errors
  }
}