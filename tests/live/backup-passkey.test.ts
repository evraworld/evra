import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { MemoryStorage, createDefaultContext, createWebAuthnSigner, type TransactionResult } from "smart-account-kit";
import { birthOf, deviceCredential, fromHex, p256FromSpki } from "@/lib/chain/device";
import { stellarChain } from "@/lib/chain/stellar";
import { TESTNET } from "@/lib/chain/testnet";
import { ORIGIN, testKit } from "./kit";
import { softPasskey } from "./soft-passkey";

const ok = (r: TransactionResult) => expect(r.success, r.success ? "" : r.error.message).toBe(true);

// Runs against Stellar testnet. Two software passkeys stand in for a phone and a laptop.
describe("backup passkey and recovery on testnet", () => {
  it("adds a backup with the first passkey, then the backup alone signs in and removes the lost one", async () => {
    const [phone, laptop] = [softPasskey(ORIGIN), softPasskey(ORIGIN)];
    const chain = stellarChain();
    const signers = async (address: string) => (await chain.account(address))?.signers ?? [];

    // The phone creates the account.
    const phoneStorage = new MemoryStorage();
    const onPhone = testKit(phone, phoneStorage);
    const created = await onPhone.createWallet("EVRA", "backup-test@evra.test", { autoSubmit: true });
    ok(created.submitResult!);
    const account = { address: created.contractId, birth: birthOf((await onPhone.credentials.getForWallet()).find((c) => c.isPrimary)!) };

    // The backup passkey is made on the laptop, and the phone signs to give it a rule of its own.
    const made = await laptop.startRegistration({ optionsJSON: { challenge: "c2VydmVy", rp: { id: "localhost", name: "EVRA" }, user: { id: "dQ", name: "u", displayName: "u" }, pubKeyCredParams: [{ alg: -7, type: "public-key" }] } });
    const backup = { id: made.id, key: await p256FromSpki(made.response.publicKey!) };
    const backupSigner = createWebAuthnSigner(TESTNET.webauthnVerifier, fromHex(backup.key), backup.id);
    // SDF's relayer refuses this one step (it costs just over its fee limit), so the phone pays from a
    // one-time address it fills with Friendbot XLM, the way the Account page does.
    const payer = Keypair.random();
    expect((await fetch(`${TESTNET.friendbot}?addr=${payer.publicKey()}`)).ok).toBe(true);
    const paying = testKit(phone, phoneStorage, { deployerSecret: payer.secret() });
    await paying.connectWallet({ contractId: created.contractId, credentialId: created.credentialId });
    ok(await paying.signAndSubmitAdmin(await paying.rules.add(createDefaultContext(), "Laptop", [backupSigner], new Map())));
    expect(await signers(account.address)).toMatchObject([
      { id: created.credentialId, rule: 0 },
      { id: backup.id, key: backup.key, rule: 1 },
    ]);

    // The phone is lost. The laptop has never seen this account: it is given the public record, signs in
    // with the backup alone and removes the phone's passkey.
    const laptopStorage = new MemoryStorage();
    await laptopStorage.save(deviceCredential(account, { ...backup, rule: 1 }));
    const onLaptop = testKit(laptop, laptopStorage);
    await onLaptop.connectWallet({ contractId: account.address, credentialId: backup.id });
    ok(await onLaptop.signAndSubmitAdmin(await onLaptop.rules.remove(0)));
    expect((await signers(account.address)).map((s) => s.id)).toEqual([backup.id]);

    // Whoever holds the lost phone can no longer change the account.
    const theft = await onPhone.rules.remove(1).then((tx) => onPhone.signAndSubmitAdmin(tx)).catch(() => ({ success: false }));
    expect(theft.success).toBe(false);
    expect((await signers(account.address)).map((s) => s.id)).toEqual([backup.id]);
    console.log("account", account.address);
  });
});
