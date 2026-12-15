import { useCallback, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import {
  Gavel, Plus, Scale, Trash2, Users, Wallet,
} from 'lucide-react';
import { explorerAddr, fmtDate, fmtZk, shortAddr, timeLeft } from '../lib/chain';
import {
  ERC20_ABI, ESCROW2_ABI, SUITE, TokenInfo, fetchTokenList, fmtToken,
  parseAmount, readSuite,
} from '../lib/suite';
import { TxState, runTx, useWallet } from '../lib/wallet';
import { Empty, Loading, TxBanner } from '../components/ui';

const V2_STATES = ['Pending', 'Delivered', 'Released', 'Refunded', 'Disputed'];
const V2_AGREEMENT = ['Awaiting funding', 'Active', 'Completed', 'Closed', 'Cancelled'];

type V2Milestone = {
  title: string; amount: bigint; deadline: number; reviewPeriod: number;
  deliveredAt: number; state: number; note: string;
};
type V2Agreement = {
  id: number; buyer: string; seller: string; token: string; arbiter: string;
  title: string; description: string; totalAmount: bigint; status: number;
  milestones: V2Milestone[]; splitRecipients: string[]; splitBps: number[];
};

async function fetchV2(id: number): Promise<V2Agreement> {
  const c = readSuite(SUITE.escrowV2, ESCROW2_ABI);
  const [a, m, s] = await Promise.all([c.getAgreement(id), c.getMilestones(id), c.getSplits(id)]);
  return {
    id, buyer: a.buyer, seller: a.seller, token: a.token, arbiter: a.arbiter,
    title: a.title, description: a.description, totalAmount: a.totalAmount,
    status: Number(a.status),
    milestones: m.titles.map((title: string, i: number) => ({
      title, amount: m.amounts[i], deadline: Number(m.deadlines[i]),
      reviewPeriod: Number(m.reviewPeriods[i]), deliveredAt: Number(m.deliveredAts[i]),
      state: Number(m.states[i]), note: m.notes[i],
    })),
    splitRecipients: s.recipients, splitBps: s.bps.map(Number),
  };
}

export default function EscrowPlus() {
  const w = useWallet();
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [mine, setMine] = useState<V2Agreement[]>([]);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  // create form
  const [seller, setSeller] = useState('');
  const [tokenAddr, setTokenAddr] = useState('native');
  const [arbiter, setArbiter] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [milestones, setMilestones] = useState([{ title: '', amount: '', days: '7' }]);
  const [splits, setSplits] = useState<{ addr: string; pct: string }[]>([]);
  const [reviewHours, setReviewHours] = useState('72');

  useEffect(() => { fetchTokenList().then(setTokens).catch(() => {}); }, []);

  const load = useCallback(async () => {
    if (!w.address) return;
    setLoading(true);
    try {
      const c = readSuite(SUITE.escrowV2, ESCROW2_ABI);
      const [asBuyer, asSeller] = await c.getUserAgreements(w.address);
      const ids = [...new Set([...asBuyer, ...asSeller].map(Number))];
      // Also surface agreements where the wallet is the arbiter by scanning
      // recent ones (testnet scale).
      const count = Number(await c.agreementCount());
      for (let i = Math.max(0, count - 25); i < count; i++) {
        if (!ids.includes(i)) ids.push(i);
      }
      const all = await Promise.all(ids.map(fetchV2));
      setMine(all.filter((a) =>
        [a.buyer, a.seller, a.arbiter].some(
          (x) => x.toLowerCase() === w.address!.toLowerCase()),
      ).sort((a, b) => b.id - a.id));
    } catch { /* keep */ } finally { setLoading(false); }
  }, [w.address]);
  useEffect(() => { load(); }, [load]);

  const token = tokens.find((t) => t.address === tokenAddr);
  const splitSum = splits.reduce((n, s) => n + (parseFloat(s.pct) || 0), 0);
  const valid = ethers.isAddress(seller) && title.trim().length > 0 &&
    milestones.every((m) => m.title.trim() && parseAmount(m.amount) && Number(m.days) > 0) &&
    (splits.length === 0 || (Math.abs(splitSum - 100) < 0.001 &&
      splits.every((s) => ethers.isAddress(s.addr)))) &&
    (arbiter === '' || ethers.isAddress(arbiter));

  async function act(label: string, fn: (c: ethers.Contract) => Promise<ethers.ContractTransactionResponse>) {
    await runTx(setTx, label, async () => fn(await w.contractFor(SUITE.escrowV2, ESCROW2_ABI)),
      () => { load(); w.refreshBalance(); });
  }

  async function doCreate() {
    if (!valid || !token) return;
    const now = Math.floor(Date.now() / 1000);
    await act('Create advanced agreement', (c) => c.createAgreement(
      seller,
      token.native ? ethers.ZeroAddress : token.address,
      arbiter || ethers.ZeroAddress,
      title.trim(), description.trim(),
      milestones.map((m) => m.title.trim()),
      milestones.map((m) => parseAmount(m.amount)!),
      milestones.map((m) => now + Number(m.days) * 86400),
      milestones.map(() => Number(reviewHours) * 3600),
      splits.map((s) => s.addr),
      splits.map((s) => Math.round(parseFloat(s.pct) * 100)),
    ));
  }

  async function doFund(a: V2Agreement) {
    await runTx(setTx, 'Fund agreement', async () => {
      const c = await w.contractFor(SUITE.escrowV2, ESCROW2_ABI);
      if (a.token === ethers.ZeroAddress) {
        return c.fundAgreement(a.id, { value: a.totalAmount });
      }
      const erc = await w.contractFor(a.token, ERC20_ABI);
      const allowed: bigint = await erc.allowance(w.address, SUITE.escrowV2);
      if (allowed < a.totalAmount) {
        const sent = await erc.approve(SUITE.escrowV2, a.totalAmount);
        setTx({ phase: 'pending', label: 'Approve token', hash: sent.hash });
        await sent.wait();
      }
      return c.fundAgreement(a.id);
    }, () => { load(); w.refreshBalance(); });
  }

  function symbolFor(addr: string): string {
    if (addr === ethers.ZeroAddress) return 'zkLTC';
    return tokens.find((t) => t.address.toLowerCase() === addr.toLowerCase())?.symbol
      ?? shortAddr(addr);
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeEscrow V2</div>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Advanced escrow</h1>
      <p className="mt-2 max-w-2xl text-sm text-mist">
        The same milestone rules as the core escrow, plus: pay in any ERC-20
        (Forge Token, launchpad tokens), split a release across a team by
        percentage, and name a neutral arbiter both sides accept up front.
      </p>
      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="card h-fit p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Scale size={18} className="text-violet-soft" /> New agreement
          </h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="label">Seller address</label>
              <input className="input num" placeholder="0x…" value={seller}
                     onChange={(e) => setSeller(e.target.value.trim())} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Pay in</label>
                <select className="input" value={tokenAddr} onChange={(e) => setTokenAddr(e.target.value)}>
                  {tokens.map((t) => <option key={t.address} value={t.address}>{t.symbol} — {t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Review (hours)</label>
                <input className="input num" inputMode="numeric" value={reviewHours}
                       onChange={(e) => setReviewHours(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Title</label>
              <input className="input" placeholder="e.g. Brand kit sprint" maxLength={120}
                     value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input" rows={2} maxLength={1000} value={description}
                        onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label className="label">Milestones</label>
              <div className="space-y-2">
                {milestones.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input" placeholder={`Milestone ${i + 1} title`} value={m.title}
                           onChange={(e) => setMilestones(milestones.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} />
                    <input className="input num !w-28" inputMode="decimal" placeholder="Amount" value={m.amount}
                           onChange={(e) => setMilestones(milestones.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} />
                    <input className="input num !w-20" inputMode="numeric" placeholder="Days" value={m.days}
                           onChange={(e) => setMilestones(milestones.map((x, j) => j === i ? { ...x, days: e.target.value } : x))} />
                    {milestones.length > 1 && (
                      <button className="btn-ghost !px-2" aria-label="Remove milestone"
                              onClick={() => setMilestones(milestones.filter((_, j) => j !== i))}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {milestones.length < 20 && (
                <button className="btn-ghost mt-2 !py-1.5" onClick={() =>
                  setMilestones([...milestones, { title: '', amount: '', days: '14' }])}>
                  <Plus size={13} /> Add milestone
                </button>
              )}
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Users size={13} /> Team split (optional, must total 100%)
              </label>
              <div className="space-y-2">
                {splits.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input num" placeholder="Recipient 0x…" value={s.addr}
                           onChange={(e) => setSplits(splits.map((x, j) => j === i ? { ...x, addr: e.target.value.trim() } : x))} />
                    <input className="input num !w-24" inputMode="decimal" placeholder="%" value={s.pct}
                           onChange={(e) => setSplits(splits.map((x, j) => j === i ? { ...x, pct: e.target.value } : x))} />
                    <button className="btn-ghost !px-2" aria-label="Remove split"
                            onClick={() => setSplits(splits.filter((_, j) => j !== i))}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn-ghost mt-2 !py-1.5" onClick={() =>
                setSplits([...splits, { addr: '', pct: '' }])}>
                <Plus size={13} /> Add split recipient
              </button>
              {splits.length > 0 && (
                <p className={`mt-1 text-xs ${Math.abs(splitSum - 100) < 0.001 ? 'text-cyan-soft' : 'text-amber'}`}>
                  Total: {splitSum}% {Math.abs(splitSum - 100) < 0.001 ? '✓' : '(must be 100%)'}
                </p>
              )}
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Gavel size={13} /> Arbiter address (optional)
              </label>
              <input className="input num" placeholder="0x… neutral third party" value={arbiter}
                     onChange={(e) => setArbiter(e.target.value.trim())} />
              <p className="mt-1 text-xs text-mist">
                If set, either side can dispute a delivered milestone and the
                arbiter decides release or refund. Without an arbiter, the
                claim/refund clocks decide.
              </p>
            </div>
          </div>
          {w.address ? (
            <button className="btn-primary mt-5 w-full !py-3" disabled={busy || !valid} onClick={doCreate}>
              {busy ? 'Working…' : 'Create agreement'}
            </button>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet
            </button>
          )}
          <p className="mt-3 text-xs text-mist">
            Contract:{' '}
            <a className="num text-violet-soft hover:underline" href={explorerAddr(SUITE.escrowV2) + '?tab=contract'}
               target="_blank" rel="noreferrer">
              {SUITE.escrowV2.slice(0, 10)}…{SUITE.escrowV2.slice(-6)}
            </a>
          </p>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold">Your advanced agreements</h2>
          {!w.address ? (
            <div className="mt-4"><Empty title="Connect your wallet"
              body="Agreements where you are buyer, seller, or arbiter appear here." /></div>
          ) : loading ? <Loading label="Reading agreements…" /> : mine.length === 0 ? (
            <div className="mt-4"><Empty title="None yet"
              body="Create a token, split, or arbiter agreement on the left." /></div>
          ) : (
            <div className="mt-4 space-y-3">
              {mine.map((a) => {
                const me = w.address!.toLowerCase();
                const role = a.buyer.toLowerCase() === me ? 'buyer'
                  : a.seller.toLowerCase() === me ? 'seller' : 'arbiter';
                const sym = symbolFor(a.token);
                return (
                  <div key={a.id} className="card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-display font-semibold">{a.title}</div>
                        <div className="mt-0.5 text-xs text-mist">
                          #{a.id} · you are the {role} · {V2_AGREEMENT[a.status]}
                          {a.arbiter !== ethers.ZeroAddress && <> · arbiter <span className="num">{shortAddr(a.arbiter)}</span></>}
                        </div>
                      </div>
                      <div className="num font-display font-bold">
                        {a.token === ethers.ZeroAddress ? fmtZk(a.totalAmount) : fmtToken(a.totalAmount)} {sym}
                      </div>
                    </div>
                    {a.splitRecipients.length > 0 && (
                      <div className="mt-2 text-xs text-mist">
                        Split: {a.splitRecipients.map((r, i) =>
                          `${shortAddr(r)} ${a.splitBps[i] / 100}%`).join(' · ')}
                      </div>
                    )}
                    <div className="mt-3 space-y-2">
                      {a.milestones.map((m, i) => (
                        <div key={i} className="rounded-xl border border-line bg-navy/60 px-4 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-sm font-medium">{m.title}</div>
                            <span className="chip">{V2_STATES[m.state]}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-mist num">
                            {a.token === ethers.ZeroAddress ? fmtZk(m.amount) : fmtToken(m.amount)} {sym}
                            {' · deadline '}{fmtDate(m.deadline)} ({timeLeft(m.deadline)})
                          </div>
                          {m.note && <div className="mt-1 text-xs text-fog">“{m.note}”</div>}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {role === 'seller' && a.status === 1 && m.state === 0 && (
                              <>
                                <input className="input !w-56 !py-1.5" placeholder="Delivery note / link"
                                       value={notes[`${a.id}-${i}`] ?? ''}
                                       onChange={(e) => setNotes({ ...notes, [`${a.id}-${i}`]: e.target.value })} />
                                <button className="btn-primary !py-1.5" disabled={busy}
                                        onClick={() => act('Mark delivered', (c) =>
                                          c.markDelivered(a.id, i, notes[`${a.id}-${i}`] ?? 'Delivered.'))}>
                                  Mark delivered
                                </button>
                              </>
                            )}
                            {role === 'buyer' && m.state === 1 && (
                              <button className="btn-primary !py-1.5" disabled={busy}
                                      onClick={() => act('Approve milestone', (c) => c.approveMilestone(a.id, i))}>
                                Approve + release
                              </button>
                            )}
                            {role === 'seller' && m.state === 1 && (
                              <button className="btn-ghost !py-1.5" disabled={busy}
                                      onClick={() => act('Claim after review', (c) => c.claimMilestone(a.id, i))}>
                                Claim after review
                              </button>
                            )}
                            {role === 'buyer' && a.status === 1 && m.state === 0 && (
                              <button className="btn-ghost !py-1.5" disabled={busy}
                                      onClick={() => act('Refund after deadline', (c) => c.refundMilestone(a.id, i))}>
                                Refund after deadline
                              </button>
                            )}
                            {(role === 'buyer' || role === 'seller') && m.state === 1 &&
                              a.arbiter !== ethers.ZeroAddress && (
                              <button className="btn-ghost !py-1.5 !border-amber/50 !text-amber" disabled={busy}
                                      onClick={() => act('Open dispute', (c) => c.openDispute(a.id, i))}>
                                <Gavel size={13} /> Open dispute
                              </button>
                            )}
                            {role === 'arbiter' && m.state === 4 && (
                              <>
                                <button className="btn-primary !py-1.5" disabled={busy}
                                        onClick={() => act('Resolve: release to seller', (c) =>
                                          c.resolveDispute(a.id, i, true))}>
                                  Release to seller
                                </button>
                                <button className="btn-ghost !py-1.5 !border-rose/50 !text-rose" disabled={busy}
                                        onClick={() => act('Resolve: refund buyer', (c) =>
                                          c.resolveDispute(a.id, i, false))}>
                                  Refund buyer
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {role === 'buyer' && a.status === 0 && (
                        <>
                          <button className="btn-primary !py-1.5" disabled={busy} onClick={() => doFund(a)}>
                            Fund {a.token === ethers.ZeroAddress ? fmtZk(a.totalAmount) : fmtToken(a.totalAmount)} {sym}
                          </button>
                          <button className="btn-ghost !py-1.5" disabled={busy}
                                  onClick={() => act('Cancel agreement', (c) => c.cancelAgreement(a.id))}>
                            Cancel
                          </button>
                        </>
                      )}
                      <button className="btn-ghost !py-1.5" disabled={busy}
                              onClick={() => act('Withdraw native balance', (c) => c.withdraw())}>
                        Withdraw zkLTC balance
                      </button>
                      {a.token !== ethers.ZeroAddress && (
                        <button className="btn-ghost !py-1.5" disabled={busy}
                                onClick={() => act(`Withdraw ${sym} balance`, (c) => c.withdrawToken(a.token))}>
                          Withdraw {sym} balance
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
