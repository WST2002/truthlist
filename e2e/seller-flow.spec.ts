import { expect, test } from "@playwright/test";

test("a seller checks the shirt dress sample, decides every item, approves and reads the customer messages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();

  await expect(page.getByRole("heading", { name: "This listing needs a look before it goes live" })).toBeVisible();
  await expect(page.getByText("Shade looks different")).toBeVisible();
  await expect(page.getByAltText("Fabric in the real photo")).toBeVisible();
  await expect(page.getByText(/"Pure cotton" has no proof yet/)).toBeVisible();

  const approve = page.getByRole("button", { name: "Approve listing" });
  await expect(approve).toBeDisabled();
  const groups = page.getByRole("group", { name: /Decision for/ });
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "accept" }).click();
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(page.getByRole("status")).toContainText("Approved by you");

  await page.getByRole("button", { name: "Group the messages" }).click();
  await expect(page.getByText("15 messages in 5 groups")).toBeVisible();
  await expect(page.getByText("Likely linked to your line:").first()).toBeVisible();
});

test("the tiered kurti sample shows no shade change", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tiered kurti/ }).click();
  await expect(page.getByText(/"short sleeves" does not match the photo/)).toBeVisible();
  await expect(page.getByText("Shade looks different")).toHaveCount(0);
});

test("checking without photos asks for them", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Check this listing" }).click();
  await expect(page.getByText(/Add the real photo, the AI image and the listing caption/)).toBeVisible();
});
