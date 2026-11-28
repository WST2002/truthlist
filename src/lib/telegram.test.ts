import { describe, expect, it } from "vitest";
import { fixFromReply, formatReply, LISTING_PREFIX, listingFromPinned, parseMessage, fixAppliedText } from "./telegram";

const msg = (extra: object) => ({ message_id: 1, chat: { id: 7 }, ...extra });

describe("parseMessage", () => {
  it("reads commands, listing text, plain messages and voice notes", () => {
    expect(parseMessage(msg({ text: "/start" }))).toEqual({ kind: "start" });
    expect(parseMessage(msg({ text: "/listing Pure cotton kurti. True to size." }))).toEqual({ kind: "listing", text: "Pure cotton kurti. True to size." });
    expect(parseMessage(msg({ text: "/listing@TruthListBot Blue dress" }))).toEqual({ kind: "listing", text: "Blue dress" });
    expect(parseMessage(msg({ text: "bahut tight hai" }))).toEqual({ kind: "message", text: "bahut tight hai" });
    expect(parseMessage(msg({ voice: { file_id: "x", mime_type: "audio/ogg" } }))).toEqual({ kind: "voice" });
    expect(parseMessage(msg({}))).toEqual({ kind: "ignore" });
  });
});

describe("listingFromPinned", () => {
  it("only trusts the bot's own listing message", () => {
    expect(listingFromPinned(`${LISTING_PREFIX}Blue dress. True to size.`)).toBe("Blue dress. True to size.");
    expect(listingFromPinned("something else")).toBeNull();
    expect(listingFromPinned(undefined)).toBeNull();
  });
});

describe("formatReply", () => {
  it("names the linked listing line and the fix", () => {
    const text = formatReply(
      { transcript: "bahut tight hai", english: "It is very tight", category: "fit", linked_line: 2, suggested_fix: "Say it runs small", customer_reply: "Sorry didi, size exchange kar dete hain." },
      ["Pure cotton dress.", "True to size."],
      false,
    );
    expect(text).toContain('Likely linked to your line: "True to size."');
    expect(text).toContain("Suggested fix: Say it runs small");
    expect(text).toContain("Reply you can send:\nSorry didi, size exchange kar dete hain.");
  });

  it("explains that delivery is not a listing problem", () => {
    const text = formatReply({ transcript: "late aaya", english: "Arrived late", category: "delivery", linked_line: null, suggested_fix: "", customer_reply: "" }, [], true);
    expect(text).toContain("delivery problem, not a listing problem");
    expect(text).toContain("demo listing");
  });

  it("says plainly when a message is not about the product", () => {
    const text = formatReply({ transcript: "C:/Program Files", english: "A file path", category: "other", linked_line: null, suggested_fix: "", customer_reply: "" }, [], false);
    expect(text).toContain("does not look like a customer message about this product");
    expect(text).not.toContain("Issue:");
  });
});

describe("fixFromReply", () => {
  it("reads the fix line from the bot's own answer", () => {
    expect(fixFromReply('🗣 "tight"\nIssue: Fit\nSuggested fix: Change "True to size" to "Runs small"\n\nReply you can send:\nSorry')).toBe('Change "True to size" to "Runs small"');
    expect(fixFromReply("no fix here")).toBeNull();
    expect(fixFromReply(undefined)).toBeNull();
  });
});

describe("fixAppliedText", () => {
  it("asks the seller to fill a placeholder", () => {
    expect(fixAppliedText("Bag.", "Bag with a strap ([add strap length]).")).toContain("Fill in the part in [brackets]");
  });

  it("stays short when nothing needs filling", () => {
    expect(fixAppliedText("Bag.", "Tan bag.")).not.toContain("Fill in");
  });
});
