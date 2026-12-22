import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { MemoryStorage, createDefaultContext, createWebAuthnSigner, type TransactionResult } from "smart-account-kit";
import { birthOf, deviceCredential, fromHex, p256FromSpki } from "@/lib/chain/device";
import { unrecognised } from "@/lib/chain/accounts";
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
    const onPhone = await testKit(phone, phoneStorage);
    const created = await onPhone.createWallet("EVRA", "backup-test@evra.test", { autoSubmit: true });
    ok(created.submitResult!);
    const account = { address: created.contractId, birth: birthOf((await onPhone.credentials.getForWallet()).find((c) => c.isPrimary)!) };

    // The backup passkey is made on the laptop, and the phone signs to give it a rule of its own.
    const made = await laptop.startRegistration({ optionsJSON: { challenge: "c2VydmVy", rp: { id: "localhost", name: "EVRA" }, user: { id: "dQ", name: "u", displayName: "u" }, pubKeyCredParams: [{ alg: -7, type: "public-key" }] } });
    const backup = { id: made.id, key: await p256FromSpki(made.response.publicKey!) };
    const backupSigner = createWebAuthnSigner(TESTNET.webauthnVerifier, fromHex(backup.key), backup.id);
    ok(await onPhone.signAndSubmitAdmin(await onPhone.rules.add(createDefaultContext(), "Laptop", [backupSigner], new Map())));
    expect(await signers(account.address)).toMatchObject([
      { id: created.credentialId, rule: 0 },
      { id: backup.id, key: backup.key, rule: 1 },
    ]);

    // The phone is lost. Whoever holds it adds a signer of their own, straight on the chain.
    const thief = Keypair.random().publicKey();
    ok(await onPhone.signAndSubmitAdmin(await onPhone.rules.add(createDefaultContext(), "Thief", [{ tag: "Delegated", values: [thief] }], new Map())));

    // The owner takes the phone off. The laptop has never seen this account: it is given the public record, signs in
    // with the backup alone and removes the phone's passkey.
    const laptopStorage = new MemoryStorage();
    await laptopStorage.save(deviceCredential(account, { ...backup, rule: 1 }));
    const onLaptop = await testKit(laptop, laptopStorage);
    await onLaptop.connectWallet({ contractId: account.address, credentialId: backup.id });
    ok(await onLaptop.signAndSubmitAdmin(await onLaptop.rules.remove(0)));

    // The thief's signer outlives the phone. The Account page shows it, and the laptop removes it.
    const strangers = async () => unrecognised((await chain.account(account.address))!, [backup.id]);
    expect(await strangers()).toEqual([{ rule: 2, ids: [thief], shared: false }]);
    ok(await onLaptop.signAndSubmitAdmin(await onLaptop.rules.remove(2)));
    expect(await strangers()).toEqual([]);
    expect((await signers(account.address)).map((s) => s.id)).toEqual([backup.id]);

    // Whoever holds the lost phone can no longer change the account.
    const theft = await onPhone.rules.remove(1).then((tx) => onPhone.signAndSubmitAdmin(tx)).catch(() => ({ success: false }));
    expect(theft.success).toBe(false);
    expect((await signers(account.address)).map((s) => s.id)).toEqual([backup.id]);
    console.log("account", account.address);
  });
});
