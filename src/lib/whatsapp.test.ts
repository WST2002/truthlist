import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { messagesFrom, parseWaMessage, validSignature, waReply } from "./whatsapp";

const msg = (extra: object) => ({ from: "919999999999", id: "wamid.1", type: "text", ...extra });

describe("messagesFrom", () => {
  it("reads messages from the Cloud API webhook shape and ignores status updates", () => {
    const body = { entry: [{ changes: [{ value: { messages: [msg({ text: { body: "hi" } })] } }, { value: { statuses: [{}] } }] }] };
    expect(messagesFrom(body)).toHaveLength(1);
    expect(messagesFrom({})).toEqual([]);
  });

  it("keeps only messages sent to our own phone number when a phone ID is given", () => {
    const body = {
      entry: [{ changes: [
        { value: { metadata: { phone_number_id: "111" }, messages: [msg({ text: { body: "ours" } })] } },
        { value: { metadata: { phone_number_id: "999" }, messages: [msg({ text: { body: "forged" } })] } },
        { value: { messages: [msg({ text: { body: "no metadata" } })] } },
      ] }],
    };
    expect(messagesFrom(body, "111").map((m) => m.text?.body)).toEqual(["ours"]);
    expect(messagesFrom(body)).toHaveLength(3);
  });
});

describe("parseWaMessage", () => {
  it("reads help, listing, plain messages and voice notes", () => {
    expect(parseWaMessage(msg({ text: { body: "Hi" } }))).toEqual({ kind: "help" });
    expect(parseWaMessage(msg({ text: { body: "listing: Pure cotton kurti. True to size." } }))).toEqual({ kind: "listing", text: "Pure cotton kurti. True to size." });
    expect(parseWaMessage(msg({ text: { body: "bahut tight hai" } }))).toEqual({ kind: "message", text: "bahut tight hai" });
    expect(parseWaMessage(msg({ type: "audio", audio: { id: "m1", mime_type: "audio/ogg; codecs=opus" } }))).toEqual({ kind: "audio", mediaId: "m1", mimeType: "audio/ogg" });
    expect(parseWaMessage(msg({ type: "image" }))).toEqual({ kind: "ignore" });
  });
});

describe("validSignature", () => {
  it("accepts Meta's HMAC signature and rejects anything else", () => {
    const body = '{"a":1}';
    const sig = "sha256=" + createHmac("sha256", "secret").update(body).digest("hex");
    expect(validSignature(body, sig, "secret")).toBe(true);
    expect(validSignature(body, sig, "other")).toBe(false);
    expect(validSignature(body, null, "secret")).toBe(false);
  });
});

describe("waReply", () => {
  it("formats the answer with WhatsApp bold and the reply to send", () => {
    const text = waReply({ transcript: "bahut tight hai", english: "Very tight", category: "fit", linked_line: 2, suggested_fix: "Say it runs small", customer_reply: "Sorry, exchange kar dete hain." }, ["Pure cotton.", "True to size."], false);
    expect(text).toContain('*Likely linked to your listing:* "True to size."');
    expect(text).toContain("*Reply you can send:*\nSorry, exchange kar dete hain.");
  });
});

describe("waReply for a message that is not about the product", () => {
  it("says so plainly", () => {
    const text = waReply({ transcript: "hello test", english: "A test", category: "other", linked_line: null, suggested_fix: "", customer_reply: "" }, [], false);
    expect(text).toContain("does not look like a customer message about this product");
  });
});
