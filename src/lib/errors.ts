/** Turns a failed request into a message a seller understands (a dropped connection instead of "Failed to fetch"). */
export function friendlyError(e: unknown, offlineMessage: string, online = typeof navigator === "undefined" ? true : navigator.onLine): string {
  if (!online) return offlineMessage;
  if (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)) return offlineMessage;
  return e instanceof Error ? e.message : String(e);
}
