import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2, Clock3, ExternalLink, HandCoins, Lock, Send, Undo2, XCircle,
} from 'lucide-react';
import {
  Agreement, ChainEvent, explorerAddr, fetchAgreement, fetchEvents,
  fmtDate, fmtDateTime, fmtZk, readContract, reviewLabel, shortAddr, timeLeft,
} from '../lib/chain';
import { TxState, friendlyError, useWallet } from '../lib/wallet';
import { AgreementBadge, Empty, Loading, MilestoneBadge, TxBanner } from '../components/ui';
import { EventRow } from './Dashboard';

export default function AgreementPage({ id, go }: { id: number; go: (r: string) => void }) {
  const w = useWallet();
  const [a, setA] = useState<Agreement | null>(null);
  const [events, setEvents] = useState<ChainEvent[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [confirmFund, setConfirmFund] = useState(false);
  const [agreedFund, setAgreedFund] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const busy = tx.phase === 'signing' || tx.phase === 'pending';
  const now = Math.floor(Date.now() / 1000);

  const load = useCallback(async () => {
    try {
      const agreement = await fetchAgreement(id);
      setA(agreement);
      try {
        const ev = await fetchEvents(200);
        setEvents(ev.filter((e) => e.agreementId === id));
      } catch { /* history is secondary */ }
    } catch {
      setNotFound(true);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function act(label: string, fn: (c: Awaited<ReturnType<typeof w.signerContract>>) => Promise<{ hash: string; wait: () => Promise<unknown> }>) {
    try {
      const contract = await w.signerContract();
      setTx({ phase: 'signing', label });
      const sent = await fn(contract);
      setTx({ phase: 'pending', label, hash: sent.hash });
      await sent.wait();
      setTx({ phase: 'done', label, hash: sent.hash });
      await load();
      w.refreshBalance();
    } catch (e) {
      setTx({ phase: 'error', label, message: friendlyError(e) });
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-10">
        <Empty title={`Agreement #${id} not found`}
               body="It may not exist on this contract, or the RPC could not be reached."
               action={<button className="btn-primary" onClick={() => go('dashboard')}>Back to dashboard</button>} />
      </div>
    );
  }
  if (!a) return <div className="mx-auto max-w-4xl px-5 py-10"><Loading /></div>;

  const isBuyer = w.address?.toLowerCase() === a.buyer.toLowerCase();
  const isSeller = w.address?.toLowerCase() === a.seller.toLowerCase();
  const releasedTotal = a.milestones.filter((m) => m.state === 2).reduce((s, m) => s + m.amount, 0n);
  const refundedTotal = a.milestones.filter((m) => m.state === 3).reduce((s, m) => s + m.amount, 0n);
  const lockedTotal = a.status === 1
    ? a.milestones.filter((m) => m.state === 0 || m.state === 1).reduce((s, m) => s + m.amount, 0n)
    : 0n;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="num text-sm text-mist">Agreement #{a.id}</span>
            <AgreementBadge status={a.status} />
            {isBuyer && <span className="chip">You are the buyer</span>}
            {isSeller && <span className="chip">You are the seller</span>}
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{a.title}</h1>
          {a.description && <p className="mt-2 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-mist">{a.description}</p>}
        </div>
        <div className="card px-5 py-4 text-right">
          <div className="text-xs uppercase tracking-wider text-mist">Agreement total</div>
          <div className="font-display text-2xl font-bold num">{fmtZk(a.totalAmount)} zkLTC</div>
          <div className="mt-1 text-xs text-mist num">
            {fmtZk(lockedTotal)} locked · {fmtZk(releasedTotal)} paid
            {refundedTotal > 0n && ` · ${fmtZk(refundedTotal)} refunded`}
          </div>
        </div>
      </div>

      <div className="card mt-6 grid gap-4 p-5 sm:grid-cols-3">
        {[
          ['Buyer', a.buyer],
          ['Seller', a.seller],
          ['Created', null],
        ].map(([label, addr]) => (
          <div key={label as string}>
            <div className="text-xs uppercase tracking-wider text-mist">{label}</div>
            {addr ? (
              <a className="num mt-1 inline-flex items-center gap-1 text-sm text-violet-soft hover:underline"
                 href={explorerAddr(addr as string)} target="_blank" rel="noreferrer">
                {shortAddr(addr as string)} <ExternalLink size={12} />
              </a>
            ) : (
              <div className="mt-1 text-sm">{fmtDate(a.createdAt)}</div>
            )}
          </div>
        ))}
      </div>

      {/* Buyer funding / cancel actions */}
      {a.status === 0 && (
        <div className="card mt-5 flex flex-wrap items-center justify-between gap-4 !border-amber/40 p-5">
          <div>
            <div className="font-display font-semibold">Awaiting funding</div>
            <p className="mt-1 text-sm text-mist">
              {isBuyer
                ? `Lock ${fmtZk(a.totalAmount)} zkLTC to activate this agreement. The seller should not start work until it is funded.`
                : 'The buyer has not locked the payment yet. Work should not start until escrow is funded.'}
            </p>
          </div>
          {isBuyer && (
            <div className="flex gap-2">
              <button className="btn-ghost !border-rose/40 !text-rose" disabled={busy}
                      onClick={() => act('Cancelling agreement', (c) => c.cancelAgreement(a.id))}>
                <XCircle size={15} /> Cancel
              </button>
              <button className="btn-primary" disabled={busy}
                      onClick={() => { setAgreedFund(false); setConfirmFund(true); }}>
                <Lock size={15} /> Fund escrow
              </button>
            </div>
          )}
        </div>
      )}

      {confirmFund && a.status === 0 && isBuyer && (
        <div className="card mt-5 border-violet/50 p-6">
          <h2 className="font-display text-xl font-bold">Confirm before you fund</h2>
          <p className="mt-1 text-sm text-mist">Once funded, these terms are locked in the contract and cannot be edited.</p>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-mist">Agreement</dt><dd className="text-right font-medium">{a.title}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-mist">Seller</dt><dd className="num break-all text-right">{a.seller}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-mist">Total to lock</dt><dd className="num font-display text-lg font-bold">{fmtZk(a.totalAmount)} zkLTC</dd></div>
          </dl>
          <div className="mt-4 space-y-2">
            {a.milestones.map((m, i) => (
              <div key={i} className="rounded-xl border border-line bg-navy/50 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">Milestone {i + 1}: {m.title}</span>
                  <span className="num font-semibold">{fmtZk(m.amount)} zkLTC</span>
                </div>
                <div className="mt-1 text-xs text-mist">
                  Delivery deadline {new Date(m.deadline * 1000).toLocaleString()} · review period {Math.round(m.reviewPeriod / 3600)} hours after delivery
                </div>
              </div>
            ))}
          </div>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-mist">
            <li><span className="text-fog">Refund:</span> undelivered past its deadline, a milestone refunds to you in full. Delivered milestones can never be refunded.</li>
            <li><span className="text-fog">Seller claim:</span> silence past the review period after delivery lets the seller claim directly.</li>
            <li><span className="text-fog">No edits:</span> amounts, deadlines, and review periods cannot change after funding.</li>
          </ul>
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={agreedFund} onChange={(e) => setAgreedFund(e.target.checked)}
                   className="mt-0.5 h-4 w-4 accent-violet" />
            <span>I confirm the seller, milestone amounts, deadlines, and review periods are correct, and I understand the refund and seller-claim rules.</span>
          </label>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="btn-primary !px-6 !py-3" disabled={!agreedFund || busy}
                    onClick={() => { setConfirmFund(false); act(`Funding ${fmtZk(a.totalAmount)} zkLTC`, (c) => c.fundAgreement(a.id, { value: a.totalAmount })); }}>
              Confirm &amp; fund {fmtZk(a.totalAmount)} zkLTC
            </button>
            <button className="btn-ghost !px-6 !py-3" onClick={() => setConfirmFund(false)}>Not yet</button>
          </div>
        </div>
      )}

      <div className="mt-5">
        <TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} />
      </div>

      {/* Milestones */}
      <h2 className="mt-10 font-display text-lg font-semibold">Milestones</h2>
      <div className="mt-4 space-y-3">
        {a.milestones.map((m, i) => {
          const reviewEnds = m.deliveredAt + m.reviewPeriod;
          const canClaim = isSeller && m.state === 1 && now >= reviewEnds;
          const canRefund = isBuyer && a.status === 1 && m.state === 0 && now > m.deadline;
          return (
            <div key={i} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line text-xs num text-mist">
                      {i + 1}
                    </span>
                    <h3 className="font-display font-semibold">{m.title}</h3>
                    <MilestoneBadge state={m.state} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mist">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 size={12} /> Deadline {fmtDateTime(m.deadline)}
                      {m.state === 0 && a.status === 1 && ` (${timeLeft(m.deadline)})`}
                    </span>
                    <span>{reviewLabel(m.reviewPeriod)}</span>
                    {m.deliveredAt > 0 && <span>Delivered {fmtDateTime(m.deliveredAt)}</span>}
                    {m.state === 1 && now < reviewEnds && (
                      <span className="text-amber">Seller can claim {timeLeft(reviewEnds).replace(' left', '')} from now if unapproved</span>
                    )}
                  </div>
                  {m.note && (
                    <p className="mt-3 break-words rounded-lg bg-navy/70 px-3.5 py-2.5 text-sm text-fog">
                      <span className="text-mist">Delivery note: </span>{m.note}
                    </p>
                  )}
                </div>
                <div className="num shrink-0 font-display text-lg font-bold">{fmtZk(m.amount)} zkLTC</div>
              </div>

              {/* Actions */}
              {a.status === 1 && m.state === 0 && isSeller && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input className="input flex-1" placeholder="Delivery note — link to the work, commit hash, file reference"
                         maxLength={500} value={notes[i] ?? ''}
                         onChange={(e) => setNotes((n) => ({ ...n, [i]: e.target.value }))} />
                  <button className="btn-primary shrink-0" disabled={busy}
                          onClick={() => act(`Delivering milestone ${i + 1}`,
                            (c) => c.markDelivered(a.id, i, notes[i] ?? ''))}>
                    <Send size={15} /> Mark delivered
                  </button>
                </div>
              )}
              {a.status === 1 && m.state === 1 && isBuyer && (
                <div className="mt-4">
                  <button className="btn-primary" disabled={busy}
                          onClick={() => act(`Approving milestone ${i + 1}`,
                            (c) => c.approveMilestone(a.id, i))}>
                    <CheckCircle2 size={15} /> Approve & release {fmtZk(m.amount)} zkLTC
                  </button>
                </div>
              )}
              {canClaim && (
                <div className="mt-4">
                  <button className="btn-primary" disabled={busy}
                          onClick={() => act(`Claiming milestone ${i + 1}`,
                            (c) => c.claimMilestone(a.id, i))}>
                    <HandCoins size={15} /> Claim {fmtZk(m.amount)} zkLTC
                  </button>
                  <p className="mt-2 text-xs text-mist">
                    The review period has passed without buyer approval, so the contract lets you claim directly.
                  </p>
                </div>
              )}
              {canRefund && (
                <div className="mt-4">
                  <button className="btn-ghost !border-rose/40 !text-rose" disabled={busy}
                          onClick={() => act(`Refunding milestone ${i + 1}`,
                            (c) => c.refundMilestone(a.id, i))}>
                    <Undo2 size={15} /> Refund {fmtZk(m.amount)} zkLTC
                  </button>
                  <p className="mt-2 text-xs text-mist">
                    The deadline passed with no delivery, so this milestone can return to you.
                  </p>
                </div>
              )}
              {!w.address && a.status === 1 && (m.state === 0 || m.state === 1) && (
                <p className="mt-3 text-xs text-mist">Connect the buyer or seller wallet to act on this milestone.</p>
              )}
            </div>
          );
        })}
      </div>

      {/* History */}
      <h2 className="mt-10 font-display text-lg font-semibold">On-chain history</h2>
      <div className="card mt-4 divide-y divide-line">
        {events.length === 0 && <p className="px-5 py-6 text-sm text-mist">No events recorded yet.</p>}
        {events.map((e, i) => <EventRow key={e.txHash + i} e={e} go={go} />)}
      </div>
      <p className="mt-3 text-xs text-mist">
        Released and refunded amounts are credited to a withdrawable balance in the
        contract. Withdraw from your <button className="text-violet-soft hover:underline" onClick={() => go('profile')}>profile</button>.
      </p>
    </div>
  );
}
