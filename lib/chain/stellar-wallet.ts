import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { allowedWallets } from "@creit.tech/stellar-wallets-kit/state";
import { shortAddress } from "./address";

// Browser only, and loaded only when someone uses a wallet. Stellar Wallets Kit speaks to each wallet app,
// and remembers on this device which one the person picked.

// To offer a split of a dispute, a wallet signs a permission on its own, outside a transaction. These can't, so someone
// using one could be stuck in a dispute.
const CANT_OFFER_SPLITS = ["albedo", "BitgetWallet", "fordefi", "lobstr", "rabet", "xbull"];
export const offered = () => defaultModules({ filterBy: (w) => !CANT_OFFER_SPLITS.includes(w.productId) });

let ready = false;
function kit() {
  if (!ready) StellarWalletsKit.init({ network: Networks.TESTNET, modules: offered() });
  ready = true;
  return StellarWalletsKit;
}

/** Lets the person pick a wallet, and returns it with its address. */
export async function pickWallet() {
  // It covers the page by itself. An open dialog of ours would cover it, so then it goes inside that.
  const container = document.querySelector<HTMLElement>("dialog[open]") ?? undefined;
  // It shows the last list of wallets before it listens for a choice, so a quick click on a second try would be lost.
  allowedWallets.value = [];
  setTimeout(() => container?.lastElementChild?.scrollIntoView({ block: "end" }), 1_000); // below the fold on a phone
  const { address } = await kit()
    .authModal({ container })
    .catch(() => {
      throw new Error("No wallet was connected. Nothing changed.");
    });
  return { address, wallet: kit() };
}

/** The wallet that holds `address`. Asks which app it is in on a device that hasn't used it yet. */
export async function walletAt(address: string) {
  const known = await kit().getAddress().then((a) => a.address, () => null);
  if (known !== address && (await pickWallet()).address !== address) throw new Error(`That wallet is on another account. Switch it to ${shortAddress(address)} and try again.`);
  return kit();
}
