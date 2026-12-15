import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, HandCoins, Wallet } from 'lucide-react';
import {
  Agreement, explorerAddr, fetchAgreement, fmtZk, readContract,
} from '../lib/chain';
import { TxState, friendlyError, useWallet } from '../lib/wallet';
import { AgreementCard } from '../components/AgreementCard';
import { Empty, Loading, Stat, TxBanner } from '../components/ui';

export default function Profile({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [withdrawable, setWithdrawable] = useState<bigint | null>(null);
  const [mine, setMine] = useState<{ a: Agreement; role: 'buyer' | 'seller' }[]>([]);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const load = useCallback(async () => {
    if (!w.address) return;
    setLoading(true);
    try {
      const c = readContract();
      const [bal, lists] = await Promise.all([
        c.withdrawable(w.address),
        c.getUserAgreements(w.address),
      ]);
      setWithdrawable(bal);
      const [asBuyer, asSeller] = lists;
      const buyer = await Promise.all(asBuyer.map((id: bigint) => fetchAgreement(Number(id))));
      const seller = await Promise.all(asSeller.map((id: bigint) => fetchAgreement(Number(id))));
      setMine([
        ...buyer.map((a) => ({ a, role: 'buyer' as const })),
        ...seller.map((a) => ({ a, role: 'seller' as const })),
      ].sort((x, y) => y.a.id - x.a.id));
    } catch { /* keep prior */ } finally { setLoading(false); }
  }, [w.address]);

  useEffect(() => { load(); }, [load]);

  if (!w.address) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-10">
        <h1 className="font-display text-3xl font-bold tracking-tight">Profile</h1>
        <div className="mt-8">
          <Empty title="Connect your wallet"
                 body="Your profile is your on-chain record: agreements, earnings, and withdrawable balance."
                 action={<button className="btn-primary" onClick={w.connect} disabled={w.connecting}>
                   <Wallet size={15} /> Connect wallet</button>} />
        </div>
      </div>
    );
  }

  const asSeller = mine.filter((x) => x.role === 'seller');
  const asBuyer = mine.filter((x) => x.role === 'buyer');
  const completedAsSeller = asSeller.filter((x) => x.a.status === 2).length;
  const milestonesPaid = asSeller.reduce(
    (n, x) => n + x.a.milestones.filter((m) => m.state === 2).length, 0);
  const earned = asSeller.reduce(
    (s, x) => s + x.a.milestones.filter((m) => m.state === 2).reduce((t, m) => t + m.amount, 0n), 0n);
  const spent = asBuyer.reduce(
    (s, x) => s + x.a.milestones.filter((m) => m.state === 2).reduce((t, m) => t + m.amount, 0n), 0n);

  async function withdraw() {
    try {
      const contract = await w.signerContract();
      setTx({ phase: 'signing', label: 'Withdrawing balance' });
      const sent = await contract.withdraw();
      setTx({ phase: 'pending', label: 'Withdrawing balance', hash: sent.hash });
      await sent.wait();
      setTx({ phase: 'done', label: 'Withdrawal complete', hash: sent.hash });
      await load();
      w.refreshBalance();
    } catch (e) {
      setTx({ phase: 'error', label: 'Withdrawal failed', message: friendlyError(e) });
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="font-display text-3xl font-bold tracking-tight">Profile</h1>
      <a className="num mt-2 inline-flex items-center gap-1.5 break-all text-sm text-violet-soft hover:underline"
         href={explorerAddr(w.address)} target="_blank" rel="noreferrer">
        {w.address} <ExternalLink size={13} />
      </a>

      <div className="card mt-8 flex flex-wrap items-center justify-between gap-4 !border-cyan/30 p-6">
        <div>
          <div className="text-xs uppercase tracking-wider text-mist">Withdrawable balance</div>
          <div className="mt-1 font-display text-3xl font-bold num">
            {withdrawable === null ? '—' : `${fmtZk(withdrawable)} zkLTC`}
          </div>
          <p className="mt-1 text-sm text-mist">
            Released milestone payments and refunds collect here until you withdraw.
          </p>
        </div>
        <button className="btn-primary !px-6 !py-3" disabled={busy || !withdrawable}
                onClick={withdraw}>
          <HandCoins size={16} /> Withdraw
        </button>
      </div>
      <div className="mt-4">
        <TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} />
      </div>

      {loading ? <Loading label="Loading your record…" /> : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Agreements as seller" value={asSeller.length}
                  sub={`${completedAsSeller} completed in full`} />
            <Stat label="Milestones paid to you" value={milestonesPaid}
                  sub={`${fmtZk(earned)} zkLTC earned`} />
            <Stat label="Agreements as buyer" value={asBuyer.length}
                  sub={`${fmtZk(spent)} zkLTC paid out`} />
            <Stat label="Wallet balance" value={w.balance !== null ? `${fmtZk(w.balance)} zkLTC` : '—'}
                  sub="LitVM LiteForge testnet" />
          </div>

          <h2 className="mt-10 font-display text-lg font-semibold">Your agreements</h2>
          <div className="mt-4 space-y-3">
            {mine.length === 0 && (
              <Empty title="No agreements yet"
                     body="Create one as a buyer, or share your address with a client so they can name you as seller."
                     action={<button className="btn-primary" onClick={() => go('create')}>Create an agreement</button>} />
            )}
            {mine.slice(0, 8).map(({ a, role }) => (
              <AgreementCard key={a.id} a={a} go={go} role={role} />
            ))}
          </div>
          <p className="mt-4 text-xs text-mist">
            Reputation on ForgePact is simply this record: completed agreements and
            paid milestones, verifiable by anyone on-chain. There are no reviews to buy
            and no scores to game.
          </p>
        </>
      )}
    </div>
  );
}
