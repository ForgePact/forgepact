import { useCallback, useEffect, useState } from 'react';
import { CHAIN, CONTRACT, explorerAddr } from './lib/chain';
import { WalletProvider } from './lib/wallet';
import { ConnectButton, Logo } from './components/ui';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Create from './pages/Create';
import AgreementPage from './pages/Agreement';
import MyAgreements from './pages/My';
import Activity from './pages/Activity';
import Docs from './pages/Docs';
import Faucet from './pages/Faucet';
import Profile from './pages/Profile';

const NAV = [
  ['dashboard', 'Dashboard'],
  ['create', 'Create'],
  ['my', 'My agreements'],
  ['activity', 'Activity'],
  ['faucet', 'Faucet'],
  ['docs', 'Docs'],
  ['profile', 'Profile'],
] as const;

function parseRoute(): string {
  return window.location.hash.replace(/^#\/?/, '') || 'home';
}

export default function App() {
  const [route, setRoute] = useState(parseRoute);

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

  return (
    <WalletProvider>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
            <button onClick={() => go('home')} aria-label="ForgePact home">
              <Logo />
            </button>
            <nav className="hidden items-center gap-1 lg:flex">
              {NAV.map(([r, label]) => (
                <button key={r} onClick={() => go(r)}
                        className={`rounded-lg px-3 py-2 text-sm font-medium transition hover:text-paper ${
                          route === r ? 'bg-panel2 text-paper' : 'text-mist'
                        }`}>
                  {label}
                </button>
              ))}
            </nav>
            <ConnectButton />
          </div>
          <nav className="flex gap-1 overflow-x-auto px-4 pb-3 lg:hidden">
            {NAV.map(([r, label]) => (
              <button key={r} onClick={() => go(r)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                        route === r ? 'bg-panel2 text-paper' : 'text-mist'
                      }`}>
                {label}
              </button>
            ))}
          </nav>
        </header>

        <main className="flex-1">
          {route === 'home' && <Landing go={go} />}
          {route === 'dashboard' && <Dashboard go={go} />}
          {route === 'create' && <Create go={go} />}
          {route === 'my' && <MyAgreements go={go} />}
          {route === 'activity' && <Activity go={go} />}
          {route === 'faucet' && <Faucet />}
          {route === 'docs' && <Docs />}
          {route === 'profile' && <Profile go={go} />}
          {agreementMatch && <AgreementPage id={Number(agreementMatch[1])} go={go} />}
          {!['home', 'dashboard', 'create', 'my', 'activity', 'faucet', 'docs', 'profile'].includes(route) && !agreementMatch && (
            <Landing go={go} />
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
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('activity')}>Activity</button>
              <button className="text-left text-mist transition hover:text-paper" onClick={() => go('docs')}>Documentation</button>
              <a className="text-mist transition hover:text-paper" href={explorerAddr(CONTRACT)} target="_blank" rel="noreferrer">Contract on explorer</a>
              <a className="text-mist transition hover:text-paper" href={CHAIN.faucet} target="_blank" rel="noreferrer">zkLTC faucet</a>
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
