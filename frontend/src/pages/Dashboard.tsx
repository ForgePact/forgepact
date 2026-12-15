import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import {
  Agreement, CONTRACT, ChainEvent, explorerAddr, explorerTx, fetchAgreement, fetchEvents,
  fetchStats, fmtDateTime, fmtZk, readContract,
} from '../lib/chain';
import { AgreementCard } from '../components/AgreementCard';
import { Empty, Loading, Stat } from '../components/ui';

type Stats = Awaited<ReturnType<typeof fetchStats>>;

export function EventRow({ e, go }: { e: ChainEvent; go: (r: string) => void }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3.5">
      <span className="h-2 w-2 shrink-0 rounded-full bg-violet" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">
          {e.kind}
          {e.agreementId !== null && (
            <button className="ml-2 text-violet-soft hover:underline" onClick={() => go(`agreement/${e.agreementId}`)}>
              Agreement #{e.agreementId}
            </button>
          )}
          {e.milestone !== null && <span className="text-mist"> · milestone {e.milestone + 1}</span>}
        </div>
        <div className="text-xs text-mist">{e.timestamp ? fmtDateTime(e.timestamp) : ''} · block {e.blockNumber}</div>
      </div>
      {e.amount !== null && e.amount > 0n && (
        <span className="num shrink-0 text-sm font-semibold">{fmtZk(e.amount)} zkLTC</span>
      )}
      <a href={explorerTx(e.txHash)} target="_blank" rel="noreferrer"
         className="shrink-0 text-mist transition hover:text-paper" title="View transaction">
        <ExternalLink size={15} />
      </a>
    </div>
  );
}

export default function Dashboard({ go }: { go: (r: string) => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [events, setEvents] = useState<ChainEvent[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const s = await fetchStats();
        setStats(s);
        const count = Number(await readContract().agreementCount());
        const ids = Array.from({ length: count }, (_, i) => count - 1 - i).slice(0, 12);
        const list = await Promise.all(ids.map(fetchAgreement));
        setAgreements(list);
        setPendingApprovals(
          list.reduce((n, a) => n + a.milestones.filter((m) => m.state === 1).length, 0),
        );
        try {
          setEvents(await fetchEvents(12));
        } catch { /* activity is secondary; stats already loaded */ }
      } catch {
        setError('Could not read the LitVM RPC. Check your connection and reload.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="mx-auto max-w-6xl px-5 py-10"><Loading /></div>;

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="mb-5 text-sm text-mist">
        Live from the verified contract{' '}
        <a className="num text-violet-soft hover:underline" href={explorerAddr(CONTRACT) + '?tab=contract'} target="_blank" rel="noreferrer">
          {CONTRACT.slice(0, 10)}…{CONTRACT.slice(-6)}
        </a>{' '}
        on LitVM LiteForge — every number below is read on-chain.
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-mist">Every number below is read from the ForgePact contract on LitVM.</p>
        </div>
        <button className="btn-primary" onClick={() => go('create')}>
          New agreement <ArrowRight size={15} />
        </button>
      </div>

      {error && <div className="card mt-6 !border-rose/40 px-5 py-4 text-sm text-rose">{error}</div>}

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total escrow volume" value={stats ? `${fmtZk(stats.volume)} zkLTC` : '—'} sub="lifetime funded" />
        <Stat label="Locked in escrow" value={stats ? `${fmtZk(stats.escrowed)} zkLTC` : '—'} sub="awaiting delivery or approval" />
        <Stat label="Active agreements" value={stats?.active ?? '—'} sub={`${stats?.agreements ?? '—'} created in total`} />
        <Stat label="Milestones paid" value={stats?.completedMilestones ?? '—'}
              sub={stats ? `${fmtZk(stats.released)} zkLTC released · ${pendingApprovals} awaiting approval` : ''} />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="font-display text-lg font-semibold">Recent agreements</h2>
          <div className="mt-4 space-y-3">
            {agreements.length === 0 && (
              <Empty title="No agreements yet"
                     body="The first agreement created on this contract will appear here."
                     action={<button className="btn-primary" onClick={() => go('create')}>Create the first one</button>} />
            )}
            {agreements.map((a) => <AgreementCard key={a.id} a={a} go={go} />)}
          </div>
        </div>
        <div className="lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">Latest activity</h2>
          <div className="card mt-4 divide-y divide-line">
            {events.length === 0 && <p className="px-5 py-6 text-sm text-mist">No on-chain activity yet.</p>}
            {events.map((e, i) => <EventRow key={e.txHash + i} e={e} go={go} />)}
          </div>
          <button className="btn-ghost mt-4" onClick={() => go('activity')}>
            Full activity feed <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
