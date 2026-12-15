# Security model

ForgePact is testnet software and has **not been audited**. This document
states what the contract does and does not guarantee.

## Guarantees enforced by the contract

- **No custodian.** The contract has no owner, no admin functions, no pause
  switch, and no upgrade path. Escrowed funds move only by the milestone
  rules below.
- **Only the buyer** can fund, cancel (before funding), approve a milestone,
  or refund an undelivered milestone past its deadline.
- **Only the assigned seller** can mark a milestone delivered or claim it
  after the review period.
- **No early release.** A milestone cannot be paid before it is marked
  delivered.
- **No clawback of delivered work.** A delivered milestone cannot be
  refunded, under any circumstances.
- **No hostage-taking.** If the buyer does not respond within the review
  period after delivery, the seller claims payment directly.
- **Exact funding.** Agreements fund at exactly the agreed total — no
  partial funding, no overpayment accounting.
- **Pull payments.** Released and refunded amounts are credited to a
  withdrawable balance; withdrawal follows checks-effects-interactions with
  a reentrancy guard. A receiver that rejects transfers cannot block
  settlement for anyone else.
- **Accounting cannot drift.** Plain transfers to the contract revert; money
  enters only through `fundAgreement` and leaves only through `withdraw`.
- **Input validation.** Zero-address and self-dealing sellers, empty or
  oversized titles/descriptions/notes, zero amounts, past deadlines,
  out-of-range review periods, and milestone counts outside 1–20 all revert.

## Assumptions and limitations

- **Delivery is a claim, not proof.** The contract records that the seller
  says work is delivered and where it can be inspected. Judging quality is
  the buyer's responsibility during the review period. Choose review periods
  long enough to actually inspect the work.
- **Deadlines are mechanical.** A milestone delivered after its deadline can
  still be refunded if the buyer acts first. Agree on realistic deadlines.
- **No dispute arbitration in the core contract.** The review-period claim
  and deadline refund are its entire dispute system. Parties who want a
  judge use ForgeEscrow V2 with an arbiter both sides name up front; that
  arbiter is trusted by construction and can decide either way.
- **Key loss is final.** If a party loses their wallet key, their role in an
  agreement cannot be reassigned.
- **Testnet asset.** zkLTC on LitVM LiteForge is free testnet currency with
  no monetary value. Do not deploy this contract to a value-bearing network
  without an independent audit.

## Testing

`test/e2e_test.py` exercises the full lifecycle on the live testnet with two
wallets and asserts that illegal transitions revert. See
`deployments/test-results.json` for the latest run and transaction hashes.

## Reporting

Found an issue? Open a GitHub issue on this repository. Please do not test
exploits against agreements you do not own.

## Companion suite risks

- **AMM / liquidity.** ForgeDEX is a constant-product AMM. Liquidity
  providers bear impermanent loss and the risk that a paired token becomes
  worthless. Swap quotes move with pool size; slippage protection is the
  caller's setting. There is no admin, no fee switch, and no way to pause
  a pool — including a malicious one.
- **Launchpad tokens are unvetted.** Anyone can launch any token with any
  name. A launchpad token can imitate a real project, have no liquidity,
  or be abandoned by its creator, who keeps the unseeded supply and the
  initial LP tokens and can remove that liquidity at any time (a "rug").
  Nothing here is financial advice; testnet tokens have no value.
- **ERC-20 escrow trusts the token.** ForgeEscrow V2 rejects
  fee-on-transfer tokens at funding, but a malicious token contract can
  still misbehave (freeze transfers, lie about balances). Only escrow
  tokens you have inspected; source verification helps, it does not bless.
- **Arbiter trust.** In ForgeEscrow V2 the named arbiter alone decides
  disputed milestones. Choose someone both sides actually trust, or leave
  the arbiter unset and rely on the claim/refund clocks.
- **Invoice proxy.** ForgeInvoice acts as buyer of the escrow agreement it
  creates and forwards approve/refund/withdraw to the payer. The seller
  delivers and claims against the core escrow as usual.
- **Retainer clocks.** Periods are mechanical timestamps; a cancelled
  retainer refunds only not-yet-due periods, due periods stay claimable.
- **Reputation is a formula, not a judgment.** It counts settled
  milestones from public state. Wash agreements between your own wallets
  can inflate it; treat it as a record, not a guarantee.

## Accounts, embedded wallet, and profile risks

- **Embedded wallet.** The ForgePact account is a browser wallet: the seed
  phrase is encrypted with the user's password (PBKDF2-HMAC-SHA256, 210k
  iterations, AES-256-GCM) and stored only in that browser's localStorage.
  It is never transmitted anywhere. Its risk is therefore device/browser
  risk: malware, a malicious extension, XSS, or a shared computer can
  compromise it in ways a hardware wallet or MetaMask would resist.
  Auto-lock after 15 minutes of inactivity. Testnet only — do not use it
  for large mainnet funds.
- **Seed backup is the only recovery.** ForgePact cannot reset passwords
  or recover accounts. Losing both the device and the seed backup loses
  the account permanently. Anyone asking for a seed phrase is scamming.
- **Profile data is local.** Nickname, photo, and connected X/Gmail status
  are stored in the browser per wallet address, not on-chain and not
  visible to other visitors. Manual X linking (posting a code) is an
  attestation aid, not cryptographic proof, and is labelled "manual".
  Gmail addresses are labelled unverified until Google OAuth is configured
  by the owner (see docs/auth-setup.md); email-code login stays inactive
  until an owner-run backend exists. The UI never claims a verification
  or an email that did not happen.
