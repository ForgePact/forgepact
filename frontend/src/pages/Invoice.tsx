import { useCallback, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import {
  CheckCircle2, Copy, ExternalLink, FileText, Repeat, Wallet,
} from 'lucide-react';
import { explorerAddr, fmtDate, fmtZk, shortAddr } from '../lib/chain';
import {
  INVOICE_ABI, RETAINER_ABI, SUITE, parseAmount, readSuite,
} from '../lib/suite';
import { TxState, runTx, useWallet } from '../lib/wallet';
import { Empty, Loading, TxBanner } from '../components/ui';

type InvoiceData = {
  id: number; seller: string; title: string; description: string;
  amount: bigint; deadline: number; reviewPeriod: number;
  payer: string; agreementId: number; paid: boolean; cancelled: boolean;
};

async function fetchInvoice(id: number): Promise<InvoiceData> {
  const inv = await readSuite(SUITE.invoice, INVOICE_ABI).getInvoice(id);
  return {
    id, seller: inv.seller, title: inv.title, description: inv.description,
    amount: inv.amount, deadline: Number(inv.deadline),
    reviewPeriod: Number(inv.reviewPeriod), payer: inv.payer,
    agreementId: Number(inv.agreementId), paid: inv.paid, cancelled: inv.cancelled,
  };
}

export function InvoicePay({ id, go }: { id: number; go: (r: string) => void }) {
  const w = useWallet();
  const [inv, setInv] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const load = useCallback(async () => {
    try { setInv(await fetchInvoice(id)); } catch { setInv(null); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="mx-auto max-w-2xl px-5 py-10"><Loading label="Reading invoice…" /></div>;
  if (!inv) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-10">
        <Empty title="Invoice not found" body={`No invoice #${id} exists on-chain.`}
               action={<button className="btn-primary" onClick={() => go('invoice')}>Create an invoice</button>} />
      </div>
    );
  }

  const isSeller = w.address?.toLowerCase() === inv.seller.toLowerCase();
  const isPayer = inv.paid && w.address?.toLowerCase() === inv.payer.toLowerCase();

  async function act(label: string, fn: (c: ethers.Contract) => Promise<ethers.ContractTransactionResponse>) {
    await runTx(setTx, label, async () => fn(await w.contractFor(SUITE.invoice, INVOICE_ABI)),
      () => { load(); w.refreshBalance(); });
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeInvoice</div>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{inv.title}</h1>
      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      <div className="card mt-6 p-6">
        {inv.description && <p className="text-sm leading-relaxed text-mist">{inv.description}</p>}
        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex justify-between"><dt className="text-mist">Amount</dt>
            <dd className="num font-display text-lg font-bold">{fmtZk(inv.amount)} zkLTC</dd></div>
          <div className="flex justify-between"><dt className="text-mist">Seller</dt>
            <dd className="num">{shortAddr(inv.seller)}</dd></div>
          <div className="flex justify-between"><dt className="text-mist">Delivery deadline</dt>
            <dd>{fmtDate(inv.deadline)}</dd></div>
          <div className="flex justify-between"><dt className="text-mist">Review period</dt>
            <dd>{Math.round(inv.reviewPeriod / 3600)} hours</dd></div>
          <div className="flex justify-between"><dt className="text-mist">Status</dt>
            <dd>{inv.cancelled ? 'Cancelled' : inv.paid ? 'Paid into escrow' : 'Open'}</dd></div>
          {inv.paid && (
            <div className="flex justify-between"><dt className="text-mist">Escrow agreement</dt>
              <dd><button className="text-violet-soft hover:underline" onClick={() => go(`agreement/${inv.agreementId}`)}>
                #{inv.agreementId} →
              </button></dd></div>
          )}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-mist">
          Paying creates a real ForgePact escrow agreement on-chain: the money
          locks in the contract, the seller delivers, you approve to release.
          If the seller never delivers by the deadline, you refund. If you go
          silent after delivery, the seller claims after the review period.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {!inv.paid && !inv.cancelled && !isSeller && (
            w.address ? (
              <button className="btn-primary !px-6 !py-3" disabled={busy}
                      onClick={() => act('Pay invoice into escrow', (c) => c.payInvoice(id, { value: inv.amount }))}>
                Pay {fmtZk(inv.amount)} zkLTC into escrow
              </button>
            ) : (
              <button className="btn-primary !px-6 !py-3" onClick={w.connect} disabled={w.connecting}>
                <Wallet size={15} /> Connect wallet to pay
              </button>
            )
          )}
          {!inv.paid && !inv.cancelled && isSeller && (
            <button className="btn-ghost" disabled={busy}
                    onClick={() => act('Cancel invoice', (c) => c.cancelInvoice(id))}>
              Cancel invoice
            </button>
          )}
          {isPayer && (
            <>
              <button className="btn-primary" disabled={busy}
                      onClick={() => act('Approve delivery', (c) => c.approveInvoice(id))}>
                <CheckCircle2 size={15} /> Approve delivery
              </button>
              <button className="btn-ghost" disabled={busy}
                      onClick={() => act('Refund after deadline', (c) => c.refundInvoice(id))}>
                Refund (after deadline)
              </button>
              <button className="btn-ghost" disabled={busy}
                      onClick={() => act('Withdraw refund', (c) => c.withdrawRefund(id))}>
                Withdraw refund
              </button>
            </>
          )}
        </div>
        {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}
      </div>
    </div>
  );
}

export default function Invoice({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [mine, setMine] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [copied, setCopied] = useState<number | null>(null);
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [days, setDays] = useState('7');
  const [reviewHours, setReviewHours] = useState('72');

  const load = useCallback(async () => {
    if (!w.address) return;
    setLoading(true);
    try {
      const ids: bigint[] = await readSuite(SUITE.invoice, INVOICE_ABI).invoicesOf(w.address);
      setMine(await Promise.all(ids.map((i) => fetchInvoice(Number(i)))));
    } catch { /* keep */ } finally { setLoading(false); }
  }, [w.address]);
  useEffect(() => { load(); }, [load]);

  const amountWei = parseAmount(amount);
  const valid = title.trim().length > 0 && amountWei !== null &&
    Number(days) > 0 && Number(reviewHours) >= 1;

  async function doCreate() {
    if (!valid || !amountWei) return;
    const deadline = Math.floor(Date.now() / 1000) + Number(days) * 86400;
    await runTx(setTx, 'Create invoice', async () => {
      const c = await w.contractFor(SUITE.invoice, INVOICE_ABI);
      return c.createInvoice(title.trim(), description.trim(), amountWei,
        deadline, Number(reviewHours) * 3600);
    }, load);
  }

  function copyLink(id: number) {
    const url = `${window.location.origin}${window.location.pathname}#/invoice/${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeInvoice</div>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Invoices</h1>
      <p className="mt-2 max-w-2xl text-sm text-mist">
        Issue an on-chain invoice and share the link. Whoever opens it pays
        straight into a ForgePact escrow agreement — no account, no platform
        holding the money.
      </p>
      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="card h-fit p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <FileText size={18} className="text-violet-soft" /> New invoice
          </h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="label">Title</label>
              <input className="input" placeholder="e.g. Logo final files" maxLength={120}
                     value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input" rows={2} maxLength={1000}
                        placeholder="What the payer gets, and in what form."
                        value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Amount (zkLTC)</label>
                <input className="input num" inputMode="decimal" placeholder="0.01"
                       value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div>
                <label className="label">Deliver in (days)</label>
                <input className="input num" inputMode="numeric"
                       value={days} onChange={(e) => setDays(e.target.value)} />
              </div>
              <div>
                <label className="label">Review (hours)</label>
                <input className="input num" inputMode="numeric"
                       value={reviewHours} onChange={(e) => setReviewHours(e.target.value)} />
              </div>
            </div>
          </div>
          {w.address ? (
            <button className="btn-primary mt-5 w-full !py-3" disabled={busy || !valid} onClick={doCreate}>
              {busy ? 'Working…' : 'Create invoice + payment link'}
            </button>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet
            </button>
          )}
        </div>

        <div>
          <h2 className="font-display text-xl font-bold">Your invoices</h2>
          {!w.address ? (
            <div className="mt-4"><Empty title="Connect your wallet"
              body="Invoices you issue will appear here with shareable payment links." /></div>
          ) : loading ? <Loading label="Reading invoices…" /> : mine.length === 0 ? (
            <div className="mt-4"><Empty title="No invoices yet"
              body="Create one and send the payment link to your client." /></div>
          ) : (
            <div className="mt-4 space-y-3">
              {[...mine].reverse().map((inv) => (
                <div key={inv.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-display font-semibold">{inv.title}</div>
                      <div className="mt-0.5 text-xs text-mist">
                        #{inv.id} · deadline {fmtDate(inv.deadline)}
                        {inv.paid && <> · paid by <span className="num">{shortAddr(inv.payer)}</span></>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="num font-display font-bold">{fmtZk(inv.amount)} zkLTC</div>
                      <span className={`chip mt-1 ${inv.paid ? '!border-cyan/40 text-cyan-soft' : inv.cancelled ? '!border-rose/40 text-rose' : '!border-amber/40 text-amber'}`}>
                        {inv.cancelled ? 'Cancelled' : inv.paid ? 'Paid' : 'Open'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn-ghost !py-1.5" onClick={() => copyLink(inv.id)}>
                      <Copy size={13} /> {copied === inv.id ? 'Link copied' : 'Copy payment link'}
                    </button>
                    <button className="btn-ghost !py-1.5" onClick={() => go(`invoice/${inv.id}`)}>
                      Open invoice
                    </button>
                    {inv.paid && (
                      <button className="btn-ghost !py-1.5" onClick={() => go(`agreement/${inv.agreementId}`)}>
                        Escrow agreement #{inv.agreementId}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type RetainerData = {
  id: number; buyer: string; seller: string; title: string;
  amountPerPeriod: bigint; periodSeconds: number; periods: number;
  claimed: number; startAt: number; cancelled: boolean; due: number;
};

export function RetainerPage() {
  const w = useWallet();
  const [mine, setMine] = useState<{ r: RetainerData; role: 'buyer' | 'seller' }[]>([]);
  const [withdrawable, setWithdrawable] = useState<bigint>(0n);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const [seller, setSeller] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [periodDays, setPeriodDays] = useState('30');
  const [periods, setPeriods] = useState('3');

  const load = useCallback(async () => {
    if (!w.address) return;
    setLoading(true);
    try {
      const c = readSuite(SUITE.retainer, RETAINER_ABI);
      const [lists, wd] = await Promise.all([c.retainersOf(w.address), c.withdrawable(w.address)]);
      setWithdrawable(wd);
      const fetchOne = async (id: bigint): Promise<RetainerData> => {
        const [r, due] = await Promise.all([c.getRetainer(id), c.duePeriods(id)]);
        return {
          id: Number(id), buyer: r.buyer, seller: r.seller, title: r.title,
          amountPerPeriod: r.amountPerPeriod, periodSeconds: Number(r.periodSeconds),
          periods: Number(r.periods), claimed: Number(r.claimed),
          startAt: Number(r.startAt), cancelled: r.cancelled, due: Number(due),
        };
      };
      const [asBuyer, asSeller] = lists;
      const buyer = await Promise.all(asBuyer.map(fetchOne));
      const sellerList = await Promise.all(asSeller.map(fetchOne));
      setMine([
        ...buyer.map((r) => ({ r, role: 'buyer' as const })),
        ...sellerList.map((r) => ({ r, role: 'seller' as const })),
      ].sort((a, b) => b.r.id - a.r.id));
    } catch { /* keep */ } finally { setLoading(false); }
  }, [w.address]);
  useEffect(() => { load(); }, [load]);

  const amountWei = parseAmount(amount);
  const totalWei = amountWei && Number(periods) > 0 ? amountWei * BigInt(Number(periods)) : null;
  const valid = ethers.isAddress(seller) && title.trim().length > 0 && totalWei !== null &&
    Number(periodDays) > 0 && Number(periods) >= 1 && Number(periods) <= 120;

  async function act(label: string, fn: (c: ethers.Contract) => Promise<ethers.ContractTransactionResponse>) {
    await runTx(setTx, label, async () => fn(await w.contractFor(SUITE.retainer, RETAINER_ABI)),
      () => { load(); w.refreshBalance(); });
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeRetainer</div>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Retainers</h1>
      <p className="mt-2 max-w-2xl text-sm text-mist">
        Recurring payments funded up front: the seller claims each period as
        it elapses, the buyer can cancel future periods and reclaim them.
        Already-due periods always stay claimable.
      </p>
      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="card h-fit p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Repeat size={18} className="text-violet-soft" /> New retainer
          </h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="label">Seller address</label>
              <input className="input num" placeholder="0x…" value={seller}
                     onChange={(e) => setSeller(e.target.value.trim())} />
            </div>
            <div>
              <label className="label">Title</label>
              <input className="input" placeholder="e.g. Monthly design support" maxLength={120}
                     value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Per period (zkLTC)</label>
                <input className="input num" inputMode="decimal" placeholder="0.01"
                       value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div>
                <label className="label">Every (days)</label>
                <input className="input num" inputMode="numeric"
                       value={periodDays} onChange={(e) => setPeriodDays(e.target.value)} />
              </div>
              <div>
                <label className="label">Periods</label>
                <input className="input num" inputMode="numeric"
                       value={periods} onChange={(e) => setPeriods(e.target.value)} />
              </div>
            </div>
            {totalWei !== null && (
              <p className="text-xs text-mist">
                You fund <span className="num text-fog">{fmtZk(totalWei)} zkLTC</span> up front.
                First claim unlocks after {periodDays} day(s).
              </p>
            )}
          </div>
          {w.address ? (
            <button className="btn-primary mt-5 w-full !py-3" disabled={busy || !valid}
                    onClick={() => totalWei && act('Create retainer', (c) =>
                      c.createRetainer(seller, title.trim(), amountWei,
                        Number(periodDays) * 86400, Number(periods), { value: totalWei }))}>
              {busy ? 'Working…' : 'Fund retainer'}
            </button>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet
            </button>
          )}
          {withdrawable > 0n && (
            <button className="btn-ghost mt-3 w-full" disabled={busy}
                    onClick={() => act('Withdraw retainer refund', (c) => c.withdraw())}>
              Withdraw refunded {fmtZk(withdrawable)} zkLTC
            </button>
          )}
          <p className="mt-3 text-xs text-mist">
            Contract:{' '}
            <a className="num text-violet-soft hover:underline" href={explorerAddr(SUITE.retainer) + '?tab=contract'}
               target="_blank" rel="noreferrer">
              {SUITE.retainer.slice(0, 10)}…{SUITE.retainer.slice(-6)} <ExternalLink size={11} className="inline" />
            </a>
          </p>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold">Your retainers</h2>
          {!w.address ? (
            <div className="mt-4"><Empty title="Connect your wallet"
              body="Retainers you fund or earn from will appear here." /></div>
          ) : loading ? <Loading label="Reading retainers…" /> : mine.length === 0 ? (
            <div className="mt-4"><Empty title="No retainers yet"
              body="Fund one for a contractor, or ask a client to fund one for you." /></div>
          ) : (
            <div className="mt-4 space-y-3">
              {mine.map(({ r, role }) => (
                <div key={`${r.id}-${role}`} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-display font-semibold">{r.title}</div>
                      <div className="mt-0.5 text-xs text-mist">
                        #{r.id} · you are the {role} · {fmtZk(r.amountPerPeriod)} zkLTC every{' '}
                        {Math.round(r.periodSeconds / 86400) || '<1'} day(s)
                      </div>
                    </div>
                    <span className={`chip ${r.cancelled ? '!border-rose/40 text-rose' : '!border-cyan/40 text-cyan-soft'}`}>
                      {r.cancelled ? 'Cancelled' : 'Active'}
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy">
                    <div className="h-full bg-violet" style={{ width: `${(r.claimed / r.periods) * 100}%` }} />
                  </div>
                  <div className="mt-1.5 text-xs text-mist num">
                    {r.claimed}/{r.periods} periods claimed · {Math.max(0, r.due - r.claimed)} due now
                  </div>
                  <div className="mt-3 flex gap-2">
                    {role === 'seller' && r.due > r.claimed && (
                      <button className="btn-primary !py-1.5" disabled={busy}
                              onClick={() => act('Claim retainer period', (c) => c.claim(r.id))}>
                        Claim {fmtZk(r.amountPerPeriod * BigInt(r.due - r.claimed))} zkLTC
                      </button>
                    )}
                    {role === 'buyer' && !r.cancelled && r.claimed < r.periods && (
                      <button className="btn-ghost !py-1.5" disabled={busy}
                              onClick={() => act('Cancel retainer', (c) => c.cancel(r.id))}>
                        Cancel future periods
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
