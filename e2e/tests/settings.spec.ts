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
  const add = page.locator("form", { hasText: "Add an account" });
  await add.getByLabel("Platform").selectOption("tiktok");
  await add.getByLabel("Followers").fill("4200");
  await add.getByLabel("Username").fill("not a name");
  await add.getByRole("button", { name: "Save account" }).click();
  await expect(add.getByRole("alert")).toContainText("doesn't look like a username");
  await add.getByLabel("Username").fill(`${c.handle}_typo`);
  await add.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("4.2K followers")).toBeVisible();

  const tiktok = page.locator(".ev-sheet", { hasText: `@${c.handle}_typo` });
  await tiktok.getByText("Edit TikTok").click();
  await audit(page);
  await tiktok.getByLabel("Username").fill(`https://www.tiktok.com/@${c.handle}`);
  await tiktok.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText(`@${c.handle}_typo`)).toHaveCount(0);

  // A mistyped Instagram name is often a real stranger, so it's shown before anything is saved.
  await page.route("**/api/onboarding", (r) => r.fulfill({ json: { handle: "stranger", followers: 98_765, displayName: "A Stranger", proof: { followers: 98_765, avgViews: 0, engagementBps: 0, at: Date.now(), sig: "x" } } }));
  const insta = page.locator("details", { hasText: "Edit Instagram" });
  await insta.getByText("Edit Instagram").click();
  await insta.getByLabel("Username").fill("stranger");
  await insta.getByRole("button", { name: "Find my profile" }).click();
  await expect(insta.getByText("Is this you?")).toBeVisible();
  await audit(page);
  await insta.getByRole("button", { name: "Not me, change it" }).click();
  await expect(insta.getByLabel("Username")).toHaveValue("stranger");
  await page.unroute("**/api/onboarding");

  page.once("dialog", (d) => d.accept());
  await page.locator("details", { hasText: "Edit TikTok" }).getByRole("button", { name: "Remove account" }).click();
  await expect(page.getByText("4.2K followers")).toHaveCount(0);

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
