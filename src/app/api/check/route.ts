import { z } from "zod";
import { runCheck } from "@/lib/gemini";
import { aiLimiter, clientId, tooMany } from "@/lib/rate-limit";

export const maxDuration = 240;

const image = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  data: z.string().min(100).max(4_000_000),
});

const body = z.object({
  real: image,
  ai: image,
  caption: z.string().trim().min(3).max(2000),
  sellerFacts: z.string().max(1000).default(""),
});

export async function POST(request: Request) {
  if (!aiLimiter.allow(clientId(request))) return tooMany();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Please add both photos and the listing caption." }, { status: 400 });
  }
  const { real, ai, caption, sellerFacts } = parsed.data;
  try {
    const outcome = await runCheck(real, ai, { caption, sellerFacts });
    return Response.json(outcome);
  } catch (err) {
    console.error("check failed", err);
    return Response.json(
      { error: "The AI check is busy right now. Please try again in a minute, or try a sample listing." },
      { status: 503 },
    );
  }
}
