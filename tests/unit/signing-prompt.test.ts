import { describe, expect, it } from "vitest";
import { signingPrompt, type ChainAction } from "@/lib/chain/prompt";

const G = "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ";
const C = "CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQGAXE";

const ACTIONS: ChainAction[] = [
  { kind: "fund_test", account: C },
  { kind: "add_signer", account: C, label: "Work laptop" },
  { kind: "remove_signer", account: C, label: "Old phone", remaining: 1 },
  { kind: "fund_escrow", amountCents: 50_000, brand: "Glow Co.", creator: "Sara", from: C, to: G, reviewDays: 3 },
  { kind: "mark_delivered", amountCents: 50_000, brand: "Glow Co.", contractId: C, reviewDays: 3 },
  { kind: "create_account", label: "Phone" },
  { kind: "remove_unrecognised", account: C, id: "dGhpZWY" },
];

describe("signing prompt", () => {
  it.each(ACTIONS)("says who, how much and what happens next: $kind", (a) => {
    const p = signingPrompt(a);
    expect(p.title).toBeTruthy();
    expect(p.confirm).toBeTruthy();
    expect(p.next.length).toBeGreaterThan(20);
    expect(Object.fromEntries(p.facts)).toHaveProperty("Amount");
    // Addresses are shown short, never as a wall of characters.
    for (const [, v] of p.facts) expect(v).not.toMatch(/[A-Z2-7]{56}/);
  });

  it("names both sides, the amount and the review window for an escrow", () => {
    const p = signingPrompt(ACTIONS[3]);
    expect(p.title).toBe("Put $500 in escrow");
    expect(Object.fromEntries(p.facts)).toMatchObject({ From: "Glow Co., CA3D…GAXE", "Held for": "Sara, GA7Q…VSGZ", Amount: "$500 test USDC" });
    expect(p.next).toMatch(/within 3 days of delivery/);
  });

  it("says marking delivery starts the review window and moves nothing", () => {
    const p = signingPrompt(ACTIONS[4]);
    expect(Object.fromEntries(p.facts)).toMatchObject({ To: "Glow Co.", Escrow: "CA3D…GAXE", Amount: expect.stringMatching(/^Nothing moves yet/) });
    expect(p.next).toMatch(/Glow Co\. has 3 days to review/);
  });

  it("counts the signers that stay", () => {
    expect(signingPrompt({ kind: "remove_signer", account: C, label: "Phone", remaining: 2 }).next).toMatch(/other 2 signers keep working/);
    expect(signingPrompt(ACTIONS[2]).next).toMatch(/other signer keeps working/);
  });
});
