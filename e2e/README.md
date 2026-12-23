# EVRA end-to-end tests

Playwright tests that drive the real app in a browser.

## Before you run

- Seed the database, then start the dev server: `npm run db:seed` and `npm run dev` in the repo root. Set `EVRA_URL` to test another host (default `http://localhost:3000`).
- Install once, from this folder: `npm install`, then `npx playwright install chromium`.
- In the app's `.env.local`, set `OTP_MAX_PER_HOUR=1000`: the suite signs the demo brand in many times, past the default five codes an hour.
- `auth-onboarding` has Evra draft the creator's kit, so it needs `ANTHROPIC_API_KEY` in `.env.local`.

## Commands

| Command | What it runs |
| --- | --- |
| `npm test` | `auth-onboarding`, `deal-flow`, `escrow-flow` and `accessibility` on desktop Chromium, plus `auth-onboarding` and `accessibility` at iPhone 13 size. Add `-- --project=desktop` for one project. |
| `npm run typecheck` | TypeScript check of the suite. |

The HTML report is in `playwright-report/` (`npx playwright show-report`).

## Notes

- `escrow-flow` runs two whole deals on the simulated chain: one from funding to payment and both public records, one settled by a signed split. It checks what every signing prompt says and that it is accessible. The same steps run on Stellar testnet in `tests/live`.
- CI runs everything except `auth-onboarding`, against the production build and a real Postgres.
- Runs serially (`workers: 1`) with one retry.
- Tests create users with `e2e-…@demo.evra.world` emails and read sign-in codes from `/api/dev/outbox`, which exists only in development or with `EVRA_DEV_TOOLS=1`.
- The accessibility tests fail on any serious or critical axe finding and print every finding.
