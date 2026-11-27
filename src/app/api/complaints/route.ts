import { z } from "zod";
import { groupComplaints } from "@/lib/complaints";
import { aiLimiter, clientId, tooMany } from "@/lib/rate-limit";

export const maxDuration = 240;

const body = z.object({
  listing: z.string().trim().min(3).max(2000),
  messages: z.array(z.string().trim().min(1).max(500)).min(1).max(50),
});

export async function POST(request: Request) {
  if (!aiLimiter.allow(clientId(request))) return tooMany();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Add the listing text and at least one customer message." }, { status: 400 });
  }
  try {
    return Response.json(await groupComplaints(parsed.data.listing, parsed.data.messages));
  } catch (err) {
    console.error("complaints failed", err);
    return Response.json({ error: "The AI is busy right now. Please try again in a minute." }, { status: 503 });
  }
}
