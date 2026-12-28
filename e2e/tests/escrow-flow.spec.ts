import { expect, test, type Browser } from "@playwright/test";
import { audit, connectWallet, newBrand, newCreator, sendOffer, sign, uniq } from "../helpers/app";

// Whole deals held in an escrow, from funding to both sides' public record, on the simulated chain.
// It follows the contract's rules, so this needs no network. tests/live runs the same steps on testnet.

const OFFER = "$100"; // what the creator's kit asks for

// A brand with test money and a creator to be paid, who have both agreed the terms.
async function agreedDeal(browser: Browser, baseURL?: string) {
  const [brandCtx, creatorCtx] = [await browser.newContext({ baseURL }), await browser.newContext({ baseURL })];
  await newBrand(brandCtx.request);
  const creator = await newCreator(creatorCtx.request, 10_000);
  const [brand, me] = [await brandCtx.newPage(), await creatorCtx.newPage()];
  const [paysFrom, paidInto] = [await connectWallet(brand), await connectWallet(me)];
  await sign(brand, "Get test funds", "$1,000 test USDC", "Get test funds");
  await expect(brand.getByText("$1,000 test USDC", { exact: false }).first()).toBeVisible();
  const deal = await sendOffer(brand, creator.handle);
  await brand.getByRole("button", { name: "Approve these terms" }).click();
  await expect(brand.getByText("You approved these terms.")).toBeVisible();
  await me.goto(deal);
  await me.getByRole("button", { name: "Approve these terms" }).click();
  await expect(me.getByText("Agreed. Waiting for the brand to start the work.")).toBeVisible();
  await brand.reload();
  await sign(brand, "Fund the escrow", `${OFFER} test USDC`, "Sign and fund");
  await expect(brand.getByText(`${OFFER} test USDC held in escrow`)).toBeVisible();
  await expect(brand.getByText("25% to the creator if a dispute runs out after delivery. Before delivery, everything goes back to the brand.")).toBeVisible();
  return { brand, me, paysFrom, paidInto, close: () => Promise.all([brandCtx.close(), creatorCtx.close()]) };
}

test("escrow: the brand funds, the creator delivers, the brand approves, the creator is paid, and both have a public record", async ({ browser, baseURL, page: stranger }) => {
  test.setTimeout(5 * 60_000);
  const { brand, me, paysFrom, paidInto, close } = await agreedDeal(browser, baseURL);

  await test.step("creator sends the work and marks it delivered", async () => {
    await me.reload();
    await expect(me.getByText("Send your work on every step, then mark it delivered here.")).toBeVisible();
    await me.getByLabel("Link to the draft or the live post").fill(`https://www.instagram.com/p/e2e${uniq()}/`);
    await me.getByRole("radio", { name: "The live post" }).check();
    await me.getByRole("button", { name: "Send work" }).click();
    await sign(me, "Mark as delivered", "has 5 days to review", "Sign and mark delivered");
    await expect(me.getByText("Time left to review")).toBeVisible();
  });

  await test.step("brand can't approve until it has seen the post, then does", async () => {
    await brand.reload();
    await expect(brand.getByRole("button", { name: "Approve the work" })).toBeDisabled();
    await brand.getByRole("checkbox", { name: "I've seen the post live with the disclosure" }).check();
    await sign(brand, "Approve the work", "can't be undone", "Sign and approve");
    await expect(brand.getByText("You're done. The creator releases the payment to their own account.")).toBeVisible();
    await expect(brand.getByText("Delivered, waiting for approval")).toHaveCount(0);
  });

  await test.step("creator takes the payment", async () => {
    await me.reload();
    await sign(me, "Release the payment", `Release ${OFFER} to your account`, "Sign and release");
    await expect(me.getByText("Paid. The creator took the payment from the escrow.")).toBeVisible();
    await expect(me.locator(".ev-timeline")).toContainText("escrow released");
    await me.goto("/me/account");
    await expect(me.getByText(`${OFFER} test USDC`)).toBeVisible();
  });

  await test.step("anyone can read both records, signed out", async () => {
    await stranger.goto(`/record/${paidInto}`);
    await expect(stranger.getByRole("heading", { name: "As a creator" })).toBeVisible();
    await expect(stranger.getByText(`Paid in full: ${OFFER}`)).toBeVisible();
    await expect(stranger.locator("dl")).toContainText("Delivered on time1 of 1");
    await audit(stranger);
    await stranger.getByRole("link", { name: `${paysFrom.slice(0, 4)}…${paysFrom.slice(-4)}` }).click();
    await expect(stranger.getByRole("heading", { name: "As a brand" })).toBeVisible();
    await expect(stranger.locator("dl")).toContainText("Disputes opened0 of 1");
  });
  await close();
});

test("escrow: a dispute ends when both sides sign the same split", async ({ browser, baseURL, page: stranger }) => {
  test.setTimeout(5 * 60_000);
  const { brand, me, paidInto, close } = await agreedDeal(browser, baseURL);

  await test.step("brand opens a dispute and sees the default", async () => {
    await brand.getByText("Open a dispute").first().click();
    await brand.getByLabel("What went wrong?").fill("The creator never started the work.");
    await sign(brand, "Open a dispute", "everything goes back to the brand", "Sign and open the dispute");
    await expect(brand.getByText(`by the default in the terms: $0 to the creator, ${OFFER} back to the brand`)).toBeVisible();
  });

  await test.step("creator offers 30%, brand accepts", async () => {
    await me.reload();
    await me.getByLabel("The creator's share (%)").fill("30");
    await sign(me, "Offer this split", "$30 to the creator, $70 back to the brand", "Sign the offer");
    await expect(me.getByText("You offered $30 to the creator, $70 back to the brand.")).toBeVisible();
    await brand.reload();
    await sign(brand, "Accept this split", "$30 to the creator, $70 back to the brand", "Sign and settle");
    await expect(brand.getByText("Settled. The dispute is over and the escrow is paid out.")).toBeVisible();
  });

  await stranger.goto(`/record/${paidInto}`);
  await expect(stranger.getByText(`Dispute settled: $30 of ${OFFER} to the creator`)).toBeVisible();
  await close();
});
