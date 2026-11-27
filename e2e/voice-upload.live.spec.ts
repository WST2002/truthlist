import { expect, test } from "@playwright/test";

test.skip(process.env.LIVE !== "1", "set LIVE=1 to run the live voice test");

test("an uploaded WhatsApp-style voice note is understood live", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  const voice = page.getByRole("region", { name: "Got a voice note from a customer?" });
  await voice.getByLabel("Upload a voice note").setInputFiles("public/samples/voice-note.mp3");
  await expect(voice.getByText("Customer said:")).toBeVisible({ timeout: 200_000 });
  await expect(voice.getByText("checked live just now")).toBeVisible();
  await expect(voice.locator("mark")).toContainText(/size/i);
});
