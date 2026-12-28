import { expect, test } from "@playwright/test";
import { appError, codeIn, nextMessage, seenIds, uniq } from "../helpers/app";

test("a new creator signs up, onboards with a Claude-drafted kit and the kit is public", async ({ page, browser, baseURL }) => {
  test.setTimeout(4 * 60_000);
  const id = uniq();
  const email = `e2e-${id}@demo.evra.world`;
  const handle = `e2e_${id}`;
  const name = `E2E Signup ${id}`;
  const next = page.getByRole("button", { name: "Continue" });
  let drafted = "";

  await test.step("sign in with an email code", async () => {
    await page.goto("/signin");
    await page.getByLabel("Email").fill(email);
    const seen = await seenIds(page.request, email);
    await page.getByRole("button", { name: "Send my code" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await page.getByLabel("6-digit code").fill(codeIn(await nextMessage(page.request, email, "signin_code", seen)));
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/onboarding");
  });

  await test.step("role, then accounts with demo numbers", async () => {
    await page.getByRole("button", { name: /I make content/ }).click();
    await page.getByRole("button", { name: "Type my numbers instead" }).click();
    await page.getByLabel("Username").fill(handle);
    await page.getByRole("button", { name: "Use demo numbers" }).click();
    await expect(page.getByText("Demo data")).toBeVisible();
    await next.click();
  });

  await test.step("picture, name and link", async () => {
    await page.getByLabel("Your name").fill(name);
    await expect(page.getByText("This link is yours")).toBeVisible();
    await next.click();
  });

  await test.step("topics and price", async () => {
    await expect(page.getByRole("heading", { name: "What do you post about?" })).toBeVisible();
    if (!(await page.getByRole("checkbox", { name: "Beauty" }).isChecked())) await page.getByRole("checkbox", { name: "Beauty" }).check();
    await next.click();
    await page.getByLabel("Lowest price in US dollars").fill("300");
    await next.click();
  });

  await test.step("kit drafted by Claude, then publish", async () => {
    const headline = page.getByLabel("Headline");
    const state = async () => ((await appError(page).count()) ? `error: ${await appError(page).first().innerText()}` : (await headline.isVisible()) && (await headline.inputValue()) ? "ready" : "drafting");
    await expect.poll(state, { timeout: 90_000 }).not.toBe("drafting");
    expect(await state()).toBe("ready");
    await expect(page.getByLabel("Bio")).not.toHaveValue("");
    drafted = (await headline.inputValue()).trim();
    await page.getByRole("checkbox", { name: /I'm 18 or older/ }).check();
    await page.getByRole("button", { name: "Publish my kit" }).click();
    await page.waitForURL("**/me?welcome=1");
    await expect(page.getByText("Your kit is live")).toBeVisible();
  });

  await test.step("kit is public at /@handle", async () => {
    const anon = await browser.newContext({ baseURL });
    const kit = await anon.newPage();
    const res = await kit.goto(`/@${handle}`);
    expect(res?.status()).toBe(200);
    await expect(kit.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(kit.getByText(`@${handle}`, { exact: true })).toBeVisible();
    await expect(kit.getByText(drafted, { exact: true })).toBeVisible();
    await anon.close();
  });
});
