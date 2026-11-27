import { z } from "zod";
import { aiLimiter, clientId, tooMany } from "@/lib/rate-limit";
import { understandMessage } from "@/lib/voice";

export const maxDuration = 240;

const body = z.object({
  listing: z.string().trim().min(3).max(2000),
  audio: z.object({
    mimeType: z.string().regex(/^audio\/[\w.+-]+$/),
    data: z.string().min(100).max(4_000_000),
  }),
});

export async function POST(request: Request) {
  if (!aiLimiter.allow(clientId(request))) return tooMany();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Please record or choose a voice note under one minute." }, { status: 400 });
  }
  const { listing, audio } = parsed.data;
  try {
    return Response.json(await understandMessage(listing, { audio: { mimeType: audio.mimeType.split(";")[0], data: audio.data } }));
  } catch (err) {
    console.error("voice failed", err);
    return Response.json({ error: "The AI is busy right now. Please try again in a minute." }, { status: 503 });
  }
}
