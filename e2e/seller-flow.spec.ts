import { expect, test } from "@playwright/test";

test("a seller checks the shirt dress sample, decides every item, approves and reads the customer messages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();

  await expect(page.getByRole("heading", { name: "This listing needs a look before it goes live" })).toBeVisible();
  await expect(page.getByText("Shade looks different")).toBeVisible();
  await expect(page.getByAltText("Fabric in the real photo")).toBeVisible();
  await expect(page.getByText(/"Pure cotton" has no proof yet/)).toBeVisible();
  await expect(page.getByText(/looks grey-green; the AI image shows it as dusty blue/)).toBeVisible();
  await expect(page.getByText(/saved result of a real check \(sample\)/)).toBeVisible();
  await expect(page.getByLabel("After (you can edit)")).toHaveValue(/^Grey-green shirt dress/);

  const approve = page.getByRole("button", { name: "Approve listing" });
  await expect(approve).toBeDisabled();
  const groups = page.getByRole("group", { name: /Decision for/ });
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "Fix it" }).click();
  await expect(approve).toBeEnabled();
  await approve.click();
  const done = page.getByRole("status");
  await expect(done).toContainText("Approved by you");
  await expect(done).toContainText(/Pure cotton. is no longer in your listing/);
  await expect(done).toContainText("Every flagged claim is fixed");
  await expect(page.getByRole("button", { name: "Copy for Instagram / WhatsApp" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=Grey-green/);
  await page.getByRole("button", { name: "Make post image" }).click();
  await expect(page.getByAltText(/Square Instagram post/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Download post image" })).toHaveAttribute("download", "truthlist-post.png");

  await page.getByRole("button", { name: "Group the messages" }).click();
  await expect(page.getByText("15 messages in 5 groups")).toBeVisible();
  await expect(page.getByText("Likely linked to your line:").first()).toBeVisible();
  const reply = page.getByRole("link", { name: "Reply on WhatsApp" }).first();
  await expect(reply).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=.+/);
});

test("keeping an unproven claim is reported honestly after approval", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  const groups = page.getByRole("group", { name: /Decision for/ });
  await expect(groups.first()).toBeVisible();
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "Keep as is" }).click();
  await expect(page.getByLabel("After (you can edit)")).toHaveValue(/^Blue shirt dress.*Pure cotton\. True to size\. Perfect for summer\.$/);
  await page.getByRole("button", { name: "Approve listing" }).click();
  await expect(page.getByRole("status")).toContainText(/True to size. is still in your listing without proof/);
  await expect(page.getByRole("status")).toContainText("Flagged claims kept by your choice: 3.");
});

test("the tiered kurti sample shows no shade change", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tiered kurti/ }).click();
  await expect(page.getByText(/"short sleeves" does not match the photo/)).toBeVisible();
  await expect(page.getByText("Shade looks different")).toHaveCount(0);
  await expect(page.getByText(/^1 thing to check · shade distance/)).toBeVisible();
});

test("checking without photos asks for them", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Check this listing" }).click();
  await expect(page.getByText(/Add the real photo, the AI image and the listing caption/)).toBeVisible();
});

test("a checked and approved listing shows up in recent checks after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  const groups = page.getByRole("group", { name: /Decision for/ });
  await expect(groups.first()).toBeVisible();
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "Fix it" }).click();
  await page.getByRole("button", { name: "Approve listing" }).click();
  await page.reload();
  const recent = page.getByRole("region", { name: "Your recent checks" });
  await expect(recent).toContainText("Pure cotton shirt dress");
  await expect(recent).toContainText("approved");
  await expect(recent.getByRole("button", { name: "Copy text" })).toBeVisible();
  await recent.getByRole("button", { name: "Clear" }).click();
  await expect(recent).toHaveCount(0);
});

test("the language dropdown switches to Hinglish and is remembered", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Language").selectOption("hi");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("asli product se milti hai");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  await expect(page.getByText("Rang alag dikh raha hai")).toBeVisible();
  await expect(page.getByText(/“Pure cotton” ka abhi saboot nahi/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Bhasha")).toHaveValue("hi");
  await page.getByLabel("Bhasha").selectOption("en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("checks that it matches the product");
});

test("a customer's voice note is linked to the listing line with a reply to send", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  await page.getByRole("button", { name: "Try a sample voice note" }).click();
  const voice = page.getByRole("region", { name: "Got a voice note from a customer?" });
  await expect(voice.getByText("Customer said:")).toBeVisible();
  await expect(voice.getByText("Likely linked to your line:")).toBeVisible();
  await expect(voice.locator("mark")).toContainText("True to size");
  await expect(voice.getByRole("link", { name: "Reply on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
  await expect(voice.getByRole("button", { name: /Listen to the reply/ })).toBeVisible();
});

test("the savings example uses the seller's own numbers", async ({ page }) => {
  await page.goto("/");
  const calc = page.getByRole("region", { name: "What could this save you?" });
  await expect(calc).toContainText("you save about ₹1,683 a month");
  await calc.getByLabel("Orders").fill("300");
  await expect(calc).toContainText("you save about ₹5,049 a month");
});

test("a seller can go back from a result to the samples, with the buttons and with the phone Back button", async ({ page }) => {
  await page.goto("/");
  const samples = page.getByRole("heading", { name: "Try a sample listing" });
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  await expect(page.getByRole("heading", { name: "This listing needs a look before it goes live" })).toBeVisible();
  await expect(page).toHaveURL(/#result$/);

  await page.getByRole("button", { name: "← Back to samples" }).first().click();
  await expect(samples).toBeInViewport();

  await page.getByRole("button", { name: /Tiered kurti/ }).click();
  await expect(page.getByText(/"short sleeves" does not match the photo/)).toBeVisible();
  await page.goBack();
  await expect(samples).toBeInViewport();
  await expect(page).toHaveURL(/truthlist|localhost|127\.0\.0\.1/);

  await page.getByRole("button", { name: "↑ Back to top" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "↑ Back to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
});

test("a file that is not a photo gets a plain message, not a browser error", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("label")
    .filter({ hasText: "Real photo of the product" })
    .locator("input[type=file]")
    .setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 not a photo") });
  await expect(page.getByText("That file is not a photo. Please pick a JPG, PNG or WebP image.")).toBeVisible();
});

test("a seller without internet gets a plain message, not 'Failed to fetch'", async ({ page, context }) => {
  await page.goto("/");
  const real = page.locator("label").filter({ hasText: "Real photo of the product" }).locator("input[type=file]");
  const ai = page.locator("label").filter({ hasText: "AI store image" }).locator("input[type=file]");
  await real.setInputFiles("public/samples/FD85azMooDE-real.jpg");
  await ai.setInputFiles("public/samples/FD85azMooDE-ai.jpg");
  await page.getByLabel("Listing caption").fill("Pure cotton shirt dress.");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Check this listing" }).click();
  await expect(page.getByText("No internet connection. Check your connection and try again.")).toBeVisible();
  await context.setOffline(false);
});

test("the caption stops at the length the check accepts and shows a counter", async ({ page }) => {
  await page.goto("/");
  const caption = page.getByLabel("Listing caption");
  await caption.fill("a".repeat(2500));
  await expect(caption).toHaveValue("a".repeat(2000));
  await expect(page.getByText("2000/2000")).toBeVisible();
});
