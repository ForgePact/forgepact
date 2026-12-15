<p align="center"><img src="brand/forgepact-logo-512.png" alt="ForgePact logo" width="160" /></p>

# ForgePact

**Milestone escrow for freelance work, settled in zkLTC on LitVM.**

One flow is the product:

**Create agreement → Fund → Deliver → Approve → Release.**

Every other module (DEX, launchpad, invoice, retainer, dispute, split,
reputation, NFT, wallet, faucet) is a supporting module for that flow and
the payment ecosystem around it — not a separate headline product.

The classic freelance standoff — the client wants the work first, the
freelancer wants payment first — exists because neither side can verify the
other will hold up their end. ForgePact removes the standoff: the buyer locks
the full payment in a smart contract, the seller delivers stage by stage, and
each approved milestone releases its slice automatically. A silent client
cannot hold delivered work hostage (the seller claims after the review
period), and a seller who never delivers cannot keep the money (the buyer
refunds after the deadline).

![ForgePact documentation entry](screenshot-intro.png)
![ForgePact dashboard](screenshot-dashboard.png)

## Live deployment (testnet)

| | |
|---|---|
| Website | https://ansharr24.github.io/forgepact/ |
| Repository | https://github.com/ansharr24/forgepact |
| Network | LitVM LiteForge Testnet |
| Chain ID | 4441 |
| Settlement asset | zkLTC (free from the [faucet](https://faucet.testnet.liteforge.zeeve.net/)) |
| Contract | [`0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1`](https://explorer.testnet.liteforge.zeeve.net/address/0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1?tab=contract) — **source verified** on the explorer (Solidity v0.8.26, optimizer 200 runs, viaIR, Shanghai) |
| ABI | [`deployments/ForgePact.abi.json`](deployments/ForgePact.abi.json) |
| Faucet + check-in | [`0x2a6928a55187ae666e348fd60407465a1b3343cf`](https://explorer.testnet.liteforge.zeeve.net/address/0x2a6928a55187ae666e348fd60407465a1b3343cf?tab=contract) — **source verified**, ABI in [`deployments/ForgeFaucet.abi.json`](deployments/ForgeFaucet.abi.json) |
| Deploy tx | [`0xee5ccdb2…a4442`](https://explorer.testnet.liteforge.zeeve.net/tx/0xee5ccdb21e8480f70482669687c62de7d6661a77b2b427fdcdd96b0cc49a4442) |
| RPC | `https://rpc.testnet.liteforge.zeeve.net/` |
| Explorer | https://explorer.testnet.liteforge.zeeve.net |

Testnet software. Not audited. zkLTC on LiteForge has no monetary value.

The public site opens on a documentation/intro page; the testnet
application (dashboard, escrow, swap, launchpad, …) sits behind the
**Launch App** button. Escrow keeps the main navigation; companion modules
live in the side menu (hamburger, top right). Official X:
[@ForgePact](https://x.com/ForgePact) — the username is one constant,
`X_PROFILE` in `frontend/src/lib/chain.ts`; change it there and rebuild if
the final handle differs.

## Accounts: Gmail login, embedded wallet, profile, X

Sign-in options: MetaMask/Rabby, or a **ForgePact account** — an embedded
wallet created in the browser, seed phrase encrypted with the user's
password (PBKDF2-HMAC-SHA256 210k iterations → AES-256-GCM), stored only
in that browser, auto-lock after 15 minutes. Creation forces a seed-phrase
backup (write it down, confirm three words, optional encrypted backup
file); import/restore from seed is supported. The seed never leaves the
browser — there is no ForgePact server.

**Edit Profile** (nickname, photo, connected X + Gmail) is stored locally
per wallet address with JSON export/import; it is not on-chain and not
public. X linking today is manual (post a unique code, paste the link) and
labelled as such; Gmail is stored with an honest
"not yet Google-verified" status until the owner configures OAuth.

Optional owner-configured integrations — real Google sign-in, X OAuth,
and X + email-verification-code login (needs a tiny backend; a static
site cannot send email) — have ready integration points in
`frontend/src/lib/authConfig.ts` and exact setup steps + the email-code
API contract in [docs/auth-setup.md](docs/auth-setup.md). Nothing is faked
while they are unconfigured.

![ForgePact profile](screenshot-profile.png)

## Supporting modules (they serve the escrow flow)

These are not separate products. Each supports the
Create → Fund → Deliver → Approve → Release flow or the payment ecosystem
around it, lives in the app's side menu, and is source-verified on the
explorer with its ABI in `deployments/`:

- **DEX & Liquidity** — payment-token liquidity: get paid in any token,
  then swap escrow proceeds into zkLTC.
- **Token Launchpad** — a launched token can immediately be used to pay an
  escrow agreement (multi-token escrow).
- **Invoice & Retainer** — other ways to start an escrow payment: a
  shareable payment link, or recurring pay funded up front.
- **Dispute & Split** — protection when the flow stalls (agreed arbiter)
  and releases split across a team.
- **Reputation & NFT** — trust evidence earned from completed agreements.
- **Wallet & Faucet** — onboarding without an extension, plus free zkLTC
  so anyone can try the flow.

| Module | Contract | ABI |
|---|---|---|
| ForgeEscrow V2 — ERC-20 escrow, team splits, arbiter disputes | [0x42aa2cc1520d2fd1e135b5190287b439f5f0205c](https://explorer.testnet.liteforge.zeeve.net/address/0x42aa2cc1520d2fd1e135b5190287b439f5f0205c?tab=contract) | ABI [`deployments/ForgeEscrowV2.abi.json`](deployments/ForgeEscrowV2.abi.json) |
| ForgeDEX Router (AMM swaps + liquidity) | [0x98e754ed606a34012bbe4d1647eb02de44e5c882](https://explorer.testnet.liteforge.zeeve.net/address/0x98e754ed606a34012bbe4d1647eb02de44e5c882?tab=contract) | ABI [`deployments/ForgeRouter.abi.json`](deployments/ForgeRouter.abi.json) |
| ForgeDEX Factory (pair registry) | [0xc8ba16f396f4811071d5c9803012175acfe46235](https://explorer.testnet.liteforge.zeeve.net/address/0xc8ba16f396f4811071d5c9803012175acfe46235?tab=contract) | ABI [`deployments/ForgeFactory.abi.json`](deployments/ForgeFactory.abi.json) |
| ForgeLaunchpad (token launches + pool seeding) | [0x600aa9efe8897acebcb3b9967ca0c093f6368c53](https://explorer.testnet.liteforge.zeeve.net/address/0x600aa9efe8897acebcb3b9967ca0c093f6368c53?tab=contract) | ABI [`deployments/ForgeLaunchpad.abi.json`](deployments/ForgeLaunchpad.abi.json) |
| Forge Token (FGE, fixed supply) | [0x52f3808b21729f85659ecc8024ebd1790078a52b](https://explorer.testnet.liteforge.zeeve.net/address/0x52f3808b21729f85659ecc8024ebd1790078a52b?tab=contract) | ABI [`deployments/ForgeToken.abi.json`](deployments/ForgeToken.abi.json) |
| WzkLTC (wrapped native) | [0x281f2511e38f70b08e784264e4cf65373f87de7b](https://explorer.testnet.liteforge.zeeve.net/address/0x281f2511e38f70b08e784264e4cf65373f87de7b?tab=contract) | ABI [`deployments/WzkLTC.abi.json`](deployments/WzkLTC.abi.json) |
| ForgeInvoice (payment links into escrow) | [0xa5d224ed7888a266aafc271422fd17097a4eb32a](https://explorer.testnet.liteforge.zeeve.net/address/0xa5d224ed7888a266aafc271422fd17097a4eb32a?tab=contract) | ABI [`deployments/ForgeInvoice.abi.json`](deployments/ForgeInvoice.abi.json) |
| ForgeRetainer (recurring pay) | [0x08924511ae6bc1ff7b3a63314dc56d0accb9c32e](https://explorer.testnet.liteforge.zeeve.net/address/0x08924511ae6bc1ff7b3a63314dc56d0accb9c32e?tab=contract) | ABI [`deployments/ForgeRetainer.abi.json`](deployments/ForgeRetainer.abi.json) |
| ForgeCertificate (ERC-721 completion proof) | [0x2ae5f120ef0472354ac411799edb05c37eb84f29](https://explorer.testnet.liteforge.zeeve.net/address/0x2ae5f120ef0472354ac411799edb05c37eb84f29?tab=contract) | ABI [`deployments/ForgeCertificate.abi.json`](deployments/ForgeCertificate.abi.json) |
| ForgeReputation (on-chain score) | [0xf9ca6cb6c9184df83d775af1d475df1578d6f242](https://explorer.testnet.liteforge.zeeve.net/address/0xf9ca6cb6c9184df83d775af1d475df1578d6f242?tab=contract) | ABI [`deployments/ForgeReputation.abi.json`](deployments/ForgeReputation.abi.json) |

- **DEX:** constant-product AMM (x·y=k), 0.3% fee to LPs, LP ERC-20 per
  pair, slippage + deadline protection, multi-hop through WzkLTC.
- **Launchpad:** anyone launches a fixed-supply ERC-20 and can seed its
  first pool in the same transaction. No vetting — launched tokens are
  unaudited and can be worthless.
- **Advanced escrow:** pay in any ERC-20, split a release across a team by
  basis points, optional neutral arbiter for disputes. The core escrow
  contract above is unchanged.
- **Invoice:** share `#/invoice/<id>`; paying creates and funds a real core
  escrow agreement, payer rights forwarded through the invoice contract.
- **Retainer:** funded up front, claimed per period, future periods
  cancellable by the buyer.
- **Reputation:** +25 completed as seller, +10 released milestone as
  seller, −15 refunded as seller, +5 milestone paid as buyer, floored at 0,
  computed live from escrow state.
- **Certificates:** ERC-721 proof-of-completion for settled agreements,
  metadata generated on-chain.


## How it works — the escrow flow

1. **Create agreement** — the buyer defines the seller, scope, and 1–20 milestones.
   Each milestone has an amount, a delivery deadline, and a review period.
2. **Fund** — the buyer locks the exact total in escrow. Partial funding is
   impossible, so the seller can verify the full amount before starting.
3. **Deliver** — the seller marks a milestone delivered with a note pointing
   at the work.
4. **Approve** — the buyer approves to release payment immediately. If the
   buyer stays silent past the review period, the seller claims directly.
5. **Release** — the slice lands in the seller's withdrawable balance
   (pull payment) and is withdrawn in one transaction.

Safety exits: a milestone that misses its deadline undelivered can be
refunded by the buyer; delivered milestones can never be refunded.

The contract has **no owner and no admin functions**. Nobody — including the
deployer — can move escrowed funds outside these rules.

## Repository layout

```
contracts/ForgePact.sol   Milestone escrow contract (Solidity 0.8.26)
contracts/ForgeFaucet.sol Faucet + daily check-in streaks
contracts/ForgeDEX.sol    AMM factory + pair + router
contracts/ForgeLaunchpad.sol Token launches + pool seeding
contracts/ForgeEscrowV2.sol  ERC-20 escrow, team splits, arbiter disputes
contracts/ForgeSuite.sol  Invoice, retainer, certificate NFT, reputation
contracts/ForgeToken.sol  FGE reference ERC-20
contracts/WzkLTC.sol      Wrapped zkLTC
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
npm install                 # installs solc 0.8.26 (package.json)
node scripts/compile.js             # ForgePact  -> build.json
node scripts/compile.js ForgeFaucet # ForgeFaucet -> build-forgefaucet.json
node scripts/compile.js ForgeDEX    # any contracts/<Name>.sol -> build-<name>.json
python3 scripts/verify_suite.py     # verify suite sources on the explorer
```

Compiler settings are exactly what is verified on the explorer: Solidity
0.8.26, optimizer 200 runs, `viaIR`, Shanghai EVM. Recompiling reproduces
the deployed bytecode byte for byte.

Deployment and tests sign locally and broadcast to the LiteForge RPC; the
deployer key is read from an environment-provided file path, never hardcoded.
See `scripts/deploy.py` and `.env.example`.

## Faucet and daily check-in

New users should not stop at an empty wallet. The companion `ForgeFaucet`
contract ([`0x2a6928a55187ae666e348fd60407465a1b3343cf`](https://explorer.testnet.liteforge.zeeve.net/address/0x2a6928a55187ae666e348fd60407465a1b3343cf?tab=contract),
source verified on the explorer) runs
two mechanics inside the web app:

- **Faucet:** claim **0.01 zkLTC once per 24 hours** per address.
- **Daily check-in:** check in once a day, earn 10 points per check-in;
  a **7-day streak pays a 0.1 zkLTC bonus**, then the streak resets and
  starts again at day 1. A "day" is a rolling window: the next check-in
  unlocks 20 hours after the previous one, and the streak survives if you
  check in within 48 hours. Miss that window and the streak resets.

The pool is funded by the project and refilled from the
[official LiteForge faucet](https://faucet.testnet.liteforge.zeeve.net/);
anyone may top it up, and there is no owner withdrawal — pool funds can
only leave through the claim rules. The pool is small (testnet funds are
limited), the app shows its live balance, and claims revert honestly when
it cannot cover them. Per-address cooldowns cannot stop multi-wallet
claims; that Sybil limit is accepted for a testnet faucet.

## Security

Full model, assumptions, and limitations: [SECURITY.md](SECURITY.md).
Architecture and state machine: [docs/architecture.md](docs/architecture.md).
Not audited. Delivery is a seller claim, not proof of quality; deadlines
are mechanical; testnet zkLTC has no monetary value.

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

`scripts/deploy_suite.py` deploys and live-tests the companion suite with
real transactions: swaps both directions, add/remove liquidity, token
launch + pool seeding + trade, split release, both dispute outcomes,
invoice payment into escrow, retainer claim/cancel, certificate mint, and
reputation movement. Results: `deployments/test-results-suite.json`,
addresses: `deployments/suite.json`.

## Why LitVM

Litecoin has secured value with proof of work since 2011 — scarce,
decentralized, boring in the best way. LitVM makes that hard money
programmable as zkLTC in an EVM environment, with fees low enough that
escrowing a single design milestone is economical. ForgePact is built for
that world: work agreements settled in an asset neither party has to take on
faith.

## License

MIT — see [LICENSE](LICENSE).
