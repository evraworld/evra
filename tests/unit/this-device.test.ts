import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeAddress } from "@/lib/chain/address";
import { deviceCredential, type DeviceAccount } from "@/lib/chain/device";
import * as wallet from "@/lib/chain/wallet";

// A browser that remembers passkeys, and a person who can answer a prompt only with the ones they can reach.
// What matters here is which passkey they are asked for.
type Kept = { credentialId: string; createdAt: number };
type Asks = (o: { optionsJSON: { allowCredentials: { id: string }[] } }) => Promise<{ id: string }>;
const browser = vi.hoisted(() => ({ kept: new Map<string, Kept>(), reachable: [] as string[], asked: [] as string[][], published: [] as string[] }));
vi.mock("@simplewebauthn/browser", () => ({
  startRegistration: async () => ({}),
  startAuthentication: (async ({ optionsJSON }) => {
    const ids = optionsJSON.allowCredentials.map((c) => c.id);
    browser.asked.push(ids);
    const id = ids.find((i) => browser.reachable.includes(i));
    if (!id) throw new Error("NotAllowedError");
    return { id };
  }) satisfies Asks,
}));
vi.mock("smart-account-kit", async (original) => ({
  IndexedDBStorage: class {
    getAll = async () => [...browser.kept.values()];
    save = async (c: Kept) => void browser.kept.set(c.credentialId, c);
  },
  SmartAccountKit: class {
    credentialId = "";
    rules = {
      add: async (_: unknown, name: string) => {
        (await original<typeof import("smart-account-kit")>()).validateContextRuleName(name);
        browser.published.push(name);
        return { result: { id: 4 } };
      },
    };
    constructor(private config: { webAuthn: { startAuthentication: Asks } }) {}
    async connectWallet(o: { credentialId: string }) {
      if (o.credentialId === "removed") throw Object.assign(new Error("Context rule 0 no longer exists"), { name: "WalletOwnershipError" });
      this.credentialId = o.credentialId;
    }
    // Like the real one, it asks for the passkey it was opened with and no other.
    async signAndSubmitAdmin() {
      await this.config.webAuthn.startAuthentication({ optionsJSON: { allowCredentials: [{ id: this.credentialId }] } });
      return { success: true };
    }
  },
  createDefaultContext: () => ({}),
  createWebAuthnSigner: () => ({}),
}));

const hash = "ab".repeat(32);
const [phone, laptop, tablet] = ["phone", "laptop", "tablet"].map((id, i) => ({ id, key: "04" + `${i + 1}${i + 1}`.repeat(64), rule: i * 4 }));
const account = (...passkeys: DeviceAccount["passkeys"]): DeviceAccount => ({ address: encodeAddress("contract", new Uint8Array(32).fill(9)), birth: { credentialId: "phone", wasmHash: hash, txHash: hash, ledger: 5, constructorArgsHash: hash }, passkeys });
const signsWith = async (a: DeviceAccount) => {
  const kit = await wallet.openAccount(a);
  await kit.signAndSubmitAdmin({} as never);
  return kit.credentialId;
};
async function made(authenticatorAttachment: string) {
  const { publicKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { id: "laptop", authenticatorAttachment, response: { publicKey: Buffer.from(await crypto.subtle.exportKey("spki", publicKey)).toString("base64url") } };
}

describe("the passkey a device signs with", () => {
  beforeEach(() => {
    browser.kept.clear();
    browser.asked = [];
    browser.published = [];
    let clock = 0;
    vi.spyOn(Date, "now").mockImplementation(() => ++clock);
    vi.stubGlobal("location", { hostname: "localhost" });
    vi.stubGlobal("fetch", async () => Response.json({}));
  });

  it("is its own, once it was added with another device's approval", async () => {
    // A new laptop: the phone scans a code to approve it, then gets lost.
    browser.reachable = ["phone", "laptop"];
    await wallet.addPasskey(account(phone), await made("platform"));
    browser.reachable = ["laptop"];
    expect(await signsWith(account(phone, laptop))).toBe("laptop");
  });

  it("goes on the network under a name that is the same for everyone, and that the contract accepts", async () => {
    browser.reachable = ["phone"];
    await wallet.addPasskey(account(phone), await made("platform"));
    expect(browser.published).toEqual(["Backup passkey"]);
  });

  it("stays its own when it adds a passkey that lives somewhere else", async () => {
    browser.kept.set("phone", deviceCredential(account(phone), phone));
    browser.reachable = ["phone"];
    await wallet.addPasskey(account(phone), await made("cross-platform"));
    expect(await signsWith(account(phone, laptop))).toBe("phone");
  });

  it("can be chosen again when the one it remembers can't be reached", async () => {
    browser.kept.set("phone", deviceCredential(account(phone), phone));
    browser.reachable = ["tablet"];
    await expect(signsWith(account(phone, tablet))).rejects.toThrow();
    expect(await signsWith(account(phone, tablet))).toBe("tablet");
    expect(browser.asked).toEqual([["phone"], ["phone", "tablet"], ["tablet"]]);
    // It is remembered, so there is one prompt from now on.
    browser.asked = [];
    expect(await signsWith(account(phone, tablet))).toBe("tablet");
    expect(browser.asked).toEqual([["tablet"]]);
  });

  it("says so plainly when it was taken off the account", async () => {
    await expect(wallet.openAccount(account({ ...phone, id: "removed" }))).rejects.toThrow(/taken off that account/);
  });
});
