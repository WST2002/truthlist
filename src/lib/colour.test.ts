import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { compareColour, kmeans, type Box, type Pixels } from "./colour";

async function load(file: string): Promise<Pixels> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
const pair = async (id: string) => [await load(`public/samples/${id}-real.jpg`), await load(`public/samples/${id}-ai.jpg`)];

describe("kmeans", () => {
  it("finds two clear colours in a two-colour image", () => {
    const pts = [
      ...Array(60).fill({ mode: "lab", l: 30, a: 40, b: 20 }),
      ...Array(40).fill({ mode: "lab", l: 80, a: -10, b: 50 }),
    ];
    const c = kmeans(pts, 2);
    expect(c[0].weight).toBeCloseTo(0.6);
    expect(c[0].l).toBeCloseTo(30);
    expect(c[1].l).toBeCloseTo(80);
  });
});

describe("compareColour on real sample pairs (boxes from Gemini)", () => {
  it("flags the shirt dress shade shift", async () => {
    const [real, ai] = await pair("FD85azMooDE");
    const r = compareColour(real, [257, 227, 966, 799] as Box, ai, [214, 311, 751, 705] as Box);
    console.log("dress", r.deltaE, r.real.map((c) => c.hex), r.ai.map((c) => c.hex));
    expect(r.flagged).toBe(true);
  });

  it("does not flag the tiered kurti", async () => {
    const [real, ai] = await pair("e_Ha_TxDlG0");
    const r = compareColour(real, [75, 232, 920, 881] as Box, ai, [119, 275, 852, 818] as Box);
    console.log("kurti", r.deltaE, r.real.map((c) => c.hex), r.ai.map((c) => c.hex));
    expect(r.flagged).toBe(false);
  });
});
