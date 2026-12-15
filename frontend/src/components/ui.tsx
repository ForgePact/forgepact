import React from 'react';
import {
  AlertTriangle, CheckCircle2, ExternalLink, Loader2, Wallet, X,
} from 'lucide-react';
import {
  AGREEMENT_STATES, MILESTONE_STATES, explorerTx, fmtZk, shortAddr,
} from '../lib/chain';
import { TxState, useWallet } from '../lib/wallet';

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#121b31" stroke="rgba(148,163,199,.35)" />
        <path d="M10 22V10h9v3.4h-5.4v2.4h4.6v3.3h-4.6V22z" fill="#eef1f8" />
        <circle cx="22.5" cy="21.5" r="2.6" fill="#2dd4bf" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">
        Forge<span className="text-violet-soft">Pact</span>
      </span>
    </span>
  );
}

export function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function Avatar({ size = 36 }: { size?: number }) {
  const w = useWallet();
  if (w.profile.avatar) {
    return (
      <img src={w.profile.avatar} alt="" width={size} height={size}
           className="rounded-full border border-line object-cover"
           style={{ width: size, height: size }} />
    );
  }
  const letter = (w.profile.nickname.trim()[0] ?? 'F').toUpperCase();
  return (
    <span className="flex items-center justify-center rounded-full bg-violet/20 font-display font-bold text-violet-soft"
          style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
      {letter}
    </span>
  );
}

export function ConnectButton() {
  const w = useWallet();
  if (!w.address) {
    return (
      <button className="btn-primary" onClick={w.connect}>
        <Wallet size={16} />
        <span className="hidden sm:inline">Sign in</span>
        <span className="sm:hidden">Login</span>
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      {!w.chainOk && (
        <button className="btn-ghost !border-amber/50 !text-amber" onClick={() => w.switchChain().catch(() => {})}>
          <AlertTriangle size={15} /> Wrong network — switch
        </button>
      )}
      <button className="chip !py-1.5" title={w.address}
              onClick={() => { window.location.hash = '/profile'; }}>
        <Avatar size={22} />
        <span className="max-w-[110px] truncate">
          {w.profile.nickname.trim() || <span className="num">{shortAddr(w.address)}</span>}
        </span>
        {w.balance !== null && (
          <span className="hidden text-mist num md:inline">{fmtZk(w.balance)} zkLTC</span>
        )}
      </button>
      <button className="btn-ghost !px-2.5" onClick={w.disconnect}
              title={w.mode === 'embedded' ? 'Lock account' : 'Disconnect'}>
        <X size={15} />
      </button>
    </div>
  );
}

const MILESTONE_STYLE = [
  'border-line text-fog',
  'border-amber/40 text-amber',
  'border-cyan/40 text-cyan-soft',
  'border-rose/40 text-rose',
];
export function MilestoneBadge({ state }: { state: number }) {
  return <span className={`chip ${MILESTONE_STYLE[state]}`}>{MILESTONE_STATES[state]}</span>;
}

const AGREEMENT_STYLE = [
  'border-amber/40 text-amber',
  'border-violet/50 text-violet-soft',
  'border-cyan/40 text-cyan-soft',
  'border-line text-mist',
  'border-rose/40 text-rose',
];
export function AgreementBadge({ status }: { status: number }) {
  return <span className={`chip ${AGREEMENT_STYLE[status]}`}>{AGREEMENT_STATES[status]}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card px-5 py-4">
      <div className="text-xs font-medium uppercase tracking-wider text-mist">{label}</div>
      <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold num whitespace-nowrap">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-mist">{sub}</div>}
    </div>
  );
}

export function TxBanner({ tx, onClose }: { tx: TxState; onClose: () => void }) {
  if (tx.phase === 'idle') return null;
  return (
    <div className={`card flex items-start gap-3 px-4 py-3 text-sm ${
      tx.phase === 'error' ? '!border-rose/40' : tx.phase === 'done' ? '!border-cyan/40' : '!border-violet/40'
    }`}>
      {tx.phase === 'done'
        ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-cyan" />
        : tx.phase === 'error'
          ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose" />
          : <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-violet-soft" />}
      <div className="min-w-0 flex-1">
        <div className="font-medium">
          {tx.label}
          {tx.phase === 'signing' && ' — confirm in your wallet'}
          {tx.phase === 'pending' && ' — waiting for confirmation'}
          {tx.phase === 'done' && ' — confirmed on-chain'}
        </div>
        {tx.phase === 'error' && <div className="mt-0.5 text-mist">{tx.message}</div>}
        {(tx.phase === 'pending' || tx.phase === 'done') && (
          <a className="mt-0.5 inline-flex items-center gap-1 text-violet-soft hover:underline num text-xs"
             href={explorerTx(tx.hash)} target="_blank" rel="noreferrer">
            {tx.hash.slice(0, 18)}… <ExternalLink size={12} />
          </a>
        )}
      </div>
      {(tx.phase === 'done' || tx.phase === 'error') && (
        <button onClick={onClose} className="text-mist hover:text-paper"><X size={16} /></button>
      )}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="card px-6 py-12 text-center">
      <div className="font-display text-lg font-semibold">{title}</div>
      <p className="mx-auto mt-2 max-w-md text-sm text-mist">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Loading({ label = 'Reading the chain…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-mist">
      <Loader2 size={20} className="animate-spin text-violet-soft" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function SectionTitle({ kicker, title, body }: { kicker: string; title: string; body?: string }) {
  return (
    <div className="max-w-2xl">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">{kicker}</div>
      <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-mist leading-relaxed">{body}</p>}
    </div>
  );
}
