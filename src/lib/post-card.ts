import type { PreparedImage } from "./image-client";

export type PostCardInput = {
  photo: PreparedImage;
  text: string;
  shade: { name: string; hex: string } | null;
  badge: string;
  footer: string;
};

const SIZE = 1080;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, "") + "…";
  }
  return lines;
}

/** Square Instagram post: the seller's real photo with a "real photo" badge, the true shade and the approved text. */
export function drawPostCard(input: PostCardInput): string {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#faf7f0";
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Real photo, cover-cropped into the top area.
  const src = document.createElement("canvas");
  src.width = input.photo.pixels.width;
  src.height = input.photo.pixels.height;
  src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(input.photo.pixels.data), src.width, src.height), 0, 0);
  const areaH = 760;
  const scale = Math.max(SIZE / src.width, areaH / src.height);
  const w = src.width * scale, h = src.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, SIZE, areaH);
  ctx.clip();
  ctx.drawImage(src, (SIZE - w) / 2, Math.min(0, (areaH - h) * 0.25), w, h);
  ctx.restore();

  // Badge.
  ctx.font = "600 34px Inter, Arial, sans-serif";
  const bw = ctx.measureText(input.badge).width + 64;
  ctx.fillStyle = "rgba(14,124,102,0.95)";
  ctx.beginPath();
  ctx.roundRect(36, 36, bw, 64, 32);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(`✓ ${input.badge}`, 58, 80);

  // Text panel.
  ctx.fillStyle = "#1c1917";
  ctx.font = "600 40px Inter, Arial, sans-serif";
  const lines = wrap(ctx, input.text, SIZE - 120 - (input.shade ? 160 : 0), 3);
  lines.forEach((l, i) => ctx.fillText(l, 60, areaH + 80 + i * 52));

  if (input.shade) {
    ctx.fillStyle = input.shade.hex;
    ctx.beginPath();
    ctx.roundRect(SIZE - 170, areaH + 40, 110, 110, 20);
    ctx.fill();
    ctx.strokeStyle = "#e7e1d6";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#6b6560";
    ctx.font = "500 24px Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(input.shade.name, SIZE - 115, areaH + 182);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = "#6b6560";
  ctx.font = "400 24px Inter, Arial, sans-serif";
  ctx.fillText(input.footer, 60, SIZE - 36);
  return canvas.toDataURL("image/png");
}
