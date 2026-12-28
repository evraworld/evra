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
  await page.getByRole("button", { name: /I make content/ }).click();
  await page.getByRole("button", { name: "Type my numbers instead" }).click();
  await page.getByLabel("Username").fill(`kit_${id}`);
  await page.getByLabel("Followers").fill("2500");
  await next.click();
  await page.getByLabel("Your name").fill("Test Creator");
  await expect(page.getByLabel("Your EVRA link")).toHaveValue(`kit_${id}`);
  await expect(page.getByText("This link is yours")).toBeVisible();
  await page.getByRole("radio", { name: "Evie, mint" }).check();
  await next.click();
  await page.getByRole("checkbox", { name: "Beauty" }).check();
  await next.click();
  await page.getByLabel("Lowest price in US dollars").fill("100");
  await next.click();
  await expect(page.getByRole("heading", { name: "Here's your kit" })).toBeVisible();
  await expect(page.locator(".ev-error:not(:empty)")).toHaveCount(0);
  await page.getByLabel("Headline").fill("Test headline");
  await page.getByLabel("Bio").fill("Test bio");
  await page.getByRole("checkbox", { name: /I'm 18 or older/ }).check();
  await page.getByRole("button", { name: "Publish my kit" }).click();
  await expect(page.getByText("Your kit is live")).toBeVisible();
});
