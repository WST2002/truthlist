import { converter, differenceCiede2000, type Lab } from "culori";

export type Box = [number, number, number, number];
export type Pixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
export type Cluster = { l: number; a: number; b: number; weight: number; hex: string };
export type ColourCheck = { deltaE: number; real: Cluster[]; ai: Cluster[]; flagged: boolean };

// CIEDE2000 on product pixels. Calibrated on our test set: changed shades 9-16, unchanged 3-5 (with Gemini product boxes).
export const SHADE_FLAG_THRESHOLD = 8;

const toLab = converter("lab");
const toRgb = converter("rgb");
const toLch = converter("lch");
const de2000 = differenceCiede2000();

function isSkin(r: number, g: number, b: number): boolean {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cr = (r - y) * 0.713 + 128;
  const cb = (b - y) * 0.564 + 128;
  const max = Math.max(r, g, b);
  const sat = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
  return cr > 135 && cr < 175 && cb > 85 && cb < 130 && sat > 0.16;
}

/** Product pixels inside the box (0-1000 scale), minus skin-like pixels, as Lab values. */
export function productLab(px: Pixels, box: Box, step = 2): Lab[] {
  const [y0, x0, y1, x1] = box;
  const top = Math.floor((y0 / 1000) * px.height);
  const bottom = Math.ceil((y1 / 1000) * px.height);
  const left = Math.floor((x0 / 1000) * px.width);
  const right = Math.ceil((x1 / 1000) * px.width);
  // Keep the middle of the box: the edges hold most of the background.
  const padY = Math.round((bottom - top) * 0.12);
  const padX = Math.round((right - left) * 0.18);
  const out: Lab[] = [];
  for (let y = top + padY; y < bottom - padY; y += step) {
    for (let x = left + padX; x < right - padX; x += step) {
      const i = (y * px.width + x) * 4;
      const r = px.data[i], g = px.data[i + 1], b = px.data[i + 2];
      if (isSkin(r, g, b)) continue;
      out.push(toLab({ mode: "rgb", r: r / 255, g: g / 255, b: b / 255 }));
    }
  }
  return out;
}

/** k-means in Lab with deterministic seeding (spread over lightness). */
export function kmeans(points: Lab[], k = 3, iterations = 20): Cluster[] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((p, q) => p.l - q.l);
  let centres = Array.from({ length: k }, (_, j) => ({ ...sorted[Math.floor(((j + 0.5) / k) * sorted.length)] }));
  let counts = new Array(k).fill(0);
  for (let it = 0; it < iterations; it++) {
    const sums = centres.map(() => ({ l: 0, a: 0, b: 0 }));
    counts = new Array(k).fill(0);
    for (const p of points) {
      let best = 0, bestD = Infinity;
      centres.forEach((c, j) => {
        const d = (p.l - c.l) ** 2 + ((p.a ?? 0) - (c.a ?? 0)) ** 2 + ((p.b ?? 0) - (c.b ?? 0)) ** 2;
        if (d < bestD) { bestD = d; best = j; }
      });
      sums[best].l += p.l; sums[best].a += p.a ?? 0; sums[best].b += p.b ?? 0; counts[best]++;
    }
    centres = centres.map((c, j) => (counts[j] ? { mode: "lab" as const, l: sums[j].l / counts[j], a: sums[j].a / counts[j], b: sums[j].b / counts[j] } : c));
  }
  return centres.map((c, j) => {
    const rgb = toRgb(c);
    const hex = "#" + [rgb.r, rgb.g, rgb.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("");
    return { l: c.l, a: c.a ?? 0, b: c.b ?? 0, weight: counts[j] / points.length, hex };
  }).sort((p, q) => q.weight - p.weight);
}

/** Weighted colour distance between matched clusters (greedy nearest match), CIEDE2000. */
export function clusterDistance(real: Cluster[], ai: Cluster[]): number {
  const free = [...ai];
  let total = 0, weight = 0;
  for (const r of real) {
    if (!free.length) break;
    let bi = 0, bd = Infinity;
    free.forEach((a, i) => {
      const d = de2000({ mode: "lab", l: r.l, a: r.a, b: r.b }, { mode: "lab", l: a.l, a: a.a, b: a.b });
      if (d < bd) { bd = d; bi = i; }
    });
    const w = (r.weight + free[bi].weight) / 2;
    total += bd * w; weight += w;
    free.splice(bi, 1);
  }
  return weight ? total / weight : 0;
}

export function compareColour(real: Pixels, realBox: Box, ai: Pixels, aiBox: Box, threshold = SHADE_FLAG_THRESHOLD): ColourCheck {
  const r = kmeans(productLab(real, realBox));
  const a = kmeans(productLab(ai, aiBox));
  const deltaE = Math.round(clusterDistance(r, a) * 10) / 10;
  return { deltaE, real: r, ai: a, flagged: deltaE >= threshold };
}

const HUES: [number, string][] = [
  [20, "red"], [50, "orange"], [95, "yellow"], [160, "green"], [200, "teal"], [295, "blue"], [335, "purple"], [355, "pink"], [360, "red"],
];

/** Plain shade name for a colour, e.g. "grey-green", "dusty blue", "deep navy blue". */
export function shadeName(hex: string): string {
  const c = toLch(hex);
  if (!c) return hex;
  const l = c.l ?? 0;
  const chroma = c.c ?? 0;
  const hue = ((c.h ?? 0) + 360) % 360;
  const family = HUES.find(([max]) => hue < max)?.[1] ?? "red";
  if (family === "blue" && l < 35 && chroma >= 10) return "navy blue";
  const tone = l < 25 ? "deep " : l > 80 ? "light " : "";
  if (chroma < 3) return `${tone}grey`.trim();
  if (chroma < 10) return `${tone}grey-${family}`.trim();
  if (chroma < 22) return `${tone}dusty ${family}`.trim();
  return `${tone}${family}`.trim();
}

/** Shade names for the real and AI colours; when both get the same name, says how the AI shade differs. */
export function shadePair(realHex: string, aiHex: string): { real: string; ai: string } {
  const real = shadeName(realHex);
  const ai = shadeName(aiHex);
  if (real !== ai) return { real, ai };
  const r = toLch(realHex);
  const a = toLch(aiHex);
  const dl = (a?.l ?? 0) - (r?.l ?? 0);
  const dc = (a?.c ?? 0) - (r?.c ?? 0);
  if (Math.abs(dl) >= Math.abs(dc)) return { real, ai: `${dl > 0 ? "lighter" : "darker"} ${ai}` };
  return { real, ai: `${dc > 0 ? "brighter" : "more muted"} ${ai}` };
}
