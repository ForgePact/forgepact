import { useEffect, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Clock3, FileSignature, HandCoins, Lock,
  ShieldCheck, Timer, Undo2, Wallet,
} from 'lucide-react';
import {
  Agreement, CHAIN, CONTRACT, explorerAddr, fetchAgreement, fetchStats,
  fmtZk, readContract, shortAddr,
} from '../lib/chain';
import { useWallet } from '../lib/wallet';
import { AgreementBadge, MilestoneBadge, SectionTitle } from '../components/ui';

type Stats = Awaited<ReturnType<typeof fetchStats>>;

const STEPS = [
  {
    icon: FileSignature,
    title: 'Agree the work',
    body: 'Buyer and seller define the job as milestones — each with its own amount, delivery deadline, and review period. The terms live in the contract, not in a chat thread.',
  },
  {
    icon: Lock,
    title: 'Lock the payment',
    body: 'The buyer funds the full amount into escrow on LitVM. The seller can see the money is there before writing a line of code or opening a design file.',
  },
  {
    icon: CheckCircle2,
    title: 'Deliver and approve',
    body: 'The seller marks a milestone delivered with a link to the work. The buyer approves, and that slice of the payment is released immediately.',
  },
  {
    icon: HandCoins,
    title: 'Get paid, no chasing',
    body: 'Released funds land in the seller\u2019s withdrawable balance. One withdrawal, straight to their wallet. No invoices, no net-30, no platform holding the float.',
  },
];

const PROTECTIONS = [
  {
    icon: Timer,
    title: 'Silent client? Seller still gets paid',
    body: 'Every milestone carries a review period. If the buyer never responds after delivery, the seller claims the payment directly once the clock runs out.',
  },
  {
    icon: Undo2,
    title: 'No delivery? Buyer gets it back',
    body: 'A milestone that misses its deadline undelivered can be refunded by the buyer. Delivered work, however, can never be clawed back.',
  },
  {
    icon: ShieldCheck,
    title: 'No custodian, no admin key',
    body: 'The contract has no owner. Nobody — not even the team that deployed it — can move escrowed funds outside the rules both parties agreed to.',
  },
];

const USE_CASES = [
  ['Freelance development', 'Ship a feature, get the milestone released. The client\u2019s money was locked before you started.'],
  ['Design & creative work', 'Concepts, revisions, final files — each stage funded up front, each stage paid on approval.'],
  ['Agencies & subcontractors', 'Split a client engagement into verifiable stages with an on-chain paper trail both sides can audit.'],
  ['Small business services', 'Websites, branding, marketing deliverables for clients you have never met, without payment risk.'],
];

const FAQ = [
  ['What does ForgePact cost?', 'Nothing beyond LitVM gas, which is a fraction of a cent per transaction. There is no platform fee taken from escrow.'],
  ['Who holds the money?', 'The smart contract. Funds move only when a milestone is approved, claimed after its review period, or refunded after a missed deadline.'],
  ['What if the buyer refuses to approve good work?', 'They cannot block payment forever. Once the review period passes after delivery, the seller claims the milestone directly.'],
  ['What if the seller never delivers?', 'After the milestone deadline, the buyer refunds that milestone in full. Other milestones are unaffected.'],
  ['Which network and currency?', 'LitVM LiteForge testnet (chain 4441), settled in zkLTC. Testnet zkLTC is free from the faucet and has no monetary value.'],
  ['Is the contract audited?', 'No. It is a testnet deployment with a public test suite and a documented security model. Do not use it for mainnet funds.'],
];

