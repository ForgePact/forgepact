import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Agreement, fmtDate, fmtZk, shortAddr } from '../lib/chain';
import { AgreementBadge } from './ui';

export function AgreementCard({ a, go, role }: {
  a: Agreement;
  go: (route: string) => void;
  role?: 'buyer' | 'seller';
}) {
  const released = a.milestones.filter((m) => m.state === 2).length;
  const settled = a.milestones.filter((m) => m.state === 2 || m.state === 3).length;
  const pct = a.milestones.length ? Math.round((settled / a.milestones.length) * 100) : 0;
  return (
    <button
      onClick={() => go(`agreement/${a.id}`)}
      className="card group w-full p-5 text-left transition hover:border-violet/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="num text-xs text-mist">#{a.id}</span>
            {role && <span className="chip !py-0.5 capitalize">{role}</span>}
          </div>
          <h3 className="mt-1 truncate font-display text-base font-semibold">{a.title}</h3>
          <p className="mt-0.5 text-xs text-mist">
            {shortAddr(a.buyer)} → {shortAddr(a.seller)} · {fmtDate(a.createdAt)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <AgreementBadge status={a.status} />
          <span className="num text-sm font-semibold">{fmtZk(a.totalAmount)} zkLTC</span>
        </div>
      </div>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-mist">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 size={13} className="text-cyan" />
            {released}/{a.milestones.length} milestones paid
          </span>
          <span className="inline-flex items-center gap-1 text-violet-soft opacity-0 transition group-hover:opacity-100">
            Open <ArrowUpRight size={13} />
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy">
          <div className="h-full rounded-full bg-gradient-to-r from-violet to-cyan transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </button>
  );
}
