# ForgePact

**Milestone escrow for freelance work, settled in zkLTC on LitVM.**

The classic freelance standoff — the client wants the work first, the
freelancer wants payment first — exists because neither side can verify the
other will hold up their end. ForgePact removes the standoff: the buyer locks
the full payment in a smart contract, the seller delivers stage by stage, and
each approved milestone releases its slice automatically. A silent client
cannot hold delivered work hostage (the seller claims after the review
period), and a seller who never delivers cannot keep the money (the buyer
refunds after the deadline).

![ForgePact landing page](screenshot.png)
![ForgePact dashboard](screenshot-dashboard.png)

## Live deployment (testnet)

| | |
|---|---|
| Network | LitVM LiteForge Testnet |
| Chain ID | 4441 |
| Settlement asset | zkLTC (free from the [faucet](https://faucet.testnet.liteforge.zeeve.net/)) |
| Contract | [`0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1`](https://explorer.testnet.liteforge.zeeve.net/address/0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1) |
| Deploy tx | [`0xee5ccdb2…a4442`](https://explorer.testnet.liteforge.zeeve.net/tx/0xee5ccdb21e8480f70482669687c62de7d6661a77b2b427fdcdd96b0cc49a4442) |
| RPC | `https://rpc.testnet.liteforge.zeeve.net/` |
| Explorer | https://explorer.testnet.liteforge.zeeve.net |

Testnet software. Not audited. zkLTC on LiteForge has no monetary value.

## How it works

1. **Create** — the buyer defines the seller, scope, and 1–20 milestones.
   Each milestone has an amount, a delivery deadline, and a review period.
2. **Fund** — the buyer locks the exact total in escrow. Partial funding is
   impossible, so the seller can verify the full amount before starting.
3. **Deliver** — the seller marks a milestone delivered with a note pointing
   at the work.
4. **Approve or claim** — the buyer approves to release payment immediately.
   If the buyer stays silent past the review period, the seller claims
   directly.
5. **Refund** — a milestone that misses its deadline undelivered can be
   refunded by the buyer. Delivered milestones can never be refunded.
6. **Withdraw** — released and refunded amounts collect in a withdrawable
   balance (pull payment) and are withdrawn in one transaction.

The contract has **no owner and no admin functions**. Nobody — including the
deployer — can move escrowed funds outside these rules.

## Repository layout

```
contracts/ForgePact.sol   Milestone escrow contract (Solidity 0.8.26)
frontend/                 React + TypeScript + Vite + Tailwind + Ethers v6
scripts/                  Compile, deploy, and screenshot helpers
test/e2e_test.py          Live testnet lifecycle + access-control suite
deployments/              Deployment record and test results
docs/                     Architecture notes
SECURITY.md               Security model, assumptions, limitations
```

## Run the frontend locally

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in frontend/dist
```

The app reads the deployed contract directly over the public LitVM RPC — no
backend, no indexer, no API keys. Connect MetaMask or Rabby; the app adds the
LiteForge network automatically. Get free zkLTC from the
[faucet](https://faucet.testnet.liteforge.zeeve.net/) (0.05 every 24 hours).

## Deploy the web app

The production build is fully static (`frontend/dist`), with hash routing, so
it works on any static host without rewrite rules:

- **Vercel:** import the repo, set root directory to `frontend`, framework
  preset Vite. Or `cd frontend && npx vercel deploy --prod`.
- **GitHub Pages:** build, then publish `frontend/dist` (the Vite `base` is
  already `./`, so project pages work).
- **Surge / Netlify / Cloudflare Pages:** point them at `frontend/dist`.

## Compile and deploy the contract

```bash
node scripts/compile.js     # solc-js, viaIR, writes build.json
```

Deployment and tests sign locally and broadcast to the LiteForge RPC; the
deployer key is read from an environment-provided file path, never hardcoded.
See `scripts/deploy.py` and `.env.example`.

## Tests

`test/e2e_test.py` runs the full lifecycle against the live testnet with two
real wallets: create, fund, deliver, approve, claim after review, refund
after deadline, cancel before funding, withdrawal accounting, platform
statistics, and revert checks for every illegal transition (wrong actor,
wrong amount, early claim, early refund, refunding delivered work, funding a
cancelled agreement, zero-address seller).

Latest run: **29/30 assertions passed**; the one failure was a float-rounding
bug in the test assertion itself (the on-chain value was exact), since fixed.
Full transaction hashes are in `deployments/test-results.json`.

## Why LitVM

Litecoin has secured value with proof of work since 2011 — scarce,
decentralized, boring in the best way. LitVM makes that hard money
programmable as zkLTC in an EVM environment, with fees low enough that
escrowing a single design milestone is economical. ForgePact is built for
that world: work agreements settled in an asset neither party has to take on
faith.

## License

MIT — see [LICENSE](LICENSE).
