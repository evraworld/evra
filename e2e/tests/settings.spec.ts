import { expect, test } from "@playwright/test";
import { audit, newCreator, signIn, uniq } from "../helpers/app";

// A 1x1 PNG is enough: the page crops and shrinks whatever it's given.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

test("a creator changes their picture, adds an account and a price", async ({ page }) => {
  const c = await newCreator(page.request);
  await page.goto("/me?s=profile");
  await audit(page);
  await page.getByLabel("Upload a photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("Saved")).toBeVisible();
  await page.goto(`/@${c.handle}`);
  const photo = page.locator(".ev-avatar--lg img");
  await expect(photo).toHaveAttribute("src", /^\/api\/avatar\//);
  expect((await page.request.get((await photo.getAttribute("src"))!)).headers()["content-type"]).toBe("image/jpeg");

  await page.goto("/me?s=accounts");
  await audit(page);
  await page.getByLabel("Platform").selectOption("tiktok");
  await page.getByLabel("Username").fill(c.handle);
  await page.getByLabel("Followers").fill("4200");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("4.2K followers")).toBeVisible();

  await page.goto("/me?s=rates");
  await audit(page);
  await page.getByText("Add a price").click();
  await page.getByLabel("What brands get").last().fill("Launch post");
  await page.getByLabel("Price (USD)").last().fill("75");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Launch post")).toBeVisible();
});

test("the account menu holds language, text size and sign out, and nothing overflows on a small phone", async ({ page }) => {
  await newCreator(page.request);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/home", "/me", "/me?s=profile", "/me?s=accounts", "/me?s=rates", "/me?s=rules", "/me?s=manager", "/me?s=security", "/deals", "/opportunities"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: "Your account" }).click();
  await audit(page);
  await page.getByLabel("Language").selectOption("ar");
  await expect(page.locator(".evra-app")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.waitForURL("**/");
});

test("a brand signs up without a website", async ({ page }) => {
  const id = uniq();
  await signIn(page.request, `brand${id}@demo.evra.world`);
  await page.goto("/onboarding");
  await page.getByRole("button", { name: /I work with creators/ }).click();
  await page.getByRole("button", { name: "I don't have one" }).click();
  await page.getByLabel("Brand name").fill(`Brand ${id}`);
  await page.getByLabel("Your name").fill("Test Buyer");
  await page.getByRole("checkbox", { name: /I'm 18 or older/ }).check();
  await audit(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL("**/home");
});
