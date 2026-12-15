import { useMemo, useState } from 'react';
import { ethers } from 'ethers';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { CHAIN, fmtZk } from '../lib/chain';
import { TxState, friendlyError, useWallet } from '../lib/wallet';
import { TxBanner } from '../components/ui';

type MilestoneInput = { title: string; amount: string; deadline: string; review: string };

function defaultDeadline(days: number): string {
  const d = new Date(Date.now() + days * 86400_000);
  return d.toISOString().slice(0, 16);
}

export default function Create({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [seller, setSeller] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [milestones, setMilestones] = useState<MilestoneInput[]>([
    { title: '', amount: '', deadline: defaultDeadline(7), review: '72' },
  ]);
  const [fundNow, setFundNow] = useState(true);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [formError, setFormError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const total = useMemo(() => {
    try {
      return milestones.reduce(
        (sum, m) => sum + (m.amount ? ethers.parseEther(m.amount) : 0n), 0n);
    } catch { return 0n; }
  }, [milestones]);

  const update = (i: number, patch: Partial<MilestoneInput>) =>
    setMilestones((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  function validate(): boolean {
    setFormError(null);
    if (!w.address) { setFormError('Connect your wallet first.'); return false; }
    if (!ethers.isAddress(seller)) { setFormError('Seller address is not a valid EVM address.'); return false; }
    if (seller.toLowerCase() === w.address.toLowerCase()) {
      setFormError('Seller must be a different wallet than yours.'); return false;
    }
    if (!title.trim()) { setFormError('Give the agreement a title.'); return false; }
    for (const [i, m] of milestones.entries()) {
      if (!m.title.trim()) { setFormError(`Milestone ${i + 1} needs a title.`); return false; }
      const amt = Number(m.amount);
      if (!amt || amt <= 0) { setFormError(`Milestone ${i + 1} amount must be above zero.`); return false; }
      if (new Date(m.deadline).getTime() <= Date.now()) {
        setFormError(`Milestone ${i + 1} deadline must be in the future.`); return false;
      }
      const review = Number(m.review);
      if (!review || review < 1 || review > 2160) {
        setFormError(`Milestone ${i + 1} review period must be 1–2160 hours.`); return false;
      }
    }
    if (fundNow && w.balance !== null && w.balance < total) {
      setFormError(`Your balance (${fmtZk(w.balance)} zkLTC) does not cover the total plus gas. Get free testnet zkLTC from the faucet first — link below.`);
      return false;
    }
    return true;
  }

  function submit() {
    if (!validate()) return;
    if (fundNow) { setAgreed(false); setShowConfirm(true); return; }
    execute();
  }

  async function execute() {
    setShowConfirm(false);
    try {
      const contract = await w.signerContract();
      setTx({ phase: 'signing', label: 'Creating agreement' });
      const createTx = await contract.createAgreement(
        seller,
        title.trim(),
        description.trim(),
        milestones.map((m) => m.title.trim()),
        milestones.map((m) => ethers.parseEther(m.amount)),
        milestones.map((m) => Math.floor(new Date(m.deadline).getTime() / 1000)),
        milestones.map((m) => Math.round(Number(m.review) * 3600)),
      );
      setTx({ phase: 'pending', label: 'Creating agreement', hash: createTx.hash });
      const receipt = await createTx.wait();
      let newId: number | null = null;
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed?.name === 'AgreementCreated') newId = Number(parsed.args.id);
        } catch { /* not our event */ }
      }
      if (newId === null) throw new Error('Agreement created but id not found in receipt.');

      if (fundNow) {
        setTx({ phase: 'signing', label: `Funding escrow with ${fmtZk(total)} zkLTC` });
        const fundTx = await contract.fundAgreement(newId, { value: total });
        setTx({ phase: 'pending', label: 'Funding escrow', hash: fundTx.hash });
        await fundTx.wait();
        setTx({ phase: 'done', label: 'Agreement funded', hash: fundTx.hash });
      } else {
        setTx({ phase: 'done', label: 'Agreement created', hash: createTx.hash });
      }
      w.refreshBalance();
      setTimeout(() => go(`agreement/${newId}`), 900);
    } catch (e) {
      setTx({ phase: 'error', label: 'Transaction failed', message: friendlyError(e) });
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-display text-3xl font-bold tracking-tight">Create agreement</h1>
      <p className="mt-2 text-sm leading-relaxed text-mist">
        You are the buyer. Define the milestones, then lock the full amount in
        escrow. The seller delivers stage by stage; you approve each stage to
        release its payment.
      </p>

      {!w.address && (
        <div className="card mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <div className="font-display font-semibold">Connect your wallet to continue</div>
            <p className="mt-1 text-sm text-mist">
              MetaMask or Rabby on {CHAIN.name}. Need zkLTC?{' '}
              <a className="text-violet-soft hover:underline" href={CHAIN.faucet} target="_blank" rel="noreferrer">
                Use the free faucet
              </a>.
            </p>
          </div>
          <button className="btn-primary" onClick={w.connect} disabled={w.connecting}>
            <Wallet size={16} /> Connect wallet
          </button>
        </div>
      )}
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      <div className="card mt-8 space-y-6 p-6">
        <div>
          <label className="label" htmlFor="seller">Seller wallet address</label>
          <input id="seller" className="input num" placeholder="0x…" value={seller}
                 onChange={(e) => setSeller(e.target.value)} />
          <p className="mt-1.5 text-xs text-mist">Only this wallet can mark milestones delivered and receive payment.</p>
        </div>
        <div>
          <label className="label" htmlFor="title">Agreement title</label>
          <input id="title" className="input" placeholder="e.g. Landing page redesign" maxLength={120}
                 value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="desc">Description <span className="text-mist">(scope, links, acceptance criteria)</span></label>
          <textarea id="desc" className="input min-h-24" maxLength={1000}
                    placeholder="What does done look like? Link the brief, repo, or Figma file."
                    value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="label !mb-0">Milestones</span>
            <button className="btn-ghost !px-3 !py-1.5 text-xs"
                    disabled={milestones.length >= 20}
                    onClick={() => setMilestones((ms) => [...ms, {
                      title: '', amount: '', deadline: defaultDeadline(14), review: '72',
                    }])}>
              <Plus size={14} /> Add milestone
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {milestones.map((m, i) => (
              <div key={i} className="rounded-xl border border-line bg-navy/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-mist">
                    Milestone {i + 1}
                  </span>
                  {milestones.length > 1 && (
                    <button className="text-mist transition hover:text-rose" title="Remove milestone"
                            onClick={() => setMilestones((ms) => ms.filter((_, j) => j !== i))}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                <input className="input mt-3" placeholder="Deliverable, e.g. Design mockups" maxLength={120}
                       value={m.title} onChange={(e) => update(i, { title: e.target.value })} />
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">Amount (zkLTC)</label>
                    <input className="input num" inputMode="decimal" placeholder="0.01"
                           value={m.amount} onChange={(e) => update(i, { amount: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Delivery deadline</label>
                    <input className="input" type="datetime-local" value={m.deadline}
                           onChange={(e) => update(i, { deadline: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Review period (hours)</label>
                    <input className="input num" inputMode="numeric" value={m.review}
                           onChange={(e) => update(i, { review: e.target.value })} />
                  </div>
                </div>
                <p className="mt-2 text-xs text-mist">
                  If you do not respond within the review period after delivery, the seller can claim this milestone.
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="hairline pt-5">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={fundNow} onChange={(e) => setFundNow(e.target.checked)}
                   className="mt-0.5 h-4 w-4 accent-violet" />
            <span>
              <span className="font-medium">Fund escrow immediately</span>
              <span className="block text-mist">
                Locks the total in the contract right after creation, so the seller can start work.
                Uncheck to create first and fund later.
              </span>
            </span>
          </label>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-mist">Total to lock</div>
              <div className="font-display text-2xl font-bold num">{fmtZk(total)} zkLTC</div>
              {w.balance !== null && (
                <div className="text-xs text-mist num">Your balance: {fmtZk(w.balance)} zkLTC</div>
              )}
            </div>
            <button className="btn-primary !px-6 !py-3" onClick={submit} disabled={busy || !w.address}>
              {fundNow ? 'Create & fund agreement' : 'Create agreement'}
            </button>
          </div>
          {formError && <p className="mt-3 text-sm text-rose">{formError}</p>}
        </div>
      </div>

      {w.address && w.balance !== null && w.balance < total && (
        <div className="card mt-5 border-amber/40 p-6">
          <div className="font-display font-semibold">Not enough zkLTC yet — get it free</div>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-mist">
            <li>Open the official LiteForge faucet and paste your wallet address.</li>
            <li>Claim 0.05 zkLTC (free, once every 24 hours — no card, no purchase).</li>
            <li>Come back here; your balance updates automatically. Gas per transaction is a fraction of a cent.</li>
          </ol>
          <a className="btn-primary mt-4 inline-flex" href={CHAIN.faucet} target="_blank" rel="noreferrer">
            Open the official faucet
          </a>
        </div>
      )}

      {showConfirm && (
        <div className="card mt-5 border-violet/50 p-6">
          <h2 className="font-display text-xl font-bold">Confirm before you fund</h2>
          <p className="mt-1 text-sm text-mist">
            Once funded, these terms are locked in the contract and cannot be edited.
            Check every line.
          </p>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-mist">Agreement</dt><dd className="text-right font-medium">{title}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-mist">Seller</dt><dd className="num break-all text-right">{seller}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-mist">Total to lock</dt><dd className="num font-display text-lg font-bold">{fmtZk(total)} zkLTC</dd></div>
          </dl>
          <div className="mt-4 space-y-2">
            {milestones.map((m, i) => (
              <div key={i} className="rounded-xl border border-line bg-navy/50 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">Milestone {i + 1}: {m.title}</span>
                  <span className="num font-semibold">{m.amount} zkLTC</span>
                </div>
                <div className="mt-1 text-xs text-mist">
                  Delivery deadline {new Date(m.deadline).toLocaleString()} · review period {m.review} hours after delivery
                </div>
              </div>
            ))}
          </div>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-mist">
            <li><span className="text-fog">Refund:</span> if a milestone is not delivered by its deadline, you can refund that milestone in full. Delivered milestones can never be refunded.</li>
            <li><span className="text-fog">Seller claim:</span> if you do not approve or respond within the review period after delivery, the seller can claim that milestone directly.</li>
            <li><span className="text-fog">Release:</span> approving a milestone credits the seller immediately; they withdraw to their wallet.</li>
            <li><span className="text-fog">No edits:</span> title, amounts, deadlines, and review periods cannot be changed after funding.</li>
          </ul>
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
                   className="mt-0.5 h-4 w-4 accent-violet" />
            <span>I confirm the seller address, milestone amounts, deadlines, and review periods above are correct, and I understand the refund and seller-claim rules.</span>
          </label>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="btn-primary !px-6 !py-3" disabled={!agreed || busy} onClick={execute}>
              Confirm &amp; fund {fmtZk(total)} zkLTC
            </button>
            <button className="btn-ghost !px-6 !py-3" onClick={() => setShowConfirm(false)}>
              Back to editing
            </button>
          </div>
        </div>
      )}

      <div className="mt-5">
        <TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} />
      </div>
    </div>
  );
}
