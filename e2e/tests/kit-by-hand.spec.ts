import { expect, test } from "@playwright/test";
import { signIn, uniq } from "../helpers/app";

test("a creator can write their own kit when the assistant is off", async ({ page }) => {
  const id = uniq();
  await signIn(page.request, `kit${id}@demo.evra.world`);
  await page.route("**/api/onboarding", async (route) => {
    if (route.request().postDataJSON()?.action === "kit-draft") return route.fulfill({ status: 503, json: { error: "The assistant isn't available right now." } });
    return route.continue();
  });
  await page.goto("/onboarding");
  const next = page.getByRole("button", { name: "Continue" });
  await page.getByRole("radio", { name: /I make content/ }).check();
  await next.click();
  await page.getByLabel("Your name").fill("Test Creator");
  await page.getByLabel("Your EVRA link").fill(`kit_${id}`);
  await page.getByRole("checkbox", { name: /I'm 18 or older/ }).check();
  await expect(page.getByText(`${new URL(page.url()).host}/@kit_${id}`)).toBeVisible();
  await next.click();
  await page.getByLabel("Username").fill(`kit_${id}`);
  await page.getByLabel("Followers").fill("2500");
  await next.click();
  await page.getByRole("checkbox", { name: "Beauty" }).check();
  await page.getByLabel("Your minimum for one Reel (USD)").fill("100");
  await next.click();
  await next.click();
  await expect(page.getByText("Write a headline and a short bio.", { exact: false })).toBeVisible();
  await expect(page.getByText("We drafted this", { exact: false })).toHaveCount(0);
  await expect(page.locator(".ev-error:not(:empty)")).toHaveCount(0);
  await page.getByLabel("Headline").fill("Test headline");
  await page.getByLabel("Bio").fill("Test bio");
  await page.getByRole("button", { name: "Publish my kit" }).click();
  await expect(page.getByText("Your kit is live")).toBeVisible();
});
