import { useEffect, useState } from 'react';
import { ChainEvent, fetchEvents } from '../lib/chain';
import { Empty, Loading } from '../components/ui';
import { EventRow } from './Dashboard';

export default function Activity({ go }: { go: (r: string) => void }) {
  const [events, setEvents] = useState<ChainEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchEvents(200)
      .then(setEvents)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="font-display text-3xl font-bold tracking-tight">Activity</h1>
      <p className="mt-1 text-sm text-mist">
        Every state change the contract has ever emitted, newest first. Each row
        links to its transaction on the LitVM explorer.
      </p>
      {loading && <Loading label="Reading event log…" />}
      {!loading && error && (
        <div className="mt-8">
          <Empty title="Could not read the event log"
                 body="The LitVM RPC did not respond. Reload the page to try again." />
        </div>
      )}
      {!loading && !error && events.length === 0 && (
        <div className="mt-8">
          <Empty title="No activity yet"
                 body="Create and fund the first agreement and its events will appear here." />
        </div>
      )}
      {!loading && events.length > 0 && (
        <div className="card mt-8 divide-y divide-line">
          {events.map((e, i) => <EventRow key={e.txHash + i} e={e} go={go} />)}
        </div>
      )}
    </div>
  );
}
