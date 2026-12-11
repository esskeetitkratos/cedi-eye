import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search, X } from 'lucide-react';
import { useSearch } from '@/context/SearchContext';
import { useDebounced } from '@/hooks/useDebounced';
import { searchCoins } from '@/services/coingecko';
import { CoinIcon } from './Common';
import { cn } from '@/lib/utils';

/**
 * Header search. Typing filters the market table live (shared query) and
 * suggests any coin from CoinGecko search.
 */
export function CoinSearch({ className }) {
  const { query, setQuery } = useSearch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listId = useId();
  const debounced = useDebounced(query.trim(), 350);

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
        if (!alive) return;
        setResults(r.slice(0, 6));
        setActive(0);
        setStatus('done');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [debounced]);

  const go = (coin) => {
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
    navigate(`/coin/${coin.id}`);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (results[active]) go(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const showList = open && query.trim().length >= 2;

  return (
    <div className={cn('relative w-full', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder={pathname === '/' ? 'Search or filter coins…' : 'Search any coin…'}
        aria-label="Search coins"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-gold/50 focus:bg-white/[0.06] focus:outline-none focus:ring-2 focus:ring-gold/20 [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setQuery('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      <AnimatePresence>
        {showList && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="glass absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl p-1.5"
          >
            {status === 'loading' && (
              <li className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching…
              </li>
            )}
            {status === 'error' && (
              <li className="px-3 py-2.5 text-sm text-muted-foreground">Search is unavailable right now.</li>
            )}
            {status === 'done' && results.length === 0 && (
              <li className="px-3 py-2.5 text-sm text-muted-foreground">No coins found.</li>
            )}
            {status === 'done' &&
              results.map((c, i) => (
                <li
                  key={c.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(c)}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
                    i === active && 'bg-white/[0.06]',
                  )}
                >
                  <CoinIcon src={c.thumb} symbol={c.symbol} className="h-6 w-6" />
                  <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                  <span className="text-xs uppercase text-muted-foreground">{c.symbol}</span>
                  {c.market_cap_rank && (
                    <span className="text-xs text-muted-foreground">#{c.market_cap_rank}</span>
                  )}
                </li>
              ))}
            {status === 'done' && results.length > 0 && (
              <li className="px-3 pb-1 pt-2 text-[11px] text-muted-foreground">Data by CoinGecko</li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
