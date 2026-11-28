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

  it("does not invent a complaint when the message is not about the product", async () => {
    const text = "C:/Program Files/Git/start";
    const { result, model } = await understandMessage(DEMO_LISTING, { text });
    console.log(model, result);
    expect(result.transcript).toBe(text);
    expect(result.category).toBe("other");
    expect(result.linked_line).toBeNull();
    expect(result.suggested_fix).toBe("");
  }, 200_000);

  it("offers a return only as per the shop policy, never a sure full refund", async () => {
    const listing = "Tan leather sling bag with an adjustable buckle strap. Handmade, genuine leather.";
    const { result, model } = await understandMessage(listing, { text: "Strap bahut chhota hai aur leather ki smell plastic jaisi hai, paise wapas chahiye" });
    console.log(model, result.customer_reply);
    expect(result.customer_reply).toMatch(/policy/i);
    expect(result.customer_reply).not.toMatch(/full refund/i);
  }, 200_000);
});
