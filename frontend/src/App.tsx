import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight, BookOpen, Droplets, FileText, HandCoins, LayoutDashboard,
  Menu, PlusCircle, Repeat, Rocket, Scale, ScrollText, User, Wallet, X,
  Activity as ActivityIcon, FolderOpen,
} from 'lucide-react';
import { CHAIN, CONTRACT, X_PROFILE, explorerAddr, fmtZk, shortAddr } from './lib/chain';
import { useWallet, WalletProvider } from './lib/wallet';
import { ConnectButton, Logo } from './components/ui';
import Landing from './pages/Landing';
import Intro from './pages/Intro';
import Dashboard from './pages/Dashboard';
import Create from './pages/Create';
import AgreementPage from './pages/Agreement';
import MyAgreements from './pages/My';
import Activity from './pages/Activity';
import Docs from './pages/Docs';
import Faucet from './pages/Faucet';
import Profile from './pages/Profile';
import Swap from './pages/Swap';
import Launchpad from './pages/Launchpad';
import Invoice, { InvoicePay, RetainerPage } from './pages/Invoice';
import EscrowPlus from './pages/EscrowPlus';

// Escrow is the flagship: it owns the main navigation. Everything else
// lives in the side menu (hamburger / profile drawer).
const MAIN_NAV = [
  ['dashboard', 'Dashboard'],
  ['create', 'Create'],
  ['my', 'My agreements'],
  ['activity', 'Activity'],
] as const;

