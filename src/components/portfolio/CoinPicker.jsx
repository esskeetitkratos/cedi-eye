import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useDebounced } from '@/hooks/useDebounced';
import { searchCoins } from '@/services/coingecko';
import { CoinIcon } from '@/components/Common';
import { cn } from '@/lib/utils';

/** Search box that resolves to one CoinGecko coin. */
export function CoinPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const debounced = useDebounced(q.trim(), 350);

  useEffect(() => {
    if (debounced.length < 2) {
      setResults([]);
      setStatus('idle');
      return undefined;
    }
    let alive = true;
    setStatus('loading');
    searchCoins(debounced)
      .then((r) => {
        if (alive) {
          setResults(r.slice(0, 6));
          setStatus('done');
        }
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [debounced]);

  if (value) {
    return (
      <div className="flex h-10 items-center gap-2 rounded-xl border border-gold/30 bg-gold/[0.06] px-3">
        <CoinIcon src={value.image} symbol={value.symbol} className="h-6 w-6" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{value.name}</span>
        <span className="text-xs uppercase text-muted-foreground">{value.symbol}</span>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Choose a different coin"
          className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder="Find a coin, e.g. Bitcoin"
        aria-label="Find a coin"
        className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus:border-gold/50 focus:outline-none focus:ring-2 focus:ring-gold/20"
      />
      {open && q.trim().length >= 2 && (
        <ul className="glass absolute left-0 right-0 top-12 z-30 rounded-xl p-1.5" role="listbox">
          {status === 'loading' && (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching…
            </li>
          )}
          {status === 'error' && <li className="px-3 py-2 text-sm text-muted-foreground">Search is unavailable right now.</li>}
          {status === 'done' && !results.length && <li className="px-3 py-2 text-sm text-muted-foreground">No coins found.</li>}
          {status === 'done' &&
            results.map((c) => (
              <li
                key={c.id}
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange({ id: c.id, name: c.name, symbol: c.symbol, image: c.large || c.thumb });
                  setQ('');
                  setOpen(false);
                }}
                className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/[0.06]')}
              >
                <CoinIcon src={c.thumb} symbol={c.symbol} className="h-6 w-6" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="text-xs uppercase text-muted-foreground">{c.symbol}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
