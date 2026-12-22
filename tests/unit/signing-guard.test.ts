import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every place that posts a chain action shows the signing prompt first.
describe("every chain action goes through the signing prompt", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = path.join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(f) ? [p] : [];
    });
  const ui = files(path.join(process.cwd(), "app")).concat(files(path.join(process.cwd(), "components")));

  it.each(["create_smart", "fund_test", "add_passkey", "remove_signer", "fund_escrow", "escrow_step", "offer_split", "accept_split"])("%s", (action) => {
    const users = ui.filter((f) => readFileSync(f, "utf8").includes(`action: "${action}"`));
    expect(users.length).toBeGreaterThan(0);
    for (const f of users) expect(readFileSync(f, "utf8"), path.relative(process.cwd(), f)).toMatch(/SignButton|useSigningPrompt/);
  });
});