const DRAWER_SECTIONS: {
  title: string;
  items: { route: string; label: string; icon: typeof Menu; hint?: string }[];
}[] = [
  {
    title: 'Escrow',
    items: [
      { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { route: 'create', label: 'Create agreement', icon: PlusCircle },
      { route: 'my', label: 'My agreements', icon: FolderOpen },
      { route: 'activity', label: 'Activity', icon: ActivityIcon },
      { route: 'escrow-plus', label: 'Advanced escrow', icon: Scale, hint: 'Token · split · arbiter' },
      { route: 'invoice', label: 'Invoices', icon: FileText, hint: 'Payment links' },
      { route: 'retainer', label: 'Retainers', icon: Repeat, hint: 'Recurring pay' },
    ],
  },
  {
    title: 'Trade',
    items: [
      { route: 'swap', label: 'Swap', icon: ArrowLeftRight, hint: 'ForgeDEX AMM' },
      { route: 'liquidity', label: 'Add LP / Liquidity', icon: Droplets },
      { route: 'launchpad', label: 'Launchpad', icon: Rocket, hint: 'Launch a token' },
    ],
  },
  {
    title: 'Earn & learn',
    items: [
      { route: 'faucet', label: 'Faucet + check-in', icon: HandCoins },
      { route: 'profile', label: 'Profile & reputation', icon: User },
      { route: 'docs', label: 'Documentation', icon: BookOpen },
    ],
  },
];

export function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function parseRoute(): string {
  return window.location.hash.replace(/^#\/?/, '') || 'home';
}

function Drawer({ open, route, go, close }: {
  open: boolean; route: string; go: (r: string) => void; close: () => void;
}) {
  const w = useWallet();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <>
      <div
        className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={close}
        aria-hidden={!open}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-[320px] max-w-[88vw] flex-col
          border-l border-line bg-navy shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'}`}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <Logo size={30} />
          <button className="btn-ghost !px-2.5" onClick={close} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <div className="border-b border-line px-5 py-4">
          {w.address ? (
            <button className="flex w-full items-center gap-3 text-left"
                    onClick={() => { go('profile'); close(); }}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet/20 text-violet-soft">
                <User size={18} />
              </span>
              <span className="min-w-0">
                <span className="block truncate num text-sm font-semibold">{shortAddr(w.address)}</span>
                <span className="block text-xs text-mist num">
                  {w.balance !== null ? `${fmtZk(w.balance)} zkLTC` : '…'} · {w.chainOk ? 'LiteForge' : 'wrong network'}
                </span>
              </span>
            </button>
          ) : (
            <button className="btn-primary w-full" onClick={w.connect} disabled={w.connecting}>
              <Wallet size={15} /> Connect wallet
            </button>
          )}
          {w.error && <p className="mt-2 text-xs text-rose">{w.error}</p>}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {DRAWER_SECTIONS.map((section) => (
            <div key={section.title} className="mb-5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-mist">
                {section.title}
              </div>
              <div className="mt-1.5 space-y-0.5">
                {section.items.map((item) => (
                  <button
                    key={item.route}
                    onClick={() => { go(item.route); close(); }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      route === item.route
                        ? 'bg-panel2 font-semibold text-paper'
                        : 'text-fog hover:bg-panel2/70 hover:text-paper'}`}
                  >
                    <item.icon size={17} className={route === item.route ? 'text-cyan' : 'text-mist'} />
                    <span className="flex-1">{item.label}</span>
                    {item.hint && <span className="text-[11px] text-mist">{item.hint}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line px-5 py-4 text-xs text-mist">
          <div className="flex items-center gap-1.5">
            <ScrollText size={13} className="text-cyan" />
            Escrow first. Swap, launchpad and the rest are companions.
          </div>
          <div className="mt-1.5">{CHAIN.name} · chain {CHAIN.id} · testnet, not audited</div>
          <a className="mt-3 inline-flex items-center gap-2 text-fog transition hover:text-paper"
             href={X_PROFILE} target="_blank" rel="noreferrer" aria-label="ForgePact on X">
            <XIcon size={15} /> @ForgePact on X
          </a>
        </div>
      </aside>
    </>
  );
}

export default function App() {
  const [route, setRoute] = useState(parseRoute);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((r: string) => {
    window.location.hash = r === 'home' ? '/' : `/${r}`;
  }, []);

  const agreementMatch = route.match(/^agreement\/(\d+)$/);
  const invoiceMatch = route.match(/^invoice\/(\d+)$/);
  const known = ['home', 'dashboard', 'create', 'my', 'activity', 'faucet', 'docs',
    'profile', 'swap', 'liquidity', 'launchpad', 'invoice', 'retainer', 'escrow-plus', 'overview'];

  return (
    <WalletProvider>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3.5">
            <button onClick={() => go('home')} aria-label="ForgePact home">
              <Logo />
            </button>
            <nav className="hidden items-center gap-1 lg:flex">
              {MAIN_NAV.map(([r, label]) => (
                <button key={r} onClick={() => go(r)}
                        className={`rounded-lg px-3 py-2 text-sm font-medium transition hover:text-paper ${
                          route === r ? 'bg-panel2 text-paper' : 'text-mist'
                        }`}>
                  {label}
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <ConnectButton />
              <button className="btn-ghost !px-3" onClick={() => setDrawerOpen(true)}
                      aria-label="Open menu">
                <Menu size={18} />
                <span className="hidden sm:inline">Menu</span>
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-4 pb-3 lg:hidden">
            {MAIN_NAV.map(([r, label]) => (
              <button key={r} onClick={() => go(r)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                        route === r ? 'bg-panel2 text-paper' : 'text-mist'
                      }`}>
                {label}
              </button>
            ))}
          </nav>
        </header>

        <Drawer open={drawerOpen} route={route} go={go} close={() => setDrawerOpen(false)} />

        <main className="flex-1">
          {route === 'home' && <Intro go={go} />}
          {route === 'overview' && <Landing go={go} />}
          {route === 'dashboard' && <Dashboard go={go} />}
          {route === 'create' && <Create go={go} />}
          {route === 'my' && <MyAgreements go={go} />}
          {route === 'activity' && <Activity go={go} />}
          {route === 'faucet' && <Faucet />}
          {route === 'docs' && <Docs />}
          {route === 'profile' && <Profile go={go} />}
          {route === 'swap' && <Swap mode="swap" go={go} />}
          {route === 'liquidity' && <Swap mode="liquidity" go={go} />}
          {route === 'launchpad' && <Launchpad go={go} />}
          {route === 'invoice' && <Invoice go={go} />}
          {route === 'retainer' && <RetainerPage />}
          {route === 'escrow-plus' && <EscrowPlus />}
          {agreementMatch && <AgreementPage id={Number(agreementMatch[1])} go={go} />}
          {invoiceMatch && <InvoicePay id={Number(invoiceMatch[1])} go={go} />}
          {!known.includes(route) && !agreementMatch && !invoiceMatch && (
            <Intro go={go} />
          )}
        </main>

        <footer className="border-t border-line bg-navy/60">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Logo size={30} />
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-mist">
                Milestone escrow for freelance work, settled in zkLTC on LitVM.
                The contract holds the money; the rules release it.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-14 gap-y-2 text-sm">
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('dashboard')}>Dashboard</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('create')}>Create agreement</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('swap')}>Swap</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('launchpad')}>Launchpad</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('invoice')}>Invoices</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('docs')}>Documentation</button>
              <a className="text-mist transition hover:text-paper" href={explorerAddr(CONTRACT)} target="_blank" rel="noreferrer">Escrow contract</a>
              <a className="text-mist transition hover:text-paper" href={CHAIN.faucet} target="_blank" rel="noreferrer">zkLTC faucet</a>
              <a className="inline-flex items-center gap-2 text-mist transition hover:text-paper" href={X_PROFILE} target="_blank" rel="noreferrer" aria-label="ForgePact on X">
                <XIcon size={14} /> @ForgePact
              </a>
            </div>
          </div>
          <div className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-4 text-xs text-mist">
              <span>ForgePact · {CHAIN.name} · chain {CHAIN.id}</span>
              <span>Testnet software. Not audited. zkLTC here has no monetary value.</span>
            </div>
          </div>
        </footer>
      </div>
    </WalletProvider>
  );
}
