import { expect, test } from "@playwright/test";
import sharp from "sharp";

test.skip(process.env.LIVE !== "1", "set LIVE=1 to run the live upload test");

test("a very large phone photo is resized in the browser and checked without errors", async ({ page }) => {
  test.setTimeout(300_000);
  const big = test.info().outputPath("big-real.jpg");
  await sharp("e2e/fixtures/cushion-real.jpg").resize({ width: 6000 }).jpeg({ quality: 97 }).toFile(big);
  await page.goto("/");
  await page.getByLabel(/Real photo of the product/).setInputFiles(big);
  await page.getByLabel(/AI store image/).setInputFiles("e2e/fixtures/cushion-ai.png");
  await page.getByLabel("Listing caption").fill("Striped cotton cushion cover, pink and blue.");
  const req = page.waitForRequest((r) => r.url().endsWith("/api/check"));
  await page.getByRole("button", { name: "Check this listing" }).click();
  const body = (await req).postData() ?? "";
  expect(body.length).toBeLessThan(4_000_000);
  await expect(page.locator("#result")).toBeVisible({ timeout: 280_000 });
});
