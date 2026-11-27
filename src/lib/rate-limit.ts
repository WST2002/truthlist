/** Small in-memory limiter per client, so one visitor cannot use up the shared AI quota. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private limit: number, private windowMs: number, private now: () => number = Date.now) {}

  allow(client: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(client) ?? []).filter((x) => t - x < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(client, recent);
      return false;
    }
    recent.push(t);
    this.hits.set(client, recent);
    if (this.hits.size > 5000) this.hits.clear();
    return true;
  }
}

export function clientId(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

export const aiLimiter = new RateLimiter(12, 10 * 60_000);

export function tooMany(): Response {
  return Response.json({ error: "Too many checks in a few minutes. Please wait a little and try again." }, { status: 429 });
}
