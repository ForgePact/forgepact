import { useEffect, useState } from 'react';
import {
  ArrowLeftRight, ArrowRight, Award, BookOpen, CheckCircle2, Droplets,
  ExternalLink, FileText, Gavel, HandCoins, Lock, Repeat, Rocket,
  ShieldCheck, Star, Timer, Undo2, Users, Wallet,
} from 'lucide-react';
import {
  CHAIN, CONTRACT, FAUCET, explorerAddr, fetchStats, fmtZk,
} from '../lib/chain';
import { SUITE } from '../lib/suite';
import { useWallet } from '../lib/wallet';

const SECTIONS = [
  ['intro', 'Introduction'],
  ['how', 'The escrow flow'],
  ['start', 'Get started'],
  ['suite', 'Supporting modules'],
  ['security', 'Security model'],
  ['contracts', 'Contracts'],
  ['faq', 'FAQ'],
] as const;

// Supporting modules only: each exists to serve the escrow payment flow,
// never as a headline product. One sentence of relation + one entry link.
const SUPPORT_ITEMS = [
  [ArrowLeftRight, 'DEX & Liquidity', 'Payment-token liquidity: get paid in any token, then swap escrow proceeds into zkLTC.', 'swap', 'Open swap'],
  [Rocket, 'Token Launchpad', 'A launched token can immediately be used to pay an escrow agreement (multi-token escrow).', 'launchpad', 'Open launchpad'],
  [FileText, 'Invoice & Retainer', 'Other ways to start an escrow payment: a shareable payment link, or recurring pay funded up front.', 'invoice', 'Open invoices'],
  [Gavel, 'Dispute & Split', 'Protection when the flow stalls — an agreed arbiter decides — and releases split across a team.', 'escrow-plus', 'Open advanced escrow'],
  [Star, 'Reputation & NFT', 'Trust evidence earned from completed agreements: an on-chain score and a completion certificate.', 'profile', 'Open profile'],
  [HandCoins, 'Wallet & Faucet', 'Onboarding without an extension, plus free zkLTC so anyone can try the flow.', 'faucet', 'Open faucet'],
] as const;

const FLOW = [
  ['Create agreement', 'Buyer', 'Defines the seller and the milestones — amount, deadline, review period. Terms live in the contract, not a chat thread.'],
  ['Fund', 'Buyer', 'Locks the exact total in escrow. The seller verifies the full amount is locked before starting work.'],
  ['Deliver', 'Seller', 'Marks a milestone delivered with a note pointing at the work. Delivered milestones can never be refunded.'],
  ['Approve', 'Buyer', 'Approves to release — or stays silent and the seller claims once the review period ends.'],
  ['Release', 'Contract', 'The slice lands in the seller\u2019s withdrawable balance automatically. No custodian, no admin key.'],
] as const;

const CONTRACT_ROWS: [string, string][] = [
  ['ForgePact escrow (core)', CONTRACT],
  ['ForgeFaucet + check-in', FAUCET],
  ['ForgeEscrow V2 (token · split · arbiter)', SUITE.escrowV2],
  ['ForgeDEX Router', SUITE.router],
  ['ForgeDEX Factory', SUITE.factory],
  ['ForgeLaunchpad', SUITE.launchpad],
  ['Forge Token (FGE)', SUITE.forgeToken],
  ['WzkLTC', SUITE.wzkltc],
  ['ForgeInvoice', SUITE.invoice],
  ['ForgeRetainer', SUITE.retainer],
  ['ForgeCertificate (NFT)', SUITE.certificate],
  ['ForgeReputation', SUITE.reputation],
];

/**
 * Docs-style entry page: visitors land here first, read what ForgePact is,
 * then press Launch App to enter the testnet application.
 */
