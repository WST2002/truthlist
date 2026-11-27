import { describe, expect, it } from "vitest";
import { clientId, RateLimiter } from "./rate-limit";

describe("RateLimiter", () => {
  it("allows up to the limit per client within the window, then again after it", () => {
    let t = 0;
    const rl = new RateLimiter(2, 1000, () => t);
    expect([rl.allow("a"), rl.allow("a"), rl.allow("a")]).toEqual([true, true, false]);
    expect(rl.allow("b")).toBe(true);
    t = 1001;
    expect(rl.allow("a")).toBe(true);
  });
});

describe("clientId", () => {
  it("uses the first forwarded address", () => {
    expect(clientId(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } }))).toBe("1.2.3.4");
    expect(clientId(new Request("http://x"))).toBe("unknown");
  });
});
