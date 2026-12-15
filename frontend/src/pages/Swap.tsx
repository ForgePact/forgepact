import { useCallback, useEffect, useMemo, useState } from 'react';
import { ethers } from 'ethers';
import {
  ArrowDownUp, Droplets, ExternalLink, Info, Plus, RefreshCw, Wallet,
} from 'lucide-react';
import { CHAIN, explorerAddr, readProvider } from '../lib/chain';
import {
  ERC20_ABI, FACTORY_ABI, PAIR_ABI, ROUTER_ABI, SUITE, TokenInfo,
  fetchPairs, fetchTokenList, fmtToken, parseAmount, readSuite, PairInfo,
} from '../lib/suite';
import { TxState, runTx, useWallet } from '../lib/wallet';
import { Empty, Loading, TxBanner } from '../components/ui';

function TokenSelect({ tokens, value, onChange, exclude }: {
  tokens: TokenInfo[]; value: string; onChange: (a: string) => void; exclude?: string;
}) {
  return (
    <select className="input !w-auto shrink-0 font-semibold" value={value}
            onChange={(e) => onChange(e.target.value)}>
      {tokens.filter((t) => t.address !== exclude).map((t) => (
        <option key={t.address} value={t.address}>{t.symbol}</option>
      ))}
    </select>
  );
}

async function tokenBalance(t: TokenInfo, who: string): Promise<bigint> {
  if (t.native) return readProvider.getBalance(who);
  return readSuite(t.address, ERC20_ABI).balanceOf(who);
}

/** Path through WzkLTC when neither side is native/WzkLTC. */
function swapPath(from: TokenInfo, to: TokenInfo): string[] {
  const a = from.native ? SUITE.wzkltc : from.address;
  const b = to.native ? SUITE.wzkltc : to.address;
  if (a.toLowerCase() === SUITE.wzkltc.toLowerCase() || b.toLowerCase() === SUITE.wzkltc.toLowerCase()) {
    return [a, b];
  }
  return [a, SUITE.wzkltc, b];
}

