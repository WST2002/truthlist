import { describe, expect, it } from "vitest";
import { friendlyError } from "./errors";

const OFFLINE = "No internet connection.";

describe("friendlyError", () => {
  it("explains a dropped connection in plain words", () => {
    expect(friendlyError(new TypeError("Failed to fetch"), OFFLINE, true)).toBe(OFFLINE);
    expect(friendlyError(new TypeError("Load failed"), OFFLINE, true)).toBe(OFFLINE);
  });

  it("says offline whenever the browser is offline", () => {
    expect(friendlyError(new Error("anything"), OFFLINE, false)).toBe(OFFLINE);
  });

  it("keeps the server's own message otherwise", () => {
    expect(friendlyError(new Error("The AI is busy right now."), OFFLINE, true)).toBe("The AI is busy right now.");
  });
});
