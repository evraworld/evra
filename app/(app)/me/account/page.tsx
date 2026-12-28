import type { Metadata } from "next";
import Link from "next/link";
import { requireOnboarded } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { accountsFor, deviceAccount, unrecognised, usedByDeal, type Unrecognised } from "@/lib/chain/accounts";
import { getChain } from "@/lib/chain";
import { explorerUrl, shortAddress } from "@/lib/chain/address";
import { formatMoney } from "@/lib/money";
import { Badge, Empty, Notice, PageHeader, Sheet } from "@/components/ui";
import { ActionButton, CopyButton, SignButton } from "@/components/ui/client";
import { signingPrompt } from "@/lib/chain/prompt";
import { onTestnet } from "@/lib/chain/testnet";
import type { DeviceAccount } from "@/lib/chain/device";
import { AddBackupPasskey, ConnectStellarWallet, ConnectWallet, CreateSmartAccount, GetTestFunds, RemoveAccount, RemoveSigner, RemoveUnrecognised } from "./AccountClient";

export const metadata: Metadata = { title: "Account | EVRA" };

const TITLE = { smart: "Smart account", wallet: "Connected wallet" } as const;
const SIGNER = { passkey: "Passkey", wallet: "Wallet" } as const;

type OnTestnet = { device?: DeviceAccount; strangers: Unrecognised[] } | "unread" | undefined;

// Anyone holding a lost device's passkey can add a signer without EVRA. The owner sees it here.
function Strangers({ seen }: { seen: OnTestnet }) {
  if (seen === "unread") return <Notice tone="warn">We couldn&apos;t check who can sign for this account on testnet. Reload in a minute before you add or remove a device.</Notice>;
  if (!seen?.strangers.length) return null;
  return (
    <Notice tone="warn">
      <strong>Someone else may be able to use this account.</strong> These can act for it, and EVRA has no record of them. If you didn&apos;t add them, remove them.
      <ul className="ev-list">
        {seen.strangers.map((s) => (
          <li key={s.rule} className="ev-spread" style={{ paddingInline: 0 }}>
            <code dir="ltr" style={{ overflowWrap: "anywhere" }}>
              {s.ids.join(", ")}
            </code>
            {s.shared ? <span>Shares a rule with one of your devices. Add a backup, then remove that device.</span> : seen.device && <RemoveUnrecognised device={seen.device} rule={s.rule} id={s.ids.join(", ")} />}
          </li>
        ))}
      </ul>
    </Notice>
  );
}

export default async function AccountPage() {
  const user = await requireOnboarded();
  const db = await getDb();
  const accounts = await accountsFor(db, user.id);
  const chain = await getChain();
  // The page still opens when Stellar doesn't answer. It then leaves out only what it couldn't read.
  const balances = await Promise.all(accounts.map((a) => chain.balances(a.address).catch(() => null)));
  const used = await Promise.all(accounts.map((a) => usedByDeal(db, chain, a.address).catch(() => true)));
  // On testnet only the person's device can change who signs. It needs the account as the chain shows it.
  // "unread" means the chain didn't answer in full: we say so rather than show a list that may miss a signer.
  const onTest = await Promise.all(
    accounts.map(async (a): Promise<OnTestnet> => {
      if (!onTestnet() || a.kind !== "smart") return undefined;
      const onChain = await chain.account(a.address).catch(() => null);
      if (!onChain) return "unread";
      const strangers = unrecognised(onChain, a.signers.map((s) => s.ref));
      return { device: deviceAccount(onChain, a), strangers };
    }),
  );
  const devices = onTest.map((t) => (t === "unread" ? undefined : t?.device));

  return (
    <main className="ev-fit ev-page ev-page--narrow">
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
                  <Link className="ev-btn ev-btn--soft ev-btn--small" href={`/record/${a.address}`}>
                    Public deal record
                  </Link>
                </div>

                <h3 className="ev-label">Balance</h3>
                {balances[i] ? (
                  <p dir="ltr">
                    {formatMoney(balances[i].usdcCents)} test USDC · {Number(balances[i].xlm).toLocaleString("en")} XLM
                  </p>
                ) : (
                  <p className="ev-muted">We couldn&apos;t read the balance just now. Reload in a minute.</p>
                )}
                {onTestnet() && <GetTestFunds account={a.address} wallet={a.kind === "wallet"} />}
                {balances[i]?.usdcCents === 0 && !onTestnet() && Number(balances[i].xlm) === 0 && (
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
                            onTest[i] !== "unread" &&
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
                {a.kind === "wallet" && (
                  <ActionButton url="/api/me/account" body={{ action: "unlink_wallet" }} variant="danger" small confirm="Disconnect this wallet? What's in it stays yours. Deals already set up with it still have to be signed by it, so you'd have to connect it again for those.">
                    Disconnect
                  </ActionButton>
                )}
                <Strangers seen={onTest[i]} />
                {a.kind === "smart" && onTest[i] !== "unread" && (
                  <>
                    {a.signers.length === 1 && <p className="ev-hint">You have one signer. Add a backup on another device so losing this one doesn&apos;t lock you out. The last signer can&apos;t be removed.</p>}
                    <AddBackupPasskey account={a.address} device={devices[i]} />
                    {devices[i] && (
                      <details>
                        <summary className="ev-link">If EVRA is ever down</summary>
                        <div className="ev-stack">
                          <p className="ev-hint">
                            Your deals don&apos;t need EVRA&apos;s servers. You can act on them at{" "}
                            <Link className="ev-link" href="/recover">
                              the recovery page
                            </Link>{" "}
                            from any device that has signed for this account. On a new device you also need these details. They&apos;re public and can&apos;t sign anything, so keep them with your deal emails.
                          </p>
                          <div>
                            <CopyButton text={JSON.stringify(devices[i])} label="Copy recovery details" />
                          </div>
                        </div>
                      </details>
                    )}
                  </>
                )}
                {a.kind === "smart" && !used[i] && <RemoveAccount email={user.email} />}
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
              <p className="ev-muted">Connect it to sign for deals from the wallet you know, instead of a passkey account. If you have both, new deals use the passkey account.</p>
              {onTestnet() ? <ConnectStellarWallet /> : <ConnectWallet />}
            </div>
          </Sheet>
        )}
        <p className="ev-hint">EVRA never holds your keys. Every payment is signed on your own device, and this is a test network: no real money moves.</p>
        <p className="ev-muted ev-small">
          <Link className="ev-link" href="/me">
            Back to settings
          </Link>
        </p>
      </div>
    </main>
  );
}
