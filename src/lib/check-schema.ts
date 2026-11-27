import { z } from "zod";

const box = z
  .array(z.number().int().min(0).max(1000))
  .length(4)
  .describe("[ymin, xmin, ymax, xmax] on a 0-1000 scale");

export const findingSchema = z.object({
  area: z.enum(["different_product", "colour", "print", "shape", "part", "texture"]),
  status: z.enum(["mismatch", "cannot_confirm"]),
  real_photo: z.string().describe("What the real photo shows"),
  ai_image: z.string().describe("What the AI image shows instead"),
  buyer_impact: z.string().describe("Why a buyer would notice, in one sentence"),
  confidence: z.enum(["low", "medium", "high"]),
});

export const claimSchema = z.object({
  text: z.string().describe("The claim as written in the caption"),
  type: z.enum(["visible", "needs_proof"]),
  status: z.enum(["supported", "contradicted", "cannot_tell", "claim_without_evidence"]),
  reason: z.string(),
});

export const checkResultSchema = z.object({
  real_description: z.string(),
  ai_description: z.string(),
  product_box_real: box,
  product_box_ai: box,
  findings: z.array(findingSchema),
  claims: z.array(claimSchema),
  missing: z.array(z.string()).describe("Details a buyer needs that the listing does not give"),
  corrected_text: z.string(),
  verdict: z.enum(["matches", "review_needed"]),
});

export type Finding = z.infer<typeof findingSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type CheckResult = z.infer<typeof checkResultSchema>;

export const checkResultJsonSchema = z.toJSONSchema(checkResultSchema);