export default function Swap({ mode, go }: { mode: 'swap' | 'liquidity'; go: (r: string) => void }) {
  const w = useWallet();
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [pairs, setPairs] = useState<PairInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState<TxState>({ phase: 'idle' });
  const busy = tx.phase === 'signing' || tx.phase === 'pending';

  const [fromAddr, setFromAddr] = useState('native');
  const [toAddr, setToAddr] = useState(SUITE.forgeToken);
  const [amountIn, setAmountIn] = useState('');
  const [quote, setQuote] = useState<bigint | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [slippage, setSlippage] = useState('1');
  const [balances, setBalances] = useState<Record<string, bigint>>({});

  // liquidity form
  const [liqToken, setLiqToken] = useState(SUITE.forgeToken);
  const [liqTokenAmt, setLiqTokenAmt] = useState('');
  const [liqZkAmt, setLiqZkAmt] = useState('');
  const [myLp, setMyLp] = useState<Record<string, bigint>>({});

  const load = useCallback(async () => {
    try {
      const [t, p] = await Promise.all([fetchTokenList(), fetchPairs()]);
      setTokens(t);
      setPairs(p);
      if (w.address) {
        const bal: Record<string, bigint> = {};
        await Promise.all(t.map(async (tok) => {
          try { bal[tok.address] = await tokenBalance(tok, w.address!); } catch { /* skip */ }
        }));
        setBalances(bal);
        const lp: Record<string, bigint> = {};
        await Promise.all(p.map(async (pair) => {
          try { lp[pair.pair] = await readSuite(pair.pair, PAIR_ABI).balanceOf(w.address); } catch { /* skip */ }
        }));
        setMyLp(lp);
      }
    } catch { /* keep prior */ } finally { setLoading(false); }
  }, [w.address]);

  useEffect(() => { load(); }, [load]);

  const from = tokens.find((t) => t.address === fromAddr);
  const to = tokens.find((t) => t.address === toAddr);
  const amountInWei = parseAmount(amountIn);

  useEffect(() => {
    setQuote(null);
    setQuoteErr(null);
    if (!from || !to || !amountInWei) return;
    let cancelled = false;
    (async () => {
      try {
        const router = readSuite(SUITE.router, ROUTER_ABI);
        const amounts = await router.getAmountsOut(amountInWei, swapPath(from, to));
        if (!cancelled) setQuote(amounts[amounts.length - 1]);
      } catch {
        if (!cancelled) setQuoteErr('No liquidity for this pair yet. Add liquidity first, or pick another token.');
      }
    })();
    return () => { cancelled = true; };
  }, [from, to, amountInWei]);

  const priceImpact = useMemo(() => {
    if (!from || !to || !amountInWei || !quote) return null;
    // Compare execution price vs spot from the first hop reserves.
    const path = swapPath(from, to);
    const pair = pairs.find((p) =>
      (p.token0.toLowerCase() === path[0].toLowerCase() && p.token1.toLowerCase() === path[1].toLowerCase()) ||
      (p.token1.toLowerCase() === path[0].toLowerCase() && p.token0.toLowerCase() === path[1].toLowerCase()));
    if (!pair) return null;
    const [rIn, rOut] = pair.token0.toLowerCase() === path[0].toLowerCase()
      ? [pair.reserve0, pair.reserve1] : [pair.reserve1, pair.reserve0];
    if (rIn === 0n) return null;
    const spot = Number(ethers.formatEther(rOut)) / Number(ethers.formatEther(rIn));
    const exec = Number(ethers.formatEther(quote)) / Number(ethers.formatEther(amountInWei));
    if (spot === 0) return null;
    return Math.max(0, (1 - exec / spot) * 100);
  }, [from, to, amountInWei, quote, pairs]);

  async function ensureAllowance(tokenAddr: string, spender: string, amount: bigint) {
    const c = await w.contractFor(tokenAddr, ERC20_ABI);
    const allowed: bigint = await c.allowance(w.address, spender);
    if (allowed < amount) {
      const sent = await c.approve(spender, amount);
      setTx({ phase: 'pending', label: 'Approve token', hash: sent.hash });
      await sent.wait();
    }
  }

  async function doSwap() {
    if (!from || !to || !amountInWei || !quote || !w.address) return;
    const slipBps = BigInt(Math.round(parseFloat(slippage || '1') * 100));
    const minOut = (quote * (10000n - slipBps)) / 10000n;
    const deadline = Math.floor(Date.now() / 1000) + 1200;
    const path = swapPath(from, to);
    await runTx(setTx, `Swap ${from.symbol} → ${to.symbol}`, async () => {
      const router = await w.contractFor(SUITE.router, ROUTER_ABI);
      if (from.native) {
        return router.swapExactETHForTokens(minOut, path, w.address, deadline, { value: amountInWei });
      }
      await ensureAllowance(from.address, SUITE.router, amountInWei);
      if (to.native) {
        return router.swapExactTokensForETH(amountInWei, minOut, path, w.address, deadline);
      }
      return router.swapExactTokensForTokens(amountInWei, minOut, path, w.address, deadline);
    }, () => { load(); w.refreshBalance(); });
  }

  async function doAddLiquidity() {
    const tok = tokens.find((t) => t.address === liqToken);
    const tokenWei = parseAmount(liqTokenAmt);
    const zkWei = parseAmount(liqZkAmt);
    if (!tok || tok.native || !tokenWei || !zkWei || !w.address) return;
    const deadline = Math.floor(Date.now() / 1000) + 1200;
    await runTx(setTx, `Add liquidity ${tok.symbol}/zkLTC`, async () => {
      await ensureAllowance(tok.address, SUITE.router, tokenWei);
      const router = await w.contractFor(SUITE.router, ROUTER_ABI);
      return router.addLiquidityETH(tok.address, tokenWei, 0, 0, w.address, deadline, { value: zkWei });
    }, () => { load(); w.refreshBalance(); });
  }

  async function doRemoveLiquidity(pair: PairInfo, fraction: number) {
    const lp = myLp[pair.pair];
    if (!lp || lp === 0n || !w.address) return;
    const amount = (lp * BigInt(Math.round(fraction * 100))) / 100n;
    if (amount === 0n) return;
    const deadline = Math.floor(Date.now() / 1000) + 1200;
    const other = pair.token0.toLowerCase() === SUITE.wzkltc.toLowerCase() ? pair.token1 : pair.token0;
    await runTx(setTx, `Remove liquidity ${pair.symbol0}/${pair.symbol1}`, async () => {
      await ensureAllowance(pair.pair, SUITE.router, amount);
      const router = await w.contractFor(SUITE.router, ROUTER_ABI);
      if (pair.token0.toLowerCase() === SUITE.wzkltc.toLowerCase() ||
          pair.token1.toLowerCase() === SUITE.wzkltc.toLowerCase()) {
        return router.removeLiquidityETH(other, amount, 0, 0, w.address, deadline);
      }
      return router.removeLiquidity(pair.token0, pair.token1, amount, 0, 0, w.address, deadline);
    }, () => { load(); w.refreshBalance(); });
  }

  if (loading) return <div className="mx-auto max-w-4xl px-5 py-10"><Loading label="Reading pools…" /></div>;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">ForgeDEX</div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">
            {mode === 'swap' ? 'Swap' : 'Liquidity'}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-mist">
            Constant-product AMM (x·y=k) with a 0.3% fee to liquidity providers.
            Quotes and reserves are read live from the pair contracts.
          </p>
        </div>
        <div className="flex gap-2">
          <button className={mode === 'swap' ? 'btn-primary' : 'btn-ghost'} onClick={() => go('swap')}>Swap</button>
          <button className={mode === 'liquidity' ? 'btn-primary' : 'btn-ghost'} onClick={() => go('liquidity')}>
            <Droplets size={15} /> Liquidity
          </button>
        </div>
      </div>

      <div className="mt-6"><TxBanner tx={tx} onClose={() => setTx({ phase: 'idle' })} /></div>
      {w.error && <p className="mt-3 text-sm text-rose">{w.error}</p>}

      {mode === 'swap' && (
        <div className="card mx-auto mt-6 max-w-lg p-6">
          <label className="label">You pay</label>
          <div className="flex gap-2">
            <input className="input num" inputMode="decimal" placeholder="0.0"
                   value={amountIn} onChange={(e) => setAmountIn(e.target.value)} />
            <TokenSelect tokens={tokens} value={fromAddr} exclude={toAddr}
                         onChange={(a) => setFromAddr(a)} />
          </div>
          {w.address && from && balances[from.address] !== undefined && (
            <div className="mt-1.5 text-right text-xs text-mist num">
              Balance: {fmtToken(balances[from.address])} {from.symbol}
            </div>
          )}
          <div className="my-3 flex justify-center">
            <button className="btn-ghost !rounded-full !p-2" aria-label="Flip tokens"
                    onClick={() => { setFromAddr(toAddr); setToAddr(fromAddr); setAmountIn(''); }}>
              <ArrowDownUp size={16} />
            </button>
          </div>
          <label className="label">You receive (estimated)</label>
          <div className="flex gap-2">
            <input className="input num" readOnly placeholder="0.0"
                   value={quote !== null ? fmtToken(quote) : ''} />
            <TokenSelect tokens={tokens} value={toAddr} exclude={fromAddr}
                         onChange={(a) => setToAddr(a)} />
          </div>
          {quoteErr && <p className="mt-2 text-sm text-amber">{quoteErr}</p>}
          {quote !== null && from && to && amountInWei && (
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-mist">Rate</dt>
                <dd className="num">1 {from.symbol} ≈ {fmtToken((quote * 10n ** 18n) / amountInWei)} {to.symbol}</dd>
              </div>
              {priceImpact !== null && (
                <div className="flex justify-between">
                  <dt className="text-mist">Price impact</dt>
                  <dd className={`num ${priceImpact > 5 ? 'text-amber' : ''}`}>{priceImpact.toFixed(2)}%</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-mist">Swap fee</dt>
                <dd className="num">0.3% to LPs</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-mist">Slippage tolerance</dt>
                <dd className="flex items-center gap-1">
                  <input className="input num !w-20 !py-1 text-right" inputMode="decimal"
                         value={slippage} onChange={(e) => setSlippage(e.target.value)} />
                  <span className="text-mist">%</span>
                </dd>
              </div>
            </dl>
          )}
          {w.address ? (
            <button className="btn-primary mt-5 w-full !py-3" disabled={busy || !quote || !amountInWei}
                    onClick={doSwap}>
              {busy ? 'Working…' : `Swap ${from?.symbol ?? ''} → ${to?.symbol ?? ''}`}
            </button>
          ) : (
            <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet to swap
            </button>
          )}
          <p className="mt-3 text-xs leading-relaxed text-mist">
            <Info size={13} className="mr-1 inline-block align-[-2px]" />
            Testnet tokens have no monetary value. No zkLTC?{' '}
            <button className="text-violet-soft hover:underline" onClick={() => go('faucet')}>Claim from the faucet</button>
            {' '}or get 0.05 zkLTC from the{' '}
            <a className="text-violet-soft hover:underline" href={CHAIN.faucet} target="_blank" rel="noreferrer">official faucet</a>.
          </p>
        </div>
      )}

      {mode === 'liquidity' && (
        <>
          <div className="card mx-auto mt-6 max-w-lg p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Plus size={18} className="text-cyan" /> Add liquidity
            </h2>
            <p className="mt-1 text-sm text-mist">
              Pair a token with zkLTC. You receive LP tokens representing your
              share of the pool, including 0.3% swap fees.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="label">Token amount</label>
                <div className="flex gap-2">
                  <input className="input num" inputMode="decimal" placeholder="0.0"
                         value={liqTokenAmt} onChange={(e) => setLiqTokenAmt(e.target.value)} />
                  <TokenSelect tokens={tokens.filter((t) => !t.native)} value={liqToken}
                               onChange={setLiqToken} />
                </div>
                {w.address && balances[liqToken] !== undefined && (
                  <div className="mt-1 text-right text-xs text-mist num">
                    Balance: {fmtToken(balances[liqToken])}
                  </div>
                )}
              </div>
              <div>
                <label className="label">zkLTC amount</label>
                <input className="input num" inputMode="decimal" placeholder="0.0"
                       value={liqZkAmt} onChange={(e) => setLiqZkAmt(e.target.value)} />
              </div>
            </div>
            {w.address ? (
              <button className="btn-primary mt-5 w-full !py-3"
                      disabled={busy || !parseAmount(liqTokenAmt) || !parseAmount(liqZkAmt)}
                      onClick={doAddLiquidity}>
                {busy ? 'Working…' : 'Add liquidity'}
              </button>
            ) : (
              <button className="btn-primary mt-5 w-full !py-3" onClick={w.connect} disabled={w.connecting}>
                <Wallet size={15} /> Connect wallet
              </button>
            )}
            <p className="mt-3 text-xs text-mist">
              New pool? The ratio you deposit sets the starting price. Existing
              pool? The router deposits at the current ratio and refunds excess zkLTC.
            </p>
          </div>

          <h2 className="mt-10 font-display text-xl font-bold">Pools</h2>
          {pairs.length === 0 ? (
            <div className="mt-4"><Empty title="No pools yet" body="Add the first liquidity above." /></div>
          ) : (
            <div className="mt-4 space-y-3">
              {pairs.map((p) => {
                const mine = myLp[p.pair] ?? 0n;
                const share = p.totalSupply > 0n && mine > 0n
                  ? (Number(mine) / Number(p.totalSupply)) * 100 : 0;
                return (
                  <div key={p.pair} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-display font-semibold">{p.symbol0} / {p.symbol1}</div>
                        <a className="num text-xs text-violet-soft hover:underline"
                           href={explorerAddr(p.pair)} target="_blank" rel="noreferrer">
                          {p.pair.slice(0, 10)}…{p.pair.slice(-6)} <ExternalLink size={11} className="inline" />
                        </a>
                      </div>
                      <div className="text-right text-sm">
                        <div className="num">{fmtToken(p.reserve0)} {p.symbol0}</div>
                        <div className="num text-mist">{fmtToken(p.reserve1)} {p.symbol1}</div>
                      </div>
                    </div>
                    {w.address && mine > 0n && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                        <div className="text-sm">
                          Your LP: <span className="num font-semibold">{fmtToken(mine)}</span>
                          <span className="text-mist"> ({share.toFixed(2)}% of pool)</span>
                        </div>
                        <div className="flex gap-2">
                          <button className="btn-ghost !py-1.5" disabled={busy}
                                  onClick={() => doRemoveLiquidity(p, 0.5)}>Remove 50%</button>
                          <button className="btn-ghost !py-1.5" disabled={busy}
                                  onClick={() => doRemoveLiquidity(p, 1)}>Remove all</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-4 flex items-center gap-2 text-xs text-mist">
            <RefreshCw size={12} /> Reserves refresh after every transaction.
            Liquidity provision carries impermanent-loss risk; testnet only.
          </p>
        </>
      )}
    </div>
  );
}
