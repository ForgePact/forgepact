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
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const total = useMemo(() => {
    try {
      return milestones.reduce(
        (sum, m) => sum + (m.amount ? ethers.parseEther(m.amount) : 0n), 0n);
    } catch { return 0n; }
  }, [milestones]);

  const update = (i: number, patch: Partial<MilestoneInput>) =>
    setMilestones((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  async function submit() {
    setFormError(null);
    if (!w.address) { setFormError('Connect your wallet first.'); return; }
    if (!ethers.isAddress(seller)) { setFormError('Seller address is not a valid EVM address.'); return; }
    if (seller.toLowerCase() === w.address.toLowerCase()) {
      setFormError('Seller must be a different wallet than yours.'); return;
    }
    if (!title.trim()) { setFormError('Give the agreement a title.'); return; }
    for (const [i, m] of milestones.entries()) {
      if (!m.title.trim()) { setFormError(`Milestone ${i + 1} needs a title.`); return; }
      const amt = Number(m.amount);
      if (!amt || amt <= 0) { setFormError(`Milestone ${i + 1} amount must be above zero.`); return; }
      if (new Date(m.deadline).getTime() <= Date.now()) {
        setFormError(`Milestone ${i + 1} deadline must be in the future.`); return;
      }
      const review = Number(m.review);
      if (!review || review < 1 || review > 2160) {
        setFormError(`Milestone ${i + 1} review period must be 1–2160 hours.`); return;
      }
    }
    if (fundNow && w.balance !== null && w.balance < total) {
      setFormError(`Your balance (${fmtZk(w.balance)} zkLTC) does not cover the total plus gas. Get testnet zkLTC from the faucet first.`);
      return;
    }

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

      <div className="mt-5">
        <TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} />
      </div>
    </div>
  );
}
