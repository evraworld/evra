# Hosting the testnet app

The app is one Next.js server and one Postgres database. It holds no signing key, so losing the server loses nobody's money ([FAILURE_AND_RECOVERY.md](FAILURE_AND_RECOVERY.md)). These steps use Vercel, because [`vercel.json`](../vercel.json) already has the schedule the app needs. Any host that runs Node 24 works.

## Before you start: choose the address

**A passkey only works on the domain it was made on.** Someone who joins on a temporary address can't sign from another one later. Set up the final domain first (for example `testnet.evra.world`), then let people in.

## Steps

1. **Database.** Create an empty Postgres database (Neon, Supabase or your own) and copy its connection string. A pooled one is fine. Pick one with point-in-time restore: [the recovery plan](FAILURE_AND_RECOVERY.md#restoring-the-database) relies on it. The app creates and updates its tables on the first request after each deploy.
2. **Email.** People sign in with a code sent by email. In [Resend](https://resend.com), add your domain, add the DNS records it shows, and create an API key that can only send.
3. **App.** Import this repository in Vercel, add the settings below for Production, add the domain, and deploy.
4. **Check it**, with the list at the end.

| Setting | Value | Secret |
| --- | --- | --- |
| `SESSION_SECRET` | A random string of 32 or more characters. It protects sign-in codes and the codes creators put in their bios. Changing it cancels the ones already given out. It doesn't sign anyone out. | Yes |
| `APP_ORIGIN` | The final address, such as `https://testnet.evra.world`. Passkeys and email links use it. | No |
| `DATABASE_URL` | The connection string from step 1. | Yes |
| `RESEND_API_KEY` | The key from step 2. Without it no email leaves the app and nobody can sign in. | Yes |
| `EMAIL_FROM` | The sender, on the domain you verified, such as `EVRA <deals@testnet.evra.world>`. | No |
| `CRON_SECRET` | A random string of 16 or more characters. The schedule sends it to `/api/jobs/run`. | Yes |
| `NEXT_PUBLIC_EVRA_CHAIN` | `testnet`. It is built into the app, so redeploy after changing it. | No |
| `STAFF_EMAILS` | Optional. Who can open the Ops console. | No |
| `ANTHROPIC_API_KEY` | Optional. Evra, the AI assistant. The app works without it. | Yes |

**Never set `EVRA_DEV_TOOLS` or `OTP_MAX_PER_HOUR` on a public address.** The first shows everyone's emails at `/dev/outbox`. The second lifts the limit on how many codes are sent, and so on guessing them. Both exist for tests.

## What runs on a schedule

Every 15 minutes the host calls `POST /api/jobs/run` with `Authorization: Bearer <CRON_SECRET>`. It reads open escrows from the chain, so a deal someone finished without EVRA shows the right state here. It also sends reminders, retries emails that failed, and deletes expired drafts. No payment depends on it: on chain, people start every step themselves.

Vercel's free plan can run it this often too, but may start each run [up to 15 minutes late](https://vercel.com/docs/schedules/concepts#jitter), and its [terms](https://vercel.com/legal/terms) only allow personal or non-commercial use.

## On another host

```sh
npm ci
npm run build
npm start
```

Put a proxy in front that adds HTTPS and sets the `X-Real-IP` header itself, which the limit on sign-in codes relies on. Call the jobs address every 15 minutes with any scheduler.

## Check it

- [ ] `/signin` sends a code to your inbox, and the code signs you in.
- [ ] Creating a smart account on the Account page asks for a passkey and ends with a link to the account on Stellar Expert.
- [ ] "Get test funds" adds $1,000 of test USDC.
- [ ] `/record/<that account>` opens in a private window, signed out.
- [ ] `/recover` opens, and still opens after you break `DATABASE_URL` on a preview.
- [ ] `/dev/outbox` says the page doesn't exist.
- [ ] `curl -X POST https://<address>/api/jobs/run` answers 401.
