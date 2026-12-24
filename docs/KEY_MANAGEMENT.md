# Keys

Who holds which key, what it can do, and what happens if it is lost. The short version: only you can sign for your account, so only you can lose it. Add a backup before your first deal.

## The keys

| Key | Where it lives | What it can do |
| --- | --- | --- |
| **Your passkey** | In your phone, laptop or security key, or in the password manager that syncs it. EVRA gets only its public half. | Sign for your smart account |
| **Your backup passkey** | On a second device | The same. Either one works alone. |
| **Your Stellar wallet's key**, if you use a wallet instead | In your wallet app. EVRA never sees it. | Sign for that wallet |
| **A one-time fee key** | Made in your browser for one step, then forgotten | Pay the network fee with free test money, and create new accounts and escrows. It has no say over them afterwards. |
| **The key that deployed the contracts** | On the computer that deployed them | Nothing any more. The contracts have no admin. |

EVRA has no key that signs on Stellar. [A test](../tests/unit/signing-guard.test.ts) fails if one ever appears in server code.

## Your smart account

Creating one makes a passkey on your device and an account on Stellar whose only signer is that passkey. The account is a contract, so its rules decide who can sign, not EVRA.

- **Signing** always asks for your face, fingerprint or screen lock. The account refuses a signature made without it.
- **What you sign** is one exact step: this deal, this action, this amount. It works once and runs out in about an hour. An offer to split a dispute lasts 3 days.
- **Adding or removing a device** has to be signed by a device already on the account. You can't remove the last one.
- **Upgrading the account's code** also needs your signature. EVRA has no screen for it.

## Add a backup

Open **Account**, choose a name for the second device, and add it. The name is only for you: it isn't put on the network. The two can be in different ecosystems, such as an iPhone and a Windows laptop. That is safer than two devices that share one Apple or Google account.

You can do this from the new device: sign in there, add it, and approve with the one you already have. From then on it signs with its own passkey.

**If your passkeys sync**, every device signed in to that account can sign, and whoever gets into that account can too. Protect it like the money.

## If you lose a device

Sign in on the other one, open **Account**, and remove the lost device. It loses its place on the account and is signed out of EVRA. Deals in progress carry on, because they pay into the account, not the device. [We ran this in the middle of a deal on testnet](evidence/testnet-run.md#3-both-sides-sign-a-split-and-the-creator-has-lost-their-phone).

**If a device keeps asking for the one you lost,** cancel and try again. It then lets you pick another passkey.

If you lose every device that can sign, nobody can let you back in. [What to do about open deals](FAILURE_AND_RECOVERY.md#nobody-can-sign-for-an-account-any-more).

## Remove an account you didn't set up

Someone who gets into your EVRA account could set up a smart account before you do. We email you when one is made. Until a deal has paid through it, you can remove it on the **Account** page with a code we email you, and set up your own. That also signs you out everywhere else and turns off Face ID sign-in. What is in the account stays there.

## Passkey or wallet?

| | Passkey account | Stellar wallet |
| --- | --- | --- |
| Setup | A minute, nothing to write down | You already have one |
| Backup | A second device | The wallet's own recovery phrase |
| Shows what you sign | The website's name only. EVRA's page shows the step. | The transaction itself |
| Works without EVRA's website | No. A passkey only works on the domain it was made on. | Yes, with any Stellar tool |

If you connect both, new deals use the passkey account. To connect a wallet you prove it is yours by signing a message that can't be sent to the network.

We don't offer Albedo, Bitget, Fordefi, LOBSTR, Rabet or xBull yet. They can't sign an offer to split a dispute, so you could get stuck in one.

## What EVRA stores

| Stored | Never stored |
| --- | --- |
| Your email, name, country and city, your profile, rates and social handles | Private keys, seed phrases or anything that can sign for you. The database refuses text shaped like a Stellar secret key. |
| Your deals: terms, messages, links to your work, invoices | Card or bank numbers. There is no field for them. |
| Your public address, each signer's public id and the name you gave it, and transaction hashes | Your face or fingerprint. They never leave your device. |
| A split offer you signed, which is no use without the other side's signature | Sign-in codes and sessions in a form that could be used. We keep only fingerprints (hashes) of them. |

**Public on Stellar, for anyone, for good:** both addresses, the amount, the dates, the numbers in the terms, how the deal ended, and the deal's random id. No names, and nothing about the work.

## Secrets on the server

None of these can move money. [HOSTING.md](HOSTING.md) says where each one goes.

| Secret | If it leaks |
| --- | --- |
| `DATABASE_URL` | Everything in the table above can be read or changed. Change the password, then sign everyone out by running `delete from sessions`. |
| `SESSION_SECRET` | With a copy of the database, sign-in codes that are still valid can be worked out. Change it. Codes already sent stop working. |
| `RESEND_API_KEY` | Someone can send email as EVRA. Revoke it. |
| `CRON_SECRET` | Someone can run the reminders and checks early. Change it. |
| `ANTHROPIC_API_KEY` | Someone can spend EVRA's AI budget. Revoke it. |
