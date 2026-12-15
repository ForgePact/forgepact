import { useCallback, useEffect, useState } from 'react';
import { Award, ExternalLink, HandCoins, Search, Star, Wallet } from 'lucide-react';
import { ethers } from 'ethers';
import { CERT_ABI, REP_ABI, SUITE, readSuite } from '../lib/suite';
import { runTx } from '../lib/wallet';
import {
  Agreement, explorerAddr, fetchAgreement, fmtZk, readContract,
} from '../lib/chain';
import { TxState, friendlyError, useWallet } from '../lib/wallet';
import { AgreementCard } from '../components/AgreementCard';
import { Avatar, Empty, Loading, Stat, TxBanner } from '../components/ui';
import ProfileEdit from '../components/ProfileEdit';

export default function Profile({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [withdrawable, setWithdrawable] = useState<bigint | null>(null);
  const [mine, setMine] = useState<{ a: Agreement; role: 'buyer' | 'seller' }[]>([]);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [rep, setRep] = useState<bigint[] | null>(null);
  const [certBalance, setCertBalance] = useState<bigint>(0n);
  const [lookupAddr, setLookupAddr] = useState('');
  const [lookupRep, setLookupRep] = useState<bigint[] | null>(null);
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
      try {
        const [score, certs] = await Promise.all([
          readSuite(SUITE.reputation, REP_ABI).score(w.address),
          readSuite(SUITE.certificate, CERT_ABI).balanceOf(w.address),
        ]);
        setRep([...score]);
        setCertBalance(certs);
      } catch { /* suite read best-effort */ }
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
          <Empty title="Sign in"
                 body="Login dengan Gmail, buat akun ForgePact, atau connect MetaMask/Rabby. Profil, reputasi, dan saldo kamu tampil di sini."
                 action={<button className="btn-primary" onClick={w.connect}>
                   <Wallet size={15} /> Sign in / Connect</button>} />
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
      <div className="flex items-center gap-4">
        <Avatar size={56} />
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {w.profile.nickname.trim() || 'Profile'}
          </h1>
          <span className="chip mt-1">
            {w.mode === 'embedded' ? 'Akun ForgePact (embedded)' : 'Wallet extension'}
            {w.profile.gmail && <> · {w.profile.gmail.email}</>}
            {w.profile.x && <> · @{w.profile.x.handle}</>}
          </span>
        </div>
      </div>
      <a className="num mt-3 inline-flex items-center gap-1.5 break-all text-sm text-violet-soft hover:underline"
         href={explorerAddr(w.address)} target="_blank" rel="noreferrer">
        {w.address} <ExternalLink size={13} />
      </a>

      <ProfileEdit />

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

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Star size={18} className="text-amber" /> On-chain reputation
              </h2>
              <div className="mt-3 font-display text-4xl font-bold num">
                {rep ? rep[0].toString() : '—'}
                <span className="ml-2 text-sm font-medium text-mist">points</span>
              </div>
              {rep && (
                <dl className="mt-3 space-y-1 text-sm text-mist">
                  <div className="flex justify-between"><dt>Completed as seller (+25 each)</dt><dd className="num text-fog">{rep[1].toString()}</dd></div>
                  <div className="flex justify-between"><dt>Milestones released to you (+10)</dt><dd className="num text-fog">{rep[2].toString()}</dd></div>
                  <div className="flex justify-between"><dt>Milestones refunded (−15)</dt><dd className="num text-fog">{rep[3].toString()}</dd></div>
                  <div className="flex justify-between"><dt>Milestones you paid as buyer (+5)</dt><dd className="num text-fog">{rep[4].toString()}</dd></div>
                </dl>
              )}
              <p className="mt-3 text-xs text-mist">
                Computed live by the ForgeReputation contract from escrow state.
                Anyone can recompute it; there is nothing to buy or game.
              </p>
              <div className="mt-4 flex gap-2">
                <input className="input num" placeholder="Look up any address 0x…"
                       value={lookupAddr} onChange={(e) => setLookupAddr(e.target.value.trim())} />
                <button className="btn-ghost shrink-0" disabled={!ethers.isAddress(lookupAddr)}
                        onClick={async () => {
                          try {
                            const score = await readSuite(SUITE.reputation, REP_ABI).score(lookupAddr);
                            setLookupRep([...score]);
                          } catch { setLookupRep(null); }
                        }}>
                  <Search size={14} /> Check
                </button>
              </div>
              {lookupRep && (
                <p className="mt-2 text-sm text-mist">
                  Score <span className="num font-semibold text-fog">{lookupRep[0].toString()}</span>
                  {' '}· {lookupRep[6].toString()} agreements as seller, {lookupRep[5].toString()} as buyer,
                  {' '}{lookupRep[2].toString()} milestones released.
                </p>
              )}
            </div>
            <div className="card p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Award size={18} className="text-cyan" /> Completion certificates
              </h2>
              <p className="mt-2 text-sm text-mist">
                You hold <span className="num font-semibold text-fog">{certBalance.toString()}</span>{' '}
                ForgePact Certificate NFT(s). Mint one for any settled agreement
                below — metadata is generated on-chain from the agreement itself.
              </p>
              <div className="mt-3 space-y-2">
                {mine.filter(({ a }) => a.status === 2 || a.status === 3).slice(0, 5).map(({ a }) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-navy/60 px-4 py-2.5">
                    <div className="min-w-0 truncate text-sm">{a.title} <span className="text-mist">#{a.id}</span></div>
                    <button className="btn-ghost shrink-0 !py-1.5" disabled={busy}
                            onClick={() => runTx(setTx, 'Mint certificate', async () => {
                              const c = await w.contractFor(SUITE.certificate, CERT_ABI);
                              return c.mintCertificate(a.id);
                            }, load)}>
                      Mint NFT
                    </button>
                  </div>
                ))}
                {mine.filter(({ a }) => a.status === 2 || a.status === 3).length === 0 && (
                  <p className="text-sm text-mist">No settled agreements yet — finish one and mint its certificate here.</p>
                )}
              </div>
            </div>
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
