import { t, type Key, type Lang } from "./i18n";
import type { Issue } from "./report";

const AREA_KEY: Record<string, Key> = {
  different_product: "titleDifferent",
  colour: "titleColour",
  print: "titlePrint",
  shape: "titleShape",
  part: "titlePart",
  texture: "titleTexture",
};

/** Title and detail of an issue in the chosen language. Details written by Gemini stay as written. */
export function issueText(issue: Issue, lang: Lang): { title: string; detail: string } {
  if (lang === "en") return { title: issue.title, detail: issue.detail };
  if (issue.source === "colour" && issue.shades) {
    return { title: t(lang, "titleShade"), detail: t(lang, "shadeDetail", { real: issue.shades.real, ai: issue.shades.ai, d: issue.shades.deltaE }) };
  }
  if (issue.source === "image") return { title: t(lang, AREA_KEY[issue.area ?? ""] ?? "titleProduct"), detail: issue.detail };
  if (issue.source === "claim" && issue.claimText) {
    const key: Key = issue.status === "mismatch" ? "titleContradicted" : issue.status === "cannot_confirm" ? "titleNotVisible" : "titleNoProof";
    return { title: t(lang, key, { c: issue.claimText }), detail: issue.detail };
  }
  return { title: t(lang, "titleMissing"), detail: issue.detail };
}
