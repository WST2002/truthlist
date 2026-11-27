import { describe, expect, it } from "vitest";
import { DEMO_LISTING } from "./telegram";
import { understandMessage } from "./voice";

describe.runIf(process.env.LIVE === "1")("understandMessage against real Gemini", () => {
  it("links a Hinglish tight-fit message to the 'True to size' line", async () => {
    const { result, lines, model } = await understandMessage(DEMO_LISTING, { text: "didi M size liya tha par bahut tight hai, chest pe fit hi nahi hota" });
    console.log(model, result);
    expect(result.category === "fit" || result.category === "size").toBe(true);
    expect(lines[(result.linked_line ?? 0) - 1]).toMatch(/True to size/);
  }, 200_000);
});
