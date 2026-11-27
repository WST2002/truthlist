import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the start page has no accessibility violations", async ({ page }) => {
  await page.goto("/");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test("the result page has no accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  await page.getByRole("button", { name: "Group the messages" }).click();
  await expect(page.getByText("15 messages in 5 groups")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
});

test("the voice note result and the Instagram kit have no accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Shirt dress/ }).click();
  const groups = page.getByRole("group", { name: /Decision for/ });
  await expect(groups.first()).toBeVisible();
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "Fix it" }).click();
  await page.getByRole("button", { name: "Approve listing" }).click();
  await page.getByRole("button", { name: "Make post image" }).click();
  await page.getByRole("button", { name: "Try a sample voice note" }).click();
  await expect(page.getByText("Customer said:")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
});
