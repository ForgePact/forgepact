import { useEffect, useMemo, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { Agreement, fetchAgreement, readContract } from '../lib/chain';
import { useWallet } from '../lib/wallet';
import { AgreementCard } from '../components/AgreementCard';
import { Empty, Loading } from '../components/ui';

const FILTERS = ['All', 'Active', 'Completed', 'Closed', 'Awaiting funding'] as const;

export default function MyAgreements({ go }: { go: (r: string) => void }) {
  const w = useWallet();
  const [items, setItems] = useState<{ a: Agreement; role: 'buyer' | 'seller' }[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!w.address) { setItems([]); return; }
    setLoading(true);
    (async () => {
      try {
        const [asBuyer, asSeller] = await readContract().getUserAgreements(w.address);
        const buyer = await Promise.all(asBuyer.map((id: bigint) => fetchAgreement(Number(id))));
        const seller = await Promise.all(asSeller.map((id: bigint) => fetchAgreement(Number(id))));
        setItems([
          ...buyer.map((a) => ({ a, role: 'buyer' as const })),
          ...seller.map((a) => ({ a, role: 'seller' as const })),
        ].sort((x, y) => y.a.id - x.a.id));
      } catch { setItems([]); } finally { setLoading(false); }
    })();
  }, [w.address]);

  const visible = useMemo(() => items.filter(({ a }) => {
    if (filter === 'All') return true;
    if (filter === 'Active') return a.status === 1;
    if (filter === 'Completed') return a.status === 2;
    if (filter === 'Closed') return a.status === 3 || a.status === 4;
    return a.status === 0;
  }), [items, filter]);

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">My agreements</h1>
          <p className="mt-1 text-sm text-mist">Everything where your wallet is buyer or seller, read from the contract.</p>
        </div>
        <button className="btn-primary" onClick={() => go('create')}><Plus size={15} /> New agreement</button>
      </div>

      {!w.address && (
        <div className="mt-8">
          <Empty title="Connect your wallet"
                 body="Your agreements are tied to your wallet address on-chain. Connect to load them."
                 action={<button className="btn-primary" onClick={w.connect} disabled={w.connecting}>
                   <Wallet size={15} /> Connect wallet</button>} />
        </div>
      )}
      {w.address && loading && <Loading label="Loading your agreements…" />}
      {w.address && !loading && (
        <>
          <div className="mt-8 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                      className={`chip !px-3.5 !py-1.5 transition ${filter === f ? '!border-violet/60 !text-paper bg-violet/15' : 'hover:text-paper'}`}>
                {f}
              </button>
            ))}
          </div>
          <div className="mt-5 space-y-3">
            {visible.length === 0 && (
              <Empty title="Nothing here yet"
                     body={items.length === 0
                       ? 'This wallet has no agreements yet. Create one as a buyer, or share your address with a client so they can name you as seller.'
                       : 'No agreements match this filter.'}
                     action={<button className="btn-primary" onClick={() => go('create')}>Create an agreement</button>} />
            )}
            {visible.map(({ a, role }) => (
              <AgreementCard key={a.id} a={a} go={go} role={role} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
