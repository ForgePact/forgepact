# Architecture

ForgePact is two pieces: one Solidity contract and one static web app. There
is no backend, no database, and no indexer. Every number the interface shows
is read from the contract or its event log over the public LitVM RPC.

## Contract (`contracts/ForgePact.sol`)

- **Agreements** hold buyer, seller, title, description, total, status, and
  an array of milestones (title, amount, deadline, review period, state,
  delivery note).
- **States.** Milestone: `Pending → Delivered → Released | Refunded`.
  Agreement: `Created → Active → Completed | Closed`, or `Cancelled` before
  funding. `Completed` means every milestone was paid; `Closed` means all
  settled with at least one refund.

```mermaid
stateDiagram-v2
    [*] --> Created: createAgreement
    Created --> Active: fundAgreement (exact total)
    Created --> Cancelled: cancelAgreement (buyer, pre-funding)
    Active --> Completed: all milestones released
    Active --> Closed: all settled, at least one refunded
    state Milestone {
        [*] --> Pending
        Pending --> Delivered: markDelivered (seller)
        Delivered --> Released: approveMilestone (buyer)
        Delivered --> Released: claimMilestone (seller, after review)
        Pending --> Refunded: refundMilestone (buyer, after deadline)
    }
```

There is no transition from `Delivered` to `Refunded`, and no owner/admin
function anywhere in the contract.
- **Money flow.** `fundAgreement` locks the exact total. Approval, claim,
  and refund credit a `withdrawable` balance (pull payment); `withdraw`
  pays it out with checks-effects-interactions and a reentrancy guard.
- **Indexes.** Per-user buyer/seller agreement lists and incrementally
  maintained platform statistics let the UI render dashboards with a handful
  of `eth_call`s.
- **Events.** Every state change emits an event; the Activity feed is the
  event log, scanned from the deployment block in chunks.

Compiled with solc 0.8.26, optimizer 200 runs, `viaIR` (the create function
carries enough parameters to need it), Shanghai EVM.

## Frontend (`frontend/`)

React 19 + TypeScript + Vite + Tailwind CSS + Ethers v6 + Lucide icons.

- **Routing** is hash-based (`#/dashboard`, `#/agreement/3`, …) so the
  static build works on any host without rewrite rules.
- **Reads** go through a public `JsonRpcProvider` — visitors without a
  wallet see live statistics, agreements, and activity.
- **Writes** go through the injected wallet (MetaMask, Rabby, or any EVM
  wallet). The app detects the wrong chain and adds/switches to LitVM
  LiteForge (4441) automatically.
- **Transaction UX** distinguishes signing, pending, confirmed, and failed
  states, always with an explorer link. Revert reasons are surfaced in plain
  language.
- **Pages:** landing, dashboard, create agreement, agreement details, my
  agreements, activity, documentation, profile (withdrawable balance +
  on-chain record as reputation).

## Data flow

```
Browser ──eth_call / eth_getLogs──▶ LitVM RPC ──▶ ForgePact contract
   │                                                    ▲
   └── wallet-signed transactions ──────────────────────┘
```

## Deployment record

See `deployments/liteforge.json` for the contract address and deploy
transaction, and `deployments/test-results.json` for the live test run.
