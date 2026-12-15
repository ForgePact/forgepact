import { useCallback, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { CalendarCheck2, Coins, Droplets, Flame, Trophy, Wallet } from 'lucide-react';
import {
  CHAIN, FAUCET, explorerAddr, fmtZk, readFaucet,
} from '../lib/chain';
import { TxState, friendlyError, useWallet } from '../lib/wallet';
import { SectionTitle, TxBanner } from '../components/ui';

type UserState = {
  nextClaimAt: number;
  nextCheckInAt: number;
  streak: number;
  totalCheckIns: number;
  points: number;
  totalClaimed: bigint;
  bonusReady: boolean;
};

function countdown(untilSec: number, nowSec: number): string {
  const d = untilSec - nowSec;
  if (d <= 0) return 'now';
  const h = Math.floor(d / 3600);
  const m = Math.floor((d % 3600) / 60);
  return h > 0 ? `in ${h}h ${m}m` : `in ${m}m`;
}

export default function Faucet() {
  const w = useWallet();
  const [pool, setPool] = useState<bigint | null>(null);
  const [me, setMe] = useState<UserState | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const [nowSec, setNowSec] = useState(Math.floor(Date.now() / 1000));
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const refresh = useCallback(async () => {
    try {
      const c = readFaucet();
      setPool(await c.poolBalance());
      if (w.address) {
        const s = await c.userState(w.address);
        setMe({
          nextClaimAt: Number(s[1]),
          nextCheckInAt: Number(s[3]),
          streak: Number(s[4]),
          totalCheckIns: Number(s[5]),
          points: Number(s[6]),
          totalClaimed: s[7] as bigint,
          bonusReady: Boolean(s[8]),
        });
      } else setMe(null);
    } catch { /* RPC hiccup: keep last values */ }
  }, [w.address]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const t = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);

  async function act(label: string, fn: (c: ethers.Contract) => Promise<ethers.TransactionResponse>) {
    try {
      const contract = await w.faucetContract();
      setTx({ phase: 'signing', label });
      const sent = await fn(contract);
      setTx({ phase: 'pending', label, hash: sent.hash });
      await sent.wait();
      setTx({ phase: 'done', label, hash: sent.hash });
      await refresh();
      w.refreshBalance();
    } catch (e) {
      setTx({ phase: 'error', label, message: friendlyError(e) });
    }
  }

  const claimReady = me !== null && (me.nextClaimAt === 0 || nowSec >= me.nextClaimAt);
  const checkInReady = me !== null && (me.nextCheckInAt === 0 || nowSec >= me.nextCheckInAt);
  const poolCoversClaim = pool !== null && pool >= ethers.parseEther('0.01');
  const poolCoversBonus = pool !== null && pool >= ethers.parseEther('0.1');

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <SectionTitle
        kicker="Faucet + daily check-in"
        title="Free zkLTC to start, a streak worth keeping"
        body="Claim 0.01 zkLTC once every 24 hours, check in daily for points, and a 7-day streak pays a 0.1 zkLTC bonus. All of it is enforced by a verified contract with no owner — the pool can only pay out through these rules."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="card p-6">
          <div className="text-xs font-medium uppercase tracking-wider text-mist">Pool balance, live</div>
          <div className="mt-1.5 font-display text-3xl font-bold num">
            {pool !== null ? `${fmtZk(pool)} zkLTC` : '—'}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-mist">
            Funded by the project and refilled from the official LiteForge
            faucet. Anyone may top it up; nobody can withdraw from it.
          </p>
          {pool !== null && !poolCoversClaim && (
            <p className="mt-3 text-sm text-amber">
              The pool cannot cover a claim right now. Use the{' '}
              <a className="underline" href={CHAIN.faucet} target="_blank" rel="noreferrer">official faucet</a>{' '}
              (0.05 zkLTC / 24h) while it refills.
            </p>
          )}
          <a className="mt-4 inline-block text-sm text-violet-soft hover:underline num break-all"
             href={explorerAddr(FAUCET) + '?tab=contract'} target="_blank" rel="noreferrer">
            Verified contract {FAUCET.slice(0, 10)}…{FAUCET.slice(-6)}
          </a>
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-2">
            <Droplets size={20} className="text-cyan" />
            <h3 className="font-display text-base font-semibold">Faucet — 0.01 zkLTC / 24h</h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-mist">
            One claim per address per 24 hours, enforced on-chain. Enough for
            gas on dozens of ForgePact transactions.
          </p>
          {w.address ? (
            <>
              <button className="btn-primary mt-5 w-full !py-3"
                      disabled={busy || !claimReady || !poolCoversClaim}
                      onClick={() => act('Claiming 0.01 zkLTC', (c) => c.claimFaucet())}>
                <Coins size={16} />
                {claimReady ? 'Claim 0.01 zkLTC' : `Next claim ${me ? countdown(me.nextClaimAt, nowSec) : ''}`}
              </button>
              {me && me.totalClaimed > 0n && (
                <p className="mt-3 text-xs text-mist num">
                  You have claimed {fmtZk(me.totalClaimed)} zkLTC lifetime from this contract.
                </p>
              )}
            </>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={16} /> Connect wallet to claim
            </button>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-2">
            <Flame size={20} className="text-amber" />
            <h3 className="font-display text-base font-semibold">Daily check-in — 7-day streak</h3>
          </div>
          <div className="mt-4 flex gap-1.5" aria-label={`Streak day ${me?.streak ?? 0} of 7`}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <div key={d}
                   className={`flex h-10 flex-1 items-center justify-center rounded-lg border font-display text-sm font-bold num ${
                     me && d <= me.streak
                       ? 'border-amber/60 bg-amber/15 text-amber'
                       : 'border-line bg-navy/50 text-mist'}`}>
                {d}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-mist">
            {me
              ? <>Day <span className="num font-semibold text-fog">{me.streak}</span> of 7 ·{' '}
                  <span className="num font-semibold text-fog">{me.points}</span> points ·{' '}
                  <span className="num">{me.totalCheckIns}</span> total check-ins.</>
              : 'Connect your wallet to see your streak and points.'}
          </p>
          {w.address ? (
            <>
              <button className="btn-primary mt-4 w-full !py-3"
                      disabled={busy || !checkInReady}
                      onClick={() => act('Daily check-in', (c) => c.checkIn())}>
                <CalendarCheck2 size={16} />
                {checkInReady ? 'Check in for today' : `Next check-in ${me ? countdown(me.nextCheckInAt, nowSec) : ''}`}
              </button>
              {me?.bonusReady && (
                <button className="btn-ghost mt-3 w-full !py-3"
                        disabled={busy || !poolCoversBonus}
                        onClick={() => act('Claiming streak bonus', (c) => c.claimStreakBonus())}>
                  <Trophy size={16} />
                  {poolCoversBonus ? 'Claim 0.1 zkLTC streak bonus' : 'Bonus ready — pool refilling'}
                </button>
              )}
            </>
          ) : (
            <button className="btn-primary mt-4 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={16} /> Connect wallet to check in
            </button>
          )}
        </div>
      </div>

      <div className="card mt-6 p-6 text-sm leading-relaxed text-mist">
        <h3 className="font-display text-base font-semibold text-paper">How the streak clock works</h3>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>A "day" is a rolling window, not a calendar day: your next check-in unlocks <span className="text-fog">20 hours</span> after the previous one.</li>
          <li>The streak survives if you check in within <span className="text-fog">48 hours</span> of the last one. Miss that window and it resets to day 1.</li>
          <li>Day 7 pays <span className="text-fog">0.1 zkLTC</span> and resets the streak. If the pool is short at that moment, your completed streak is kept and the bonus stays claimable after refill.</li>
          <li>Each check-in earns <span className="text-fog">10 points</span>. Points are a record of showing up — they are not a token and have no monetary value.</li>
          <li>Honest limit: per-address cooldowns cannot stop multi-wallet claims. That is accepted for a testnet faucet; the official faucet remains the main source.</li>
        </ul>
      </div>

      <div className="mt-5">
        <TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} />
      </div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}
    </div>
  );
}
