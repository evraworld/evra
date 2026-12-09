# EVRA website

The source of [evra.world](https://evra.world): the landing page and waitlist for EVRA, brand deals that can't ghost you, on Stellar testnet.

The app itself is on the [`main`](https://github.com/evraworld/evra/tree/main) branch. The interactive demos are on the [`demo`](https://github.com/evraworld/evra/tree/demo) branch.

Built with Next.js 16, React 19 and TypeScript. Waitlist sign-ups are stored in Supabase.

## Local development

```bash
npm install
npm run dev    # http://localhost:3000
```

The waitlist API and `/admin` need these in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # server-side only, never commit it
ADMIN_EMAILS=                # comma-separated emails allowed into /admin
```

The table is in [`supabase/schema.sql`](supabase/schema.sql).

```bash
npm run build
npm run lint
```

## Deploying

`scripts/deploy-live.sh` builds from a clean copy and deploys to Cloudflare Workers with `.env.live` only, so local dev secrets never reach the live site.

Photos of waitlist members and the EVRA brand assets in `public/` are shared with permission for this site only and are not covered by the repository's license.
