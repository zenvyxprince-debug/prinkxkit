"use client";

export interface RecentToolRun {
  id: string;
  toolId: string;
  toolTitle: string;
  href: string;
  summary: string;
  timestamp: number;
}

export interface QuickPreset {
  id: string;
  label: string;
  tag: string;
  href: string;
  description: string;
}

const STORAGE_KEY = "toolboxpro_recent_runs_v1";
const MAX_RECENT = 6;

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: "exam-photo-50kb",
    label: "Exam Photo (50 KB)",
    tag: "Form Ready",
    href: "/image-compressor?kb=50&w=350&h=450",
    description: "Passport/form photo target around 50 KB in JPG.",
  },
  {
    id: "signature-20kb",
    label: "Signature (20 KB)",
    tag: "Exam Sign",
    href: "/image-compressor?kb=20&w=400&h=150",
    description: "Crisp signature size under/around 20 KB.",
  },
  {
    id: "notes-to-a4-pdf",
    label: "Notes to A4 PDF",
    tag: "Study Pack",
    href: "/images-to-pdf?size=A4&margin=small",
    description: "Combine handwritten/printed pages into A4 PDF.",
  },
  {
    id: "wifi-share-qr",
    label: "Wi-Fi Access QR",
    tag: "Instant Scan",
    href: "/qr-generator?mode=wifi",
    description: "Generate scan-to-connect Wi-Fi QR code.",
  },
];

export function getRecentRuns(): RecentToolRun[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentToolRun =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as RecentToolRun).id === "string" &&
          typeof (item as RecentToolRun).toolTitle === "string" &&
          typeof (item as RecentToolRun).href === "string"
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function recordToolRun(
  entry: Omit<RecentToolRun, "id" | "timestamp">
): RecentToolRun[] {
  if (typeof window === "undefined") return [];
  try {
    const current = getRecentRuns();
    const nextItem: RecentToolRun = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    };
    const updated = [nextItem, ...current].slice(0, MAX_RECENT);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function clearRecentRuns(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}