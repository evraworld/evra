import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const files = (dir: string, kind: RegExp): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p, kind) : kind.test(f) ? [p] : [];
  });

// Every place that posts a chain action shows the signing prompt first.
describe("every chain action goes through the signing prompt", () => {
  const ui = ["app", "components"].flatMap((d) => files(path.join(process.cwd(), d), /\.tsx$/));

  it.each(["create_smart", "fund_test", "add_passkey", "remove_signer", "fund_escrow", "escrow_step", "offer_split", "accept_split"])("%s", (action) => {
    const users = ui.filter((f) => readFileSync(f, "utf8").includes(`action: "${action}"`));
    expect(users.length).toBeGreaterThan(0);
    for (const f of users) expect(readFileSync(f, "utf8"), path.relative(process.cwd(), f)).toMatch(/SignButton|useSigningPrompt/);
  });
});

// Keys stay on people's devices, so the code that signs is loaded only by pages that run in their browser.
it("no server file loads the code that signs, or makes or reads a secret key", () => {
  const signs = /(chain|\.)\/(device-deal|wallet|stellar-wallet|test-funds)"|Keypair\.(random|fromSecret|fromRawEd25519Seed)/;
  const seen = ["app", "lib", "components"].flatMap((d) => files(path.join(process.cwd(), d), /\.tsx?$/)).map((f) => [path.relative(process.cwd(), f).replaceAll("\\", "/"), readFileSync(f, "utf8").replace(/^import type .*$/gm, "")]);
  const pages = ["app/(app)/deals/[id]/EscrowActions.tsx", "app/(app)/me/account/AccountClient.tsx", "app/recover/Recover.tsx"];
  const kit = ["device-deal", "stellar-wallet", "test-funds", "wallet"].map((f) => `lib/chain/${f}.ts`);
  expect(seen.filter(([, code]) => signs.test(code)).map(([f]) => f).filter((f) => !kit.includes(f))).toEqual(pages);
  for (const [f, code] of seen) if (pages.includes(f)) expect(code.startsWith('"use client"'), f).toBe(true);
});