export default function Intro({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [active, setActive] = useState<string>('intro');
  const [stats, setStats] = useState<Awaited<ReturnType<typeof fetchStats>> | null>(null);

  useEffect(() => { fetchStats().then(setStats).catch(() => {}); }, []);

  useEffect(() => {
    const onScroll = () => {
      let current = 'intro';
      for (const [id] of SECTIONS) {
        const el = document.getElementById(`intro-${id}`);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      }
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const jump = (id: string) => {
    document.getElementById(`intro-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mx-auto max-w-6xl px-5">
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        {/* Docs sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-28 py-12">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
              <BookOpen size={14} /> Documentation
            </div>
            <nav className="mt-4 space-y-0.5">
              {SECTIONS.map(([id, label]) => (
                <button key={id} onClick={() => jump(id)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                          active === id
                            ? 'bg-panel2 font-semibold text-paper'
                            : 'text-mist hover:bg-panel2/60 hover:text-paper'}`}>
                  {label}
                </button>
              ))}
            </nav>
            <button className="btn-primary mt-6 w-full !py-3" onClick={() => go('dashboard')}>
              Launch App <ArrowRight size={15} />
            </button>
            <p className="mt-3 text-xs leading-relaxed text-mist">
              Testnet application. No signup, free zkLTC from the faucet.
            </p>
          </div>
        </aside>

        {/* Docs content */}
        <div className="min-w-0 py-10 lg:py-12">
          {/* Mobile section chips */}
          <div className="mb-8 flex gap-1.5 overflow-x-auto lg:hidden">
            {SECTIONS.map(([id, label]) => (
              <button key={id} onClick={() => jump(id)}
                      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium ${
                        active === id ? 'border-violet/50 bg-panel2 text-paper' : 'border-line text-mist'}`}>
                {label}
              </button>
            ))}
          </div>

          <section id="intro-intro" className="scroll-mt-28">
            <span className="chip !border-violet/40 text-violet-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan animate-pulseDot" />
              Live on LitVM LiteForge testnet · chain {CHAIN.id}
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              ForgePact documentation
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mist">
              ForgePact is <strong className="text-fog">milestone escrow for freelance work</strong>,
              settled in zkLTC on LitVM. The client locks the full payment in a
              smart contract, the freelancer delivers stage by stage, and each
              approved milestone releases its slice automatically. Nobody has
              to trust anybody — the contract holds the money and the rules
              release it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button className="btn-primary !px-7 !py-3.5 text-base" onClick={() => go('dashboard')}>
                Launch App <ArrowRight size={17} />
              </button>
              <button className="btn-ghost !px-6 !py-3.5" onClick={() => go('create')}>
                Create an agreement
              </button>
              <a className="btn-ghost !px-6 !py-3.5" href={CHAIN.faucet} target="_blank" rel="noreferrer">
                Get free zkLTC
              </a>
            </div>
            {/* The one flow reviewers should remember */}
            <div className="mt-9 rounded-2xl border border-violet/30 bg-panel2/50 px-5 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan">
                The whole product, in one flow
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 font-display text-base font-bold sm:text-lg">
                {FLOW.map(([step], i) => (
                  <span key={step} className="inline-flex items-center gap-2">
                    <span>{step}</span>
                    {i < FLOW.length - 1 && <ArrowRight size={15} className="text-violet-soft" />}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Everything else in ForgePact exists to support this flow and the
                payment ecosystem around it.
              </p>
            </div>
            {stats && (
              <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Escrow volume', `${fmtZk(stats.volume)} zkLTC`],
                  ['Currently locked', `${fmtZk(stats.escrowed)} zkLTC`],
                  ['Agreements', String(stats.agreements)],
                  ['Milestones paid', String(stats.completedMilestones)],
                ].map(([label, value]) => (
                  <div key={label} className="card px-4 py-3.5">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-mist">{label}</div>
                    <div className="mt-1 font-display text-lg font-bold num whitespace-nowrap">{value}</div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-mist">
              Live from the escrow contract — not marketing numbers. This page is
              the documentation; the application itself is behind Launch App.
            </p>
          </section>

          <section id="intro-how" className="mt-16 scroll-mt-28">
            <h2 className="font-display text-3xl font-bold tracking-tight">The escrow flow</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-mist">
              Five steps. This is the product — every other module supports it.
            </p>
            <ol className="mt-7 space-y-0">
              {FLOW.map(([step, actor, body], i) => (
                <li key={step} className="relative flex gap-5 pb-7 last:pb-0">
                  {i < FLOW.length - 1 && (
                    <span className="absolute left-[19px] top-11 h-[calc(100%-44px)] w-px bg-violet/30" />
                  )}
                  <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-violet/50 bg-panel2 font-display text-sm font-bold text-violet-soft">
                    {i + 1}
                  </span>
                  <div className="min-w-0 pt-1.5">
                    <h3 className="font-display text-lg font-bold">
                      {step}{' '}
                      <span className="ml-1 align-middle text-[11px] font-semibold uppercase tracking-wider text-cyan">
                        {actor} acts
                      </span>
                    </h3>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-mist">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="card flex gap-3 p-5">
                <Timer size={19} className="mt-0.5 shrink-0 text-cyan" />
                <p className="text-sm leading-relaxed text-mist">
                  <strong className="text-fog">Silent client?</strong> After delivery, the
                  review clock protects the seller: no response means the seller claims.
                </p>
              </div>
              <div className="card flex gap-3 p-5">
                <Undo2 size={19} className="mt-0.5 shrink-0 text-cyan" />
                <p className="text-sm leading-relaxed text-mist">
                  <strong className="text-fog">No delivery?</strong> A milestone that misses
                  its deadline undelivered refunds to the buyer in full.
                </p>
              </div>
            </div>
          </section>

          <section id="intro-start" className="mt-16 scroll-mt-28">
            <h2 className="font-display text-3xl font-bold tracking-tight">Get started in 60 seconds</h2>
            <ol className="mt-6 space-y-3">
              {[
                ['Connect a wallet', 'MetaMask or Rabby. The app adds the LitVM LiteForge network (chain 4441) for you.'],
                ['Get free zkLTC', '0.05 zkLTC every 24 hours from the official faucet, or 0.01 daily from the ForgePact faucet with a 7-day check-in streak bonus.'],
                ['Create + fund an agreement', 'Pick a seller address, split the job into milestones, review the confirmation summary, lock the total.'],
                ['Watch it settle', 'Deliver, approve, claim or refund — every step is a transaction you can open in the explorer.'],
              ].map(([title, body], i) => (
                <li key={title} className="card flex gap-4 p-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet/20 font-display text-sm font-bold text-violet-soft">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-mist">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <button className="btn-primary !px-6 !py-3" onClick={() => go('dashboard')}>
                Launch App <ArrowRight size={15} />
              </button>
              {!w.address && (
                <button className="btn-ghost !px-6 !py-3" onClick={w.connect} disabled={w.connecting}>
                  <Wallet size={15} /> Connect wallet
                </button>
              )}
              <button className="btn-ghost !px-6 !py-3" onClick={() => go('faucet')}>
                <HandCoins size={15} /> Faucet + check-in
              </button>
            </div>
            {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}
          </section>

          <section id="intro-suite" className="mt-16 scroll-mt-28">
            <h2 className="font-display text-2xl font-bold tracking-tight">Supporting modules</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist">
              Not separate products — each one serves the escrow flow above or the
              payment ecosystem around it. They live in the side menu inside the app;
              escrow keeps the main navigation.
            </p>
            <div className="card mt-6 divide-y divide-line">
              {SUPPORT_ITEMS.map(([Icon, title, body, route, cta]) => (
                <button key={title} onClick={() => go(route)}
                        className="flex w-full items-start gap-3.5 px-5 py-4 text-left transition hover:bg-panel2/60">
                  <Icon size={18} className="mt-0.5 shrink-0 text-cyan" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-sm font-semibold">{title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-mist">{body}</span>
                  </span>
                  <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs text-violet-soft">
                    {cta} <ArrowRight size={12} />
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section id="intro-security" className="mt-16 scroll-mt-28">
            <h2 className="font-display text-3xl font-bold tracking-tight">Security model</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ['No owner, no admin', 'No pause switch, no upgrade path, no privileged withdrawal in the escrow or its supporting contracts. The deployer has exactly the same power as you: none.'],
                ['Exact funding + pull payment', 'The buyer locks precisely the milestone total. Released funds collect in a withdrawable balance, so a receiver that rejects transfers cannot block settlement.'],
                ['Mechanical clocks', 'Claim after the review period, refund after the deadline, optional arbiter for disputes in advanced escrow. Rules settle, not people.'],
                ['Honest limits', 'Not audited. Delivery is the seller\u2019s claim — judging quality is the buyer\u2019s job during review. Testnet zkLTC has no monetary value; launched tokens are unaudited and can be worthless.'],
              ].map(([title, body]) => (
                <div key={title} className="card p-6">
                  <ShieldCheck size={20} className="text-cyan" />
                  <h3 className="mt-3 font-display text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mist">{body}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="intro-contracts" className="mt-16 scroll-mt-28">
            <h2 className="font-display text-3xl font-bold tracking-tight">Contracts</h2>
            <p className="mt-3 text-mist leading-relaxed">
              Every contract is deployed on {CHAIN.name} with source verified on
              the explorer (Solidity v0.8.26, optimizer 200 runs, viaIR, Shanghai).
            </p>
            <div className="card mt-6 divide-y divide-line">
              {CONTRACT_ROWS.map(([label, addr]) => (
                <a key={addr} href={explorerAddr(addr) + '?tab=contract'} target="_blank" rel="noreferrer"
                   className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 transition hover:bg-panel2/60">
                  <span className="text-sm font-medium">{label}</span>
                  <span className="num inline-flex items-center gap-1.5 text-xs text-violet-soft">
                    {addr.slice(0, 10)}…{addr.slice(-6)} <ExternalLink size={12} />
                  </span>
                </a>
              ))}
            </div>
          </section>

          <section id="intro-faq" className="mt-16 scroll-mt-28 pb-4">
            <h2 className="font-display text-3xl font-bold tracking-tight">FAQ</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ['What does it cost?', 'LitVM gas only — a fraction of a cent per transaction. No platform fee from escrow; the DEX charges the standard 0.3% to liquidity providers.'],
                ['Who holds the money?', 'The smart contract. Funds move only on approval, claim after review, refund after deadline, or an agreed arbiter\u2019s decision.'],
                ['Is this mainnet?', 'No — LitVM LiteForge testnet. zkLTC here is free from the faucet and has no monetary value.'],
                ['Where is the app?', 'Behind the Launch App button: create an agreement, fund it, and watch it settle. Supporting modules (swap, launchpad, invoices, faucet) sit in the side menu.'],
              ].map(([q, a]) => (
                <div key={q} className="card p-6">
                  <h3 className="font-display text-base font-semibold">{q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mist">{a}</p>
                </div>
              ))}
            </div>
            <div className="card mt-10 flex flex-col items-start justify-between gap-5 p-8 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-2xl font-bold">Ready to try it?</h3>
                <p className="mt-1 text-sm text-mist">Free on testnet. Two minutes from wallet connect to funded milestones.</p>
              </div>
              <button className="btn-primary shrink-0 !px-7 !py-3.5 text-base" onClick={() => go('dashboard')}>
                Launch App <ArrowRight size={17} />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
