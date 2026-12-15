import type { Metadata } from "next";
import Link from "next/link";
import { requireOnboarded } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { accountsFor } from "@/lib/chain/accounts";
import { getChain } from "@/lib/chain";
import { explorerUrl, shortAddress } from "@/lib/chain/address";
import { formatMoney } from "@/lib/money";
import { Badge, Empty, PageHeader, Sheet } from "@/components/ui";
import { CopyButton, SignButton } from "@/components/ui/client";
import { signingPrompt } from "@/lib/chain/prompt";
import { onTestnet } from "@/lib/chain/testnet";
import type { DeviceAccount } from "@/lib/chain/device";
import { AddBackupPasskey, ConnectWallet, CreateSmartAccount, RemoveSigner } from "./AccountClient";

export const metadata: Metadata = { title: "Account | EVRA" };

const TITLE = { smart: "Smart account", wallet: "Connected wallet" } as const;
const SIGNER = { passkey: "Passkey", wallet: "Wallet" } as const;

export default async function AccountPage() {
  const user = await requireOnboarded();
  const accounts = await accountsFor(await getDb(), user.id);
  const chain = await getChain();
  const balances = await Promise.all(accounts.map((a) => chain.balances(a.address)));
  // On testnet only the person's device can change who signs. It needs the account as the chain shows it.
  const devices = await Promise.all(
    accounts.map(async (a): Promise<DeviceAccount | undefined> => {
      if (!onTestnet() || a.kind !== "smart" || !a.birth) return undefined;
      const onChain = await chain.account(a.address);
      const passkeys = (onChain?.signers ?? []).flatMap((s) => (s.kind === "passkey" && s.key && s.rule !== undefined ? [{ id: s.id, key: s.key, rule: s.rule }] : []));
      return { address: a.address, birth: a.birth, passkeys };
    }),
  );

  return (
    <main className="ev-page ev-page--narrow">
      <PageHeader title="Account" lead="The account your deal payments move through, and the devices that can sign for it." />
      <div className="ev-stack" style={{ ["--gap" as string]: "20px" }}>
        {!accounts.some((a) => a.kind === "smart") && onTestnet() && (
          <Sheet aria-labelledby="create-account">
            <div className="ev-stack">
              <h2 className="ev-h2" id="create-account">
                Create your smart account
              </h2>
              <p className="ev-muted">Deal payments move through an account only you can sign for, with Face ID, a fingerprint or your screen lock. There is no seed phrase to write down and no fee.</p>
              <CreateSmartAccount />
            </div>
          </Sheet>
        )}
        {accounts.length === 0 ? (
          !onTestnet() && <Empty title="No account yet">Your smart account is created when you set up a passkey for payments. Nothing is on chain until then.</Empty>
        ) : (
          accounts.map((a, i) => (
            <Sheet key={a.id} aria-labelledby={`acct-${a.id}`}>
              <div className="ev-stack">
                <div className="ev-spread">
                  <h2 className="ev-h2" id={`acct-${a.id}`}>
                    {TITLE[a.kind]}
                  </h2>
                  <Badge tone="warn">Testnet</Badge>
                </div>
                <code dir="ltr" style={{ overflowWrap: "anywhere", fontSize: 15 }}>
                  {a.address}
                </code>
                <div className="ev-row">
                  <CopyButton text={a.address} label="Copy address" />
                  <a className="ev-btn ev-btn--soft ev-btn--small" href={explorerUrl.address(a.address, a.network)} target="_blank" rel="noreferrer">
                    View on Stellar Expert
                  </a>
                </div>

                <h3 className="ev-label">Balance</h3>
                <p dir="ltr">
                  {formatMoney(balances[i].usdcCents)} test USDC · {Number(balances[i].xlm).toLocaleString("en")} XLM
                </p>
                {a.network === "testnet" && balances[i].usdcCents === 0 && Number(balances[i].xlm) === 0 && (
                  <SignButton prompt={signingPrompt({ kind: "fund_test", account: a.address })} url="/api/me/account" body={{ action: "fund_test", id: a.id }} variant="soft" small>
                    Get test funds
                  </SignButton>
                )}

                <h3 className="ev-label">Signers</h3>
                {a.signers.length === 0 ? (
                  <p className="ev-muted">No signers on record.</p>
                ) : (
                  <ul className="ev-list">
                    {a.signers.map((s) => (
                      <li key={s.id} className="ev-spread" style={{ paddingInline: 0 }}>
                        <span>
                          {s.label}
                          {s.kind === "wallet" && (
                            <span className="ev-muted" dir="ltr">
                              {" "}
                              {shortAddress(s.ref)}
                            </span>
                          )}
                        </span>
                        <span className="ev-row" style={{ ["--gap" as string]: "8px" }}>
                          <Badge>{SIGNER[s.kind]}</Badge>
                          {a.kind === "smart" &&
                            a.signers.length > 1 &&
                            (devices[i] ? (
                              <RemoveSigner device={devices[i]} signer={{ id: s.id, ref: s.ref, label: s.label }} remaining={a.signers.length - 1} />
                            ) : (
                              <SignButton prompt={signingPrompt({ kind: "remove_signer", account: a.address, label: s.label, remaining: a.signers.length - 1 })} url="/api/me/account" body={{ action: "remove_signer", id: s.id }} variant="secondary" small>
                                Remove
                              </SignButton>
                            ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {a.kind === "smart" && (
                  <>
                    {a.signers.length === 1 && <p className="ev-hint">You have one signer. Add a backup on another device so losing this one doesn&apos;t lock you out. The last signer can&apos;t be removed.</p>}
                    <AddBackupPasskey account={a.address} device={devices[i]} />
                  </>
                )}
              </div>
            </Sheet>
          ))
        )}
        {!accounts.some((a) => a.kind === "wallet") && (
          <Sheet aria-labelledby="connect-wallet">
            <div className="ev-stack">
              <h2 className="ev-h2" id="connect-wallet">
                Already use a Stellar wallet?
              </h2>
              <p className="ev-muted">Connect it to sign for deals from the wallet you know. It works alongside your passkey account, or instead of it.</p>
              <ConnectWallet />
            </div>
          </Sheet>
        )}
        <p className="ev-hint">EVRA never holds your keys. Every payment is signed on your own device, and this is a test network: no real money moves.</p>
        <p className="ev-muted ev-small">
          <Link className="ev-link" href="/me">
            Back to Me
          </Link>
        </p>
      </div>
    </main>
  );
}
