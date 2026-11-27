import { describe, expect, it } from "vitest";
import { parseHistory, titleFromCaption, upsertEntry, type HistoryEntry } from "./history";

const e = (id: string, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id, at: "2026-11-28T00:00:00Z", title: id, verdict: "review_needed", toCheck: 2, thumb: "", ...extra,
});

describe("upsertEntry", () => {
  it("puts the newest first, replaces the same id and keeps at most the limit", () => {
    let list: HistoryEntry[] = [];
    for (const id of ["a", "b", "c"]) list = upsertEntry(list, e(id), 2);
    expect(list.map((x) => x.id)).toEqual(["c", "b"]);
    list = upsertEntry(list, e("b", { approvedText: "done" }), 2);
    expect(list.map((x) => x.id)).toEqual(["b", "c"]);
    expect(list[0].approvedText).toBe("done");
  });
});

describe("titleFromCaption", () => {
  it("shortens long captions and names empty ones", () => {
    expect(titleFromCaption("  Pure   cotton kurti ")).toBe("Pure cotton kurti");
    expect(titleFromCaption("x".repeat(80))).toHaveLength(58);
    expect(titleFromCaption("")).toBe("Untitled listing");
  });
});

describe("parseHistory", () => {
  it("ignores broken or foreign data", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("not json")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory(JSON.stringify([e("a"), { nope: true }]))).toHaveLength(1);
  });
});