export default function Landing({ go }: { go: (route: string) => void }) {
  const w = useWallet();
  const [stats, setStats] = useState<Stats | null>(null);
  const [latest, setLatest] = useState<Agreement | null>(null);
  useEffect(() => {
    fetchStats().then(setStats).catch(() => {});
    (async () => {
      try {
        const count = Number(await readContract().agreementCount());
        if (count > 0) setLatest(await fetchAgreement(count - 1));
      } catch { /* hero card is decorative if RPC is down */ }
    })();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:pt-24">
         <div className="grid items-center gap-12 lg:grid-cols-[1.12fr_0.88fr]">
          <div className="animate-rise">
            <span className="chip !border-violet/40 text-violet-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan animate-pulseDot" />
              Live on LitVM LiteForge testnet
            </span>
            <h1 className="mt-6 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Work agreements where the money is{' '}
              <span className="text-violet-soft">already locked in</span>.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-mist">
              ForgePact is milestone escrow for freelancers and their clients.
              The buyer locks payment in a smart contract on LitVM; the seller
              delivers stage by stage; each approved milestone releases its
              slice automatically. Nobody has to trust anybody.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {w.address ? (
                <button className="btn-primary !px-6 !py-3" onClick={() => go('create')}>
                  Create an agreement <ArrowRight size={16} />
                </button>
              ) : (
                <button className="btn-primary !px-6 !py-3" onClick={w.connect} disabled={w.connecting}>
                  <Wallet size={16} /> Connect wallet
                </button>
              )}
              <button className="btn-ghost !px-6 !py-3" onClick={() => go('dashboard')}>
                View live dashboard
              </button>
            </div>
            {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}
          </div>

          {latest && (
            <button onClick={() => go(`agreement/${latest.id}`)}
                    className="card group hidden p-6 text-left transition hover:border-violet/40 lg:block animate-rise">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan">
                  Latest agreement, live
                </span>
                <AgreementBadge status={latest.status} />
              </div>
              <div className="mt-4 font-display text-xl font-bold">{latest.title}</div>
              <div className="mt-1 text-xs text-mist num">
                {shortAddr(latest.buyer)} → {shortAddr(latest.seller)} · #{latest.id}
              </div>
              <div className="mt-5 space-y-3">
                {latest.milestones.map((m, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-navy/60 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{m.title}</div>
                      <div className="num text-xs text-mist">{fmtZk(m.amount)} zkLTC</div>
                    </div>
                    <MilestoneBadge state={m.state} />
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between text-sm">
                <span className="text-mist">Locked in escrow</span>
                <span className="num font-display font-bold">{fmtZk(latest.totalAmount)} zkLTC</span>
              </div>
              <div className="mt-3 text-xs text-violet-soft opacity-0 transition group-hover:opacity-100">
                Open agreement →
              </div>
            </button>
          )}
         </div>

          {/* Live numbers from the contract */}
          <div className="mt-14 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Escrow volume', stats ? `${fmtZk(stats.volume)} zkLTC` : '—', 'funded on-chain, lifetime'],
              ['Currently locked', stats ? `${fmtZk(stats.escrowed)} zkLTC` : '—', 'in unsettled milestones'],
              ['Agreements', stats ? String(stats.agreements) : '—', `${stats?.active ?? '—'} active right now`],
              ['Milestones paid', stats ? String(stats.completedMilestones) : '—', stats ? `${fmtZk(stats.released)} zkLTC released` : ''],
            ].map(([label, value, sub]) => (
              <div key={label} className="card px-5 py-4">
                <div className="text-xs font-medium uppercase tracking-wider text-mist">{label}</div>
                <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold num whitespace-nowrap">{value}</div>
                <div className="mt-0.5 text-xs text-mist">{sub}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-mist">
            Read live from the contract at{' '}
            <a className="text-violet-soft hover:underline num" href={explorerAddr(CONTRACT)} target="_blank" rel="noreferrer">
              {CONTRACT.slice(0, 10)}…{CONTRACT.slice(-6)}
            </a>{' '}
            — not marketing numbers.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <SectionTitle
          kicker="How it works"
          title="Four steps, zero trust required"
          body="The classic freelance standoff — client wants the work first, freelancer wants payment first — disappears when the contract holds the money and both sides can see it."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card p-6">
              <div className="flex items-center justify-between">
                <s.icon size={22} className="text-cyan" />
                <span className="font-display text-sm font-bold text-mist/60">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-base font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Protections */}
      <section className="border-y border-line bg-navy/50">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <SectionTitle
            kicker="Built for both sides"
            title="The rules protect whoever did their part"
            body="Escrow only works if neither party can game it. ForgePact's release conditions are mechanical: delivery, approval, clocks, and deadlines."
          />
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {PROTECTIONS.map((p) => (
              <div key={p.title} className="card p-6">
                <p.icon size={22} className="text-violet-soft" />
                <h3 className="mt-4 font-display text-base font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mist">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <SectionTitle kicker="Use cases" title="Where milestone escrow earns its keep" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {USE_CASES.map(([title, body]) => (
            <div key={title} className="card flex gap-4 p-6">
              <Clock3 size={20} className="mt-0.5 shrink-0 text-cyan" />
              <div>
                <h3 className="font-display text-base font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mist">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why LitVM */}
      <section className="border-y border-line bg-navy/50">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2">
          <SectionTitle
            kicker="Why LitVM"
            title="Hard money, finally programmable"
            body="Litecoin has secured value with proof of work since 2011 — scarce, decentralized, boring in the best way. LitVM brings that money into an EVM environment as zkLTC, so agreements like these can settle in an asset people already trust, with fees low enough for a single milestone to make sense."
          />
          <div className="card p-6">
            <h3 className="font-display text-base font-semibold">Network</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ['Chain', `${CHAIN.name} · ${CHAIN.id}`],
                ['Settlement asset', 'zkLTC'],
                ['Contract', CONTRACT],
                ['Faucet', 'Free testnet zkLTC every 24h'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4">
                  <dt className="text-mist">{k}</dt>
                  <dd className="text-right num text-fog break-all">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex gap-3">
              <a className="btn-ghost" href={CHAIN.faucet} target="_blank" rel="noreferrer">Get testnet zkLTC</a>
              <a className="btn-ghost" href={explorerAddr(CONTRACT)} target="_blank" rel="noreferrer">View contract</a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <SectionTitle kicker="FAQ" title="Straight answers" />
        <div className="mt-10 grid gap-4 lg:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <div key={q} className="card p-6">
              <h3 className="font-display text-base font-semibold">{q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{a}</p>
            </div>
          ))}
        </div>
        <div className="card mt-12 flex flex-col items-start justify-between gap-5 p-8 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-2xl font-bold">Put your next agreement in escrow.</h3>
            <p className="mt-1 text-sm text-mist">Free on testnet. Two minutes from wallet connect to funded milestones.</p>
          </div>
          <button className="btn-primary !px-6 !py-3 shrink-0" onClick={() => go(w.address ? 'create' : 'dashboard')}>
            {w.address ? 'Create an agreement' : 'Explore the app'} <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}
