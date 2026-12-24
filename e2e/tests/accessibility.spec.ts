import { expect, test } from "@playwright/test";
import { BRAND_EMAIL, SARA, audit, newCreator, sendOffer, signIn, uniq } from "../helpers/app";

test("/signin", async ({ page }) => {
  await page.goto("/signin");
  await expect(page.getByRole("heading", { name: "Sign in to EVRA" })).toBeVisible();
  await audit(page);
});

test("/privacy (from /signin, signed out)", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await audit(page);
});

test("/onboarding (signed in, new account)", async ({ page }) => {
  await signIn(page.request, `e2e-a11y-${uniq()}@demo.evra.world`);
  await page.goto("/onboarding");
  await expect(page.getByText("What brings you to EVRA?")).toBeVisible();
  await audit(page);
});

test("/home (brand)", async ({ page }) => {
  await signIn(page.request, BRAND_EMAIL);
  await page.goto("/home");
  await expect(page.locator("main")).toBeVisible();
  await audit(page);
});

test("/home (creator)", async ({ page }) => {
  await signIn(page.request, `${SARA}@demo.evra.world`);
  await page.goto("/home");
  await expect(page.locator("main")).toBeVisible();
  await audit(page);
});

test("Deal Room (brand, new offer)", async ({ page, browser, baseURL }) => {
  const creatorCtx = await browser.newContext({ baseURL });
  const creator = await newCreator(creatorCtx.request);
  await creatorCtx.close();
  await signIn(page.request, BRAND_EMAIL);
  await sendOffer(page, creator.handle);
  await expect(page.getByRole("button", { name: "Approve these terms" })).toBeVisible();
  await audit(page);
});

test("/@sara.creates (public kit)", async ({ page }) => {
  await page.goto(`/@${SARA}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await audit(page);
});

test("/recover", async ({ page }) => {
  await page.goto("/recover");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await audit(page);
});
