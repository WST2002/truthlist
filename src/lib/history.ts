export type HistoryEntry = {
  id: string;
  at: string;
  title: string;
  verdict: "matches" | "review_needed";
  toCheck: number;
  thumb: string;
  approvedText?: string;
};

export const HISTORY_KEY = "truthlist.history.v1";
export const HISTORY_MAX = 8;

/** Newest first, one entry per id, at most HISTORY_MAX. */
export function upsertEntry(list: HistoryEntry[], entry: HistoryEntry, max = HISTORY_MAX): HistoryEntry[] {
  return [entry, ...list.filter((e) => e.id !== entry.id)].slice(0, max);
}

export function titleFromCaption(caption: string): string {
  const t = caption.trim().replace(/\s+/g, " ");
  return t.length > 60 ? `${t.slice(0, 57)}…` : t || "Untitled listing";
}

export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter((e) => e && typeof e.id === "string" && typeof e.title === "string") : [];
  } catch {
    return [];
  }
}

const CHANGE_EVENT = "truthlist-history";

/** Raw stored value; a string snapshot keeps useSyncExternalStore stable between renders. */
export function readHistoryRaw(): string | null {
  try {
    return localStorage.getItem(HISTORY_KEY);
  } catch {
    return null;
  }
}

export function subscribeHistory(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function saveHistory(list: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {
    // Private mode or full storage: history is a convenience, the check still works.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function newEntryId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
