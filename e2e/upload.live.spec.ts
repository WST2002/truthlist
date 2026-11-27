import { expect, test } from "@playwright/test";

// Calls Gemini on the live site, so it only runs with LIVE=1.
test.skip(process.env.LIVE !== "1", "set LIVE=1 to run the live upload test");

test("a seller uploads their own photos and caption and gets a real check", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/");
  await page.getByLabel(/Real photo of the product/).setInputFiles("e2e/fixtures/cushion-real.jpg");
  await page.getByLabel(/AI store image/).setInputFiles("e2e/fixtures/cushion-ai.png");
  await page.getByLabel("Listing caption").fill("Handwoven striped cotton cushion cover in pink and royal blue. 16 x 16 inch, true to colour.");
  await page.getByRole("button", { name: "Check this listing" }).click();
  await expect(page.getByText(/s · a close look can take up to a minute/)).toBeVisible();
  await expect(page.locator("#result")).toBeVisible({ timeout: 280_000 });
  await expect(page.locator("#result")).toContainText("checked live just now");
  await expect(page.getByRole("group", { name: /Decision for/ }).first()).toBeVisible();
});
