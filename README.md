# EVRA demos

Clickable prototypes of EVRA. Every person, brand, message and amount in them is made up, and no real money moves. On-chain steps are simulated and show the Stellar testnet calls they stand for.

The app is on the [`main`](https://github.com/evraworld/evra/tree/main) branch and the website is on [`landing`](https://github.com/evraworld/evra/tree/landing).

| Folder | What it is |
| --- | --- |
| [`evra-world/`](evra-world/) | The public demo at [evra.world/demo](https://evra.world/demo): a creator, a brand and Evra on X, the EVRA app and the ops view, in US dollars. **Start here.** |
| [`investor/`](investor/) | A guided 19-step story told from the creator, brand, viewer and EVRA team side. |
| [`master/`](master/) | The full working prototype the public demo was cut from, with every state, lab controls and design notes. |
| [`growth/`](growth/) | Growth and pricing experiments: referral, paywall and onboarding pages. |
| [`ideas/`](ideas/) | An early one-page idea board. |

`investor/` and `master/` are earlier explorations. They include ideas that are not in the current scope (paying creators early from a lender pool, post markets) and some local-currency amounts. What EVRA is building now is in the [testnet milestones](https://github.com/evraworld/evra/blob/main/docs/MILESTONES.md).

## Run them

They are static pages with no build step. Serve this folder and open a demo:

```bash
npx http-server . -p 4192
# http://localhost:4192/evra-world/
```
