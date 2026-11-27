import type { Pixels } from "./colour";

export type PreparedImage = { url: string; mimeType: "image/jpeg"; data: string; pixels: Pixels };

const MAX_SIDE = 1024;

async function toBitmap(source: Blob): Promise<ImageBitmap> {
  // "from-image" applies the phone's EXIF rotation so the model sees the photo upright.
  return createImageBitmap(source, { imageOrientation: "from-image" });
}

/** Resizes in the browser (keeps the request small) and returns base64 JPEG plus raw pixels for the shade check. */
export async function prepareImage(source: Blob): Promise<PreparedImage> {
  if (/heic|heif/i.test(source.type)) {
    throw new Error("This photo is in HEIC format. Please choose a JPG or PNG photo.");
  }
  const bitmap = await toBitmap(source);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Your browser could not read this photo. Please try another browser.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const url = canvas.toDataURL("image/jpeg", 0.82);
  const pixels = { data: ctx.getImageData(0, 0, width, height).data, width, height };
  return { url, mimeType: "image/jpeg", data: url.split(",")[1], pixels };
}

export async function prepareFromUrl(url: string): Promise<PreparedImage> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  return prepareImage(await res.blob());
}

/** Square crop from the middle of a product box (0-1000 scale), used as visual evidence. */
export function cropBox(img: PreparedImage, box: [number, number, number, number], size = 220): string {
  const [y0, x0, y1, x1] = box;
  const w = ((x1 - x0) / 1000) * img.pixels.width;
  const h = ((y1 - y0) / 1000) * img.pixels.height;
  const side = Math.max(8, Math.min(w, h) * 0.45);
  const cx = ((x0 + x1) / 2000) * img.pixels.width;
  const cy = ((y0 + y1) / 2000) * img.pixels.height;
  const src = document.createElement("canvas");
  src.width = img.pixels.width;
  src.height = img.pixels.height;
  src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(img.pixels.data), img.pixels.width, img.pixels.height), 0, 0);
  const out = document.createElement("canvas");
  out.width = size;
  out.height = size;
  out.getContext("2d")!.drawImage(src, cx - side / 2, cy - side / 2, side, side, 0, 0, size, size);
  return out.toDataURL("image/jpeg", 0.85);
}

/** Small square preview (cover crop) for the recent-checks list. */
export function thumbnail(img: PreparedImage, size = 96): string {
  const src = document.createElement("canvas");
  src.width = img.pixels.width;
  src.height = img.pixels.height;
  src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(img.pixels.data), img.pixels.width, img.pixels.height), 0, 0);
  const side = Math.min(img.pixels.width, img.pixels.height);
  const out = document.createElement("canvas");
  out.width = size;
  out.height = size;
  out.getContext("2d")!.drawImage(src, (img.pixels.width - side) / 2, 0, side, side, 0, 0, size, size);
  return out.toDataURL("image/jpeg", 0.7);
}
