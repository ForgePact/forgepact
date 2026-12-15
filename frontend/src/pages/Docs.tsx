import { CHAIN, CONTRACT, explorerAddr, explorerTx } from '../lib/chain';
import { SUITE } from '../lib/suite';
import { SectionTitle } from '../components/ui';

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-mist">{children}</div>
    </section>
  );
}

export default function Docs() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <SectionTitle
        kicker="Documentation"
        title="How ForgePact works, in the open"
        body="Everything below describes the deployed contract as it actually behaves. If the interface and this page ever disagree, the contract wins."
      />

      <div className="mt-10 space-y-4">
        <Block title="The escrow flow: Create → Fund → Deliver → Approve → Release">
          <ol className="list-decimal space-y-2 pl-5">
            <li><strong className="text-fog">Create.</strong> The buyer defines the seller, title, scope, and 1–20 milestones. Each milestone has an amount, a delivery deadline, and a review period.</li>
            <li><strong className="text-fog">Fund.</strong> The buyer locks the exact total in escrow. Partial funding is impossible; the seller can verify the full amount is locked before starting.</li>
            <li><strong className="text-fog">Deliver.</strong> The seller marks a milestone delivered with a note — a link to the work, a commit, a file reference.</li>
            <li><strong className="text-fog">Approve.</strong> The buyer approves to release payment immediately. If the buyer stays silent past the review period, the seller claims directly — approval by clock.</li>
            <li><strong className="text-fog">Release.</strong> The milestone slice lands in the seller's withdrawable balance inside the contract (pull payment); one withdrawal moves everything to the seller's wallet.</li>
            <li><strong className="text-fog">Safety exits.</strong> A milestone that passes its deadline undelivered can be refunded by the buyer. Delivered milestones can never be refunded.</li>
          </ol>
        </Block>

        <Block title="Who can do what">
          <ul className="list-disc space-y-2 pl-5">
            <li>Only the buyer can fund, cancel (before funding), approve, or refund.</li>
            <li>Only the assigned seller can mark delivery or claim after the review period.</li>
            <li>Nobody can release a milestone before delivery, refund a delivered milestone, or withdraw another user's balance.</li>
            <li>The contract has no owner and no admin functions. There is no pause switch and no upgrade path — the rules you fund under are the rules that settle.</li>
          </ul>
        </Block>

        <Block title="Contract architecture">
          <p>
            A single Solidity contract, <span className="num text-fog">ForgePact</span>, deployed on{' '}
            {CHAIN.name} (chain {CHAIN.id}) at{' '}
            <a className="num text-violet-soft hover:underline break-all" href={explorerAddr(CONTRACT)} target="_blank" rel="noreferrer">
              {CONTRACT}
            </a>.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Agreements and milestones are stored on-chain; per-user indexes power the dashboard without an off-chain database.</li>
            <li>Payments use the pull pattern with checks-effects-interactions and a reentrancy guard, so a receiver that rejects transfers cannot block settlement.</li>
            <li>Platform statistics (volume, released, refunded, completed milestones) are maintained incrementally and read by this interface directly — no indexer, no invented numbers.</li>
            <li>Every state change emits an event; the Activity feed is those events, each linked to its transaction.</li>
            <li>Plain transfers to the contract revert. Money only enters through funding, so accounting cannot drift.</li>
          </ul>
        </Block>

        <Block title="Security assumptions and limits">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-fog">Not audited.</strong> This is a testnet deployment. The test suite covers the full lifecycle and illegal transitions, but that is not a substitute for an audit.</li>
            <li><strong className="text-fog">Delivery is a claim, not proof.</strong> The contract records that the seller says work is delivered and where. Judging quality is the buyer's job during the review period — choose review periods long enough to actually inspect the work.</li>
            <li><strong className="text-fog">Deadlines are mechanical.</strong> A seller who delivers one minute after the deadline can still be refunded if the buyer acts first. Agree on realistic deadlines.</li>
            <li><strong className="text-fog">Testnet asset.</strong> zkLTC on LiteForge is free from the faucet and has no monetary value. Nothing here is financial advice.</li>
          </ul>
        </Block>

        <Block title="Using ForgePact">
          <ol className="list-decimal space-y-2 pl-5">
            <li>Install MetaMask or Rabby and connect. The app will add the LitVM LiteForge network for you.</li>
            <li>Get free zkLTC from the <a className="text-violet-soft hover:underline" href={CHAIN.faucet} target="_blank" rel="noreferrer">LiteForge faucet</a> (0.05 zkLTC every 24 hours).</li>
            <li>As a buyer: create an agreement with the seller's address, fund it, then approve milestones as work arrives.</li>
            <li>As a seller: watch My Agreements for work assigned to you, deliver with a clear note, and withdraw released funds from your profile.</li>
          </ol>
        </Block>

        <Block title="Accounts: Gmail, X, and your seed phrase">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-fog">Sign in your way.</strong> MetaMask/Rabby, or a ForgePact account: a wallet created in your browser, locked with your password (PBKDF2 + AES-256-GCM), auto-locking after 15 minutes. No extension needed to escrow, swap, or claim the faucet.</li>
            <li><strong className="text-fog">Seed phrase = the account.</strong> Backup is forced at creation: write the 12 words on paper, confirm three of them, optionally download an encrypted backup file. ForgePact has no server and never receives your seed. Anyone asking for it is scamming.</li>
            <li><strong className="text-fog">Edit profile.</strong> Nickname, photo, connected X and Gmail live in Edit Profile. They are stored locally in your browser, bound to your wallet — not on-chain, not visible to other visitors — and exportable as JSON.</li>
            <li><strong className="text-fog">Honest statuses.</strong> Until the project owner configures Google/X OAuth client IDs and an email-code backend, the UI labels Gmail as not yet Google-verified, X linking as manual (post a code, paste the link), and X + email-code login as not yet active. Nothing is faked. Setup steps live in docs/auth-setup.md in the repository.</li>
            <li><strong className="text-fog">Embedded wallet risk.</strong> A browser wallet inherits browser/device risk. Testnet only; keep large mainnet funds in MetaMask/Rabby or a hardware wallet.</li>
          </ul>
        </Block>

        <Block title="Verify it yourself">
          <ul className="list-disc space-y-2 pl-5">
            <li>Verified contract source + ABI:{' '}
              <a className="num text-violet-soft hover:underline break-all" href={explorerAddr(CONTRACT) + '?tab=contract'} target="_blank" rel="noreferrer">{CONTRACT}</a>
              {' '}(Solidity v0.8.26, optimizer 200 runs, viaIR, Shanghai — exactly as deployed).</li>
            <li>Deploy transaction:{' '}
              <a className="num text-violet-soft hover:underline break-all" href={explorerTx('0xee5ccdb21e8480f70482669687c62de7d6661a77b2b427fdcdd96b0cc49a4442')} target="_blank" rel="noreferrer">0xee5ccdb2…a4442</a>.</li>
            <li>Live test suite: 29 of 30 assertions passed with two real wallets on LiteForge — approve, claim-after-review, refund-after-deadline, cancel, withdrawal accounting, and every illegal transition reverting. The one failure was a float-rounding bug in the test assertion itself; the on-chain value was exact.</li>
            <li>Source, tests, architecture, and the full security model live in the project repository (README + SECURITY.md + docs/architecture.md), linked from the submission.</li>
          </ul>
          <div className="rounded-xl border border-line bg-navy/50 p-4 font-mono text-xs leading-relaxed text-fog overflow-x-auto whitespace-pre">{`Milestone:  Pending ──deliver──▶ Delivered ──approve/claim──▶ Released
              │
              └──deadline passes, undelivered──▶ Refunded
Agreement:  Created ──fund──▶ Active ──all settled──▶ Completed / Closed
              └──cancel (before funding)──▶ Cancelled`}</div>
          <p>There is no path from Delivered to Refunded, and no function that lets anyone — including the deployer — move escrowed funds outside these transitions.</p>
        </Block>

        <Block title="No zkLTC? Start here">
          <ol className="list-decimal space-y-2 pl-5">
            <li>Install MetaMask or Rabby and connect — the app adds LitVM LiteForge (chain 4441) automatically.</li>
            <li>Open the <a className="text-violet-soft hover:underline" href={CHAIN.faucet} target="_blank" rel="noreferrer">official LiteForge faucet</a>, paste your address, claim 0.05 zkLTC. Free, once every 24 hours, no card.</li>
            <li>Gas costs a fraction of a cent per transaction, so one claim covers creating and funding several demo agreements.</li>
            <li>If your balance is zero, the Create page detects it and links you straight back to the faucet.</li>
          </ol>
        </Block>

        <Block title="Supporting modules (they serve the escrow flow)">
          <p>
            The escrow flow above is the product. The modules below are not
            separate products: each one supports that flow or the payment
            ecosystem around it, lives in the side menu, and is verified on the
            explorer without an owner:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-fog">DEX &amp; Liquidity (ForgeDEX)</strong> — payment-token liquidity so escrow proceeds in any token can be swapped into zkLTC; constant-product AMM (factory, pairs, router), 0.3% fee to LPs, LP tokens per pool. Router{' '}
              <a className="num text-violet-soft hover:underline" href={explorerAddr(SUITE.router) + '?tab=contract'} target="_blank" rel="noreferrer">{SUITE.router.slice(0, 10)}…</a>.
              Liquidity provision carries impermanent-loss risk.</li>
            <li><strong className="text-fog">Forge Token (FGE)</strong> — fixed-supply reference ERC-20, and <strong className="text-fog">WzkLTC</strong>, the 1:1 wrapped native asset used in pairs.</li>
            <li><strong className="text-fog">Token Launchpad (ForgeLaunchpad)</strong> — a launched token can immediately pay an escrow agreement via multi-token escrow; permissionless fixed-supply launches with optional same-transaction pool seeding. Launched tokens are unaudited and can be worthless or malicious; nothing is vetted.</li>
            <li><strong className="text-fog">Dispute &amp; Split (ForgeEscrow V2)</strong> — protection when the flow stalls and team releases, on top of advanced escrow: ERC-20 denomination, team split payments by basis points, optional arbiter dispute resolution. The original escrow contract is unchanged.</li>
            <li><strong className="text-fog">Invoice &amp; Retainer (ForgeInvoice / ForgeRetainer)</strong> — other ways to start an escrow payment: on-chain invoices with shareable payment links; payment creates and funds a core escrow agreement, payer rights forwarded through the invoice contract.</li>
            <li>Retainers are the recurring form: funded up front, claimed per period, future periods cancellable by the buyer.</li>
            <li><strong className="text-fog">Reputation &amp; NFT (ForgeCertificate / ForgeReputation)</strong> — trust evidence from completed agreements: ERC-721 proof-of-completion for settled agreements, metadata on-chain.</li>
            <li>The reputation score is read-only, computed from live escrow state: +25 completed as seller, +10 released milestone as seller, −15 refunded as seller, +5 milestone paid as buyer, floored at 0.</li>
          </ul>
          <p>
            Wallet &amp; Faucet support onboarding (embedded wallet, free zkLTC to try the flow). All supporting contracts were tested live on LiteForge with real
            transactions (swaps both directions, add/remove liquidity, token
            launch + trade, split release, both dispute outcomes, invoice
            payment, retainer claim, certificate mint). Results and tx hashes
            are in the repository (deployments/test-results-suite.json).
          </p>
        </Block>

        <Block title="Why LitVM">
          <p>
            Litecoin has been securing value with proof of work since 2011. LitVM
            makes that hard money programmable as zkLTC inside an EVM environment,
            with fees low enough that escrowing a single design milestone is
            economical. ForgePact is built for that world: agreements settled in an
            asset neither party has to take on faith.
          </p>
        </Block>
      </div>
    </div>
  );
}
