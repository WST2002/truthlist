import { describe, expect, it } from "vitest";
import { apiKeys, Cooldown, isQuotaError, withTimeout } from "./gemini";

describe("apiKeys", () => {
  it("reads a comma-separated key pool, falling back to the single key", () => {
    expect(apiKeys({ GEMINI_API_KEYS: "a, b ,", GEMINI_API_KEY: "x" })).toEqual(["a", "b"]);
    expect(apiKeys({ GEMINI_API_KEY: "x" })).toEqual(["x"]);
    expect(() => apiKeys({})).toThrow(/GEMINI_API_KEY is not set/);
  });
});

describe("isQuotaError", () => {
  it("spots daily-quota errors but not busy-model errors", () => {
    expect(isQuotaError(new Error('{"error":{"code":429,"message":"You exceeded your current quota"}}'))).toBe(true);
    expect(isQuotaError(new Error("This model is currently experiencing high demand"))).toBe(false);
  });
});

describe("Cooldown", () => {
  it("skips a key and model until the cooldown ends", () => {
    let t = 1_000;
    const c = new Cooldown(() => t);
    c.cool("k1", "m", 60_000);
    expect(c.isCooling("k1", "m")).toBe(true);
    expect(c.isCooling("k2", "m")).toBe(false);
    t += 60_001;
    expect(c.isCooling("k1", "m")).toBe(false);
  });
});

describe("withTimeout", () => {
  it("rejects a call that never answers", async () => {
    await expect(withTimeout(new Promise(() => {}), 50)).rejects.toThrow("timeout after 50 ms");
  });

  it("passes through a call that answers in time", async () => {
    await expect(withTimeout(Promise.resolve("ok"), 50)).resolves.toBe("ok");
  });
});
