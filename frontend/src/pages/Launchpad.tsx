import { useCallback, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { ExternalLink, Rocket, Wallet } from 'lucide-react';
import { explorerAddr, fmtDate, shortAddr } from '../lib/chain';
import {
  LAUNCHPAD_ABI, Launch, SUITE, fetchLaunches, fmtToken, parseAmount,
} from '../lib/suite';
import { TxState, runTx, useWallet } from '../lib/wallet';
import { Empty, Loading, TxBanner } from '../components/ui';

export default function Launchpad({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [supply, setSupply] = useState('1000000');
  const [description, setDescription] = useState('');
  const [seed, setSeed] = useState(true);
  const [tokenForLP, setTokenForLP] = useState('100000');
  const [zkSeed, setZkSeed] = useState('0.002');

  const load = useCallback(async () => {
    try { setLaunches(await fetchLaunches()); } catch { /* keep */ }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const supplyWei = parseAmount(supply);
  const lpWei = parseAmount(tokenForLP);
  const zkWei = parseAmount(zkSeed);
  const valid = name.trim().length > 0 && symbol.trim().length > 0 && supplyWei !== null &&
    (!seed || (lpWei !== null && zkWei !== null && lpWei < supplyWei));

  async function doLaunch() {
    if (!valid || !supplyWei) return;
    await runTx(setTx, seed ? 'Launch token + seed liquidity' : 'Launch token', async () => {
      const c = await w.contractFor(SUITE.launchpad, LAUNCHPAD_ABI);
      if (seed && lpWei && zkWei) {
        return c.launchAndSeed(name.trim(), symbol.trim().toUpperCase(), supplyWei,
          description.trim(), lpWei, { value: zkWei });
      }
      return c.launch(name.trim(), symbol.trim().toUpperCase(), supplyWei, description.trim());
    }, () => { load(); w.refreshBalance(); });
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeLaunchpad</div>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Launchpad</h1>
      <p className="mt-2 max-w-2xl text-sm text-mist">
        Anyone can launch a fixed-supply ERC-20 and seed its first ForgeDEX
        pool in the same transaction, so it is tradeable immediately.
        No launch fee, no vetting — launched tokens are unaudited testnet
        assets created by strangers. They can be worthless. Not financial advice.
      </p>

      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="card h-fit p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Rocket size={18} className="text-violet-soft" /> Launch a token
          </h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="label">Token name</label>
              <input className="input" placeholder="e.g. Bakery Coin" maxLength={64}
                     value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Symbol</label>
                <input className="input uppercase" placeholder="BAKE" maxLength={12}
                       value={symbol} onChange={(e) => setSymbol(e.target.value)} />
              </div>
              <div>
                <label className="label">Total supply</label>
                <input className="input num" inputMode="decimal"
                       value={supply} onChange={(e) => setSupply(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input" rows={2} maxLength={500}
                        placeholder="What is this token for? Be honest — it is a testnet token."
                        value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-violet" checked={seed}
                     onChange={(e) => setSeed(e.target.checked)} />
              Seed the first liquidity pool in the same transaction
            </label>
            {seed && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tokens into pool</label>
                  <input className="input num" inputMode="decimal"
                         value={tokenForLP} onChange={(e) => setTokenForLP(e.target.value)} />
                </div>
                <div>
                  <label className="label">zkLTC into pool</label>
                  <input className="input num" inputMode="decimal"
                         value={zkSeed} onChange={(e) => setZkSeed(e.target.value)} />
                </div>
              </div>
            )}
            {seed && supplyWei && lpWei && zkWei && (
              <p className="text-xs text-mist">
                Starting price ≈ <span className="num text-fog">
                  {fmtToken((zkWei * 10n ** 18n) / lpWei)} zkLTC
                </span> per token. LP tokens and the remaining{' '}
                <span className="num text-fog">{fmtToken(supplyWei - lpWei)}</span> tokens go to your wallet.
              </p>
            )}
          </div>
          {w.address ? (
            <button className="btn-primary mt-5 w-full !py-3" disabled={busy || !valid} onClick={doLaunch}>
              {busy ? 'Working…' : seed ? 'Launch + seed liquidity' : 'Launch token'}
            </button>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet to launch
            </button>
          )}
          <p className="mt-3 text-xs text-mist">
            Fixed supply, no mint after launch, no owner, no taxes.
            Contract:{' '}
            <a className="num text-violet-soft hover:underline" href={explorerAddr(SUITE.launchpad) + '?tab=contract'}
               target="_blank" rel="noreferrer">
              {SUITE.launchpad.slice(0, 10)}…{SUITE.launchpad.slice(-6)}
            </a>
          </p>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold">Launched tokens</h2>
          {loading ? <Loading label="Reading launches…" /> : launches.length === 0 ? (
            <div className="mt-4"><Empty title="No launches yet" body="Be the first to launch a testnet token." /></div>
          ) : (
            <div className="mt-4 space-y-3">
              {launches.map((l) => (
                <div key={l.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-display font-semibold">
                        {l.name} <span className="text-violet-soft">${l.symbol}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-mist">
                        by <span className="num">{shortAddr(l.creator)}</span> · {fmtDate(l.createdAt)} · supply{' '}
                        <span className="num">{fmtToken(l.supply, 0)}</span>
                      </div>
                    </div>
                    <span className={`chip ${l.pair !== ethers.ZeroAddress ? '!border-cyan/40 text-cyan-soft' : ''}`}>
                      {l.pair !== ethers.ZeroAddress ? 'Tradeable' : 'No pool yet'}
                    </span>
                  </div>
                  {l.description && <p className="mt-2 text-sm text-mist">{l.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <a className="num text-violet-soft hover:underline" href={explorerAddr(l.token)}
                       target="_blank" rel="noreferrer">
                      Token {l.token.slice(0, 10)}… <ExternalLink size={11} className="inline" />
                    </a>
                    {l.pair !== ethers.ZeroAddress && (
                      <a className="num text-violet-soft hover:underline" href={explorerAddr(l.pair)}
                         target="_blank" rel="noreferrer">
                        Pool {l.pair.slice(0, 10)}… <ExternalLink size={11} className="inline" />
                      </a>
                    )}
                    {l.pair !== ethers.ZeroAddress && (
                      <button className="text-cyan-soft hover:underline" onClick={() => go('swap')}>
                        Trade on ForgeDEX →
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
