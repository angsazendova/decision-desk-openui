import { expect, test } from "@playwright/test";

const capture = process.env.CAPTURE_SCREENSHOTS === "1";

test("a live model streams a workspace, re-ranks locally and refines in place", async ({ page }) => {
  const errors: string[] = [];
  const failures: string[] = [];
  let modelCalls = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", (request) => { if (request.url().endsWith("/api/decision")) modelCalls++; });
  page.on("response", (response) => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });

  await page.goto("/");
  const generation = page.locator(".generation-state");
  await expect(page.getByRole("heading", { name: "Less chat. Better choices." })).toBeVisible();
  if (capture) await page.screenshot({ path: "docs/01-landing.png", animations: "disabled" });
  await page.getByRole("button", { name: "Jakarta vs Bali" }).click();
  await expect(generation).toHaveText(/Building workspace/);
  await expect(page.getByRole("region", { name: "Decision workspace" })).toBeVisible({ timeout: 120_000 });
  await expect(generation).toHaveText(/Ready to explore/, { timeout: 120_000 });
  await expect(page.getByRole("heading", { name: "Weighted ranking" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Option cards" }).locator("article")).toHaveCount(2);
  const baseline = await page.getByTestId("winner").innerText();
  expect(baseline).toMatch(/Jakarta|Bali/);
  if (capture) await page.screenshot({ path: "docs/02-live-workspace.png", animations: "disabled", fullPage: true });

  const criteria = page.getByRole("slider");
  const names = (await page.locator("thead th").allTextContents()).slice(1);
  const rows = await page.locator("tbody tr").evaluateAll((elements) => elements.map((row) =>
    Array.from(row.querySelectorAll("td")).map((cell) => Number(cell.textContent?.trim()))));
  const leaderIndex = names.indexOf(baseline);
  expect(leaderIndex).toBeGreaterThanOrEqual(0);
  const breakIndex = rows.findIndex((row) => row.some((score) => score > row[leaderIndex]));
  expect(breakIndex).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < rows.length; i++) await criteria.nth(i).press(i === breakIndex ? "End" : "Home");

  await expect(page.getByTestId("winner")).not.toHaveText(baseline);
  await expect(page.getByTestId("winner")).toHaveText(names[1 - leaderIndex]);
  expect(modelCalls).toBe(1);
  if (capture) await page.screenshot({ path: "docs/03-reweighted.png", animations: "disabled", fullPage: true });

  const framing = await page.locator(".workspace-title p").innerText();
  await page.getByLabel("Refine the decision").fill("I have video calls every morning, so account for backup internet and quiet workspaces.");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(generation).toHaveText(/Applying refinement/);
  await expect(page.getByRole("heading", { name: "Weighted ranking" })).toBeVisible();
  await expect(generation).toHaveText(/Refined · v2/, { timeout: 120_000 });
  await expect(page.locator(".workspace-title p")).not.toHaveText(framing);
  await expect(page.locator(".workspace-title p")).toHaveText(/video|internet|quiet|calls/i);
  await expect(criteria.nth(breakIndex)).toHaveValue("5");
  for (let i = 0; i < rows.length; i++) if (i !== breakIndex) await expect(criteria.nth(i)).toHaveValue("0");
  expect(modelCalls).toBe(2);
  if (capture) await page.screenshot({ path: "docs/04-refined.png", animations: "disabled", fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("winner")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  if (capture) await page.screenshot({ path: "docs/05-mobile.png", animations: "disabled", fullPage: true });
  await page.getByRole("button", { name: "New decision" }).click();
  await expect(page.getByLabel("What are you deciding?")).toBeFocused();
  expect(errors, "Chrome console and page errors").toEqual([]);
  expect(failures, "failed HTTP responses").toEqual([]);
  console.log(`Chrome: ${errors.length} console/page errors; ${modelCalls} inference requests (none for reweighting); desktop and 390px mobile verified.`);
});

test("the laptop example generates comparable options", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  await page.goto("/");
  await page.getByRole("button", { name: "Laptop for ML" }).click();
  const ready = page.locator(".generation-state").filter({ hasText: "Ready to explore" });
  const alert = page.getByRole("alert");
  await expect(ready.or(alert)).toBeVisible({ timeout: 120_000 });
  if (await alert.isVisible()) throw new Error(await alert.innerText());
  await expect(page.getByRole("heading", { name: "Weighted ranking" })).toBeVisible();
  const options = page.getByRole("region", { name: "Option cards" }).locator("article");
  expect([2, 3]).toContain(await options.count());
  await expect(page.getByTestId("winner")).not.toHaveText("No lead yet");
  expect(errors).toEqual([]);
  if (capture) await page.screenshot({ path: "docs/06-laptop.png", animations: "disabled", fullPage: true });
  console.log(`Chrome laptop example: ${await options.count()} options; ${errors.length} console/page errors.`);
});
