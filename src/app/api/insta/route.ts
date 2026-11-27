import { z } from "zod";
import { makeInstaPost } from "@/lib/insta";
import { aiLimiter, clientId, tooMany } from "@/lib/rate-limit";

export const maxDuration = 120;

const body = z.object({ approved: z.string().trim().min(3).max(2000), lang: z.enum(["en", "hi"]).default("en") });

export async function POST(request: Request) {
  if (!aiLimiter.allow(clientId(request))) return tooMany();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Approve the listing first." }, { status: 400 });
  try {
    return Response.json(await makeInstaPost(parsed.data.approved, parsed.data.lang));
  } catch (err) {
    console.error("insta failed", err);
    return Response.json({ error: "The AI is busy right now. Please try again in a minute." }, { status: 503 });
  }
}
