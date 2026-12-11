import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SearchX } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/CountUp';
import { Flash } from '@/components/Flash';
import { Sparkline } from '@/components/Sparkline';
import { EmptyState, ErrorState } from '@/components/States';
import { ChangeText, CoinIcon } from '@/components/Common';
import { formatGHS } from '@/lib/format';
import { itemVariants, listVariants } from '@/lib/motion';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

const MotionLink = motion.create(Link);

// Mobile: coin | sparkline | price+change. Desktop: # | coin | price | 24h | market cap | 7d.
const GRID =
  'grid items-center gap-3 px-4 grid-cols-[minmax(0,1fr)_56px_auto] md:grid-cols-[2rem_minmax(0,1.5fr)_minmax(0,1fr)_5.5rem_minmax(0,1.2fr)_120px] md:gap-4 md:px-5';

export function MarketTable({ state, coins, tab, query, onClearQuery }) {
  const [sweep, setSweep] = useState(false);
  const swept = useRef(false);
  const wide = useMediaQuery('(min-width: 768px)');

  // The market "being read": one gold sweep the first time data lands.
  useEffect(() => {
    if (state.data && !swept.current) {
      swept.current = true;
      setSweep(true);
      const t = setTimeout(() => setSweep(false), 1900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [state.data]);

  if (state.error && !state.data) {
    return (
      <ErrorState title="Could not load coin prices" message={state.error.message} onRetry={state.retry} />
    );
  }

  return (
    <Card className={cn('overflow-hidden', sweep && 'shimmer-sweep')}>
      <div
        className={cn(
          GRID,
          'border-b border-white/[0.06] py-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground',
        )}
      >
        <span className="hidden md:block">#</span>
        <span>Coin</span>
        <span className="hidden text-right md:block">Price</span>
        <span className="hidden text-right md:block">24h</span>
        <span className="hidden text-right md:block">Market cap</span>
        <span className="text-center md:text-right">7 days</span>
        <span className="text-right md:hidden">Price</span>
      </div>

      {state.loading && !state.data ? (
        <TableSkeleton />
      ) : coins.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={query ? `No coins match â€œ${query}â€` : tab === 'gainers' ? 'No gainers right now' : tab === 'losers' ? 'No losers right now' : 'No coins to show'}
          message={query ? 'Try another name or symbol, or clear the search.' : 'Check back in a few minutes.'}
          action={
            query ? (
              <button type="button" onClick={onClearQuery} className="text-sm font-medium text-gold hover:underline">
                Clear search
              </button>
            ) : null
          }
        />
      ) : (
        <motion.div key={tab} variants={listVariants} initial="hidden" animate="show" role="list">
          {coins.map((coin, i) => (
            <Row key={coin.id} coin={coin} index={i} wide={wide} />
          ))}
        </motion.div>
      )}
    </Card>
  );
}

const Row = memo(function Row({ coin, index, wide }) {
  const change = coin.price_change_percentage_24h;
  const spark = coin.sparkline_in_7d?.price;
  const weekUp = spark?.length > 1 ? spark[spark.length - 1] >= spark[0] : change >= 0;

  return (
    <MotionLink
      to={`/coin/${coin.id}`}
      role="listitem"
      variants={itemVariants}
      className={cn(
        GRID,
        'group border-b border-white/[0.04] py-3 transition-colors last:border-b-0 hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-none',
      )}
    >
      <span className="hidden text-sm text-muted-foreground md:block">{coin.market_cap_rank ?? 'â€”'}</span>

      <span className="flex min-w-0 items-center gap-3">
        <CoinIcon src={coin.image} symbol={coin.symbol} />
        <span className="min-w-0">
          <span className="block truncate font-semibold transition-colors group-hover:text-gold">{coin.name}</span>
          <span className="block text-xs uppercase text-muted-foreground">{coin.symbol}</span>
        </span>
      </span>

      <span className="hidden text-right text-base font-bold md:block">
        <Flash value={coin.current_price}>
          <CountUp value={coin.current_price} />
        </Flash>
      </span>
      <span className="hidden text-right text-sm md:block">
        <ChangeText value={change} />
      </span>
      <span className="hidden text-right text-sm text-foreground/80 md:block">
        {formatGHS(coin.market_cap, { decimals: 0 })}
      </span>

      <span className="flex justify-center md:justify-end">
        <Sparkline
          data={spark}
          positive={weekUp}
          width={wide ? 120 : 56}
          height={wide ? 34 : 30}
          delay={Math.min(index, 20) * 0.03}
        />
      </span>

      <span className="flex flex-col items-end md:hidden">
        <span className="text-[15px] font-bold">
          <Flash value={coin.current_price}>
            <CountUp value={coin.current_price} />
          </Flash>
        </span>
        <ChangeText value={change} className="text-xs" />
      </span>
    </MotionLink>
  );
});

function TableSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading coins">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className={cn(GRID, 'border-b border-white/[0.04] py-3.5')}>
          <Skeleton className="hidden h-3 w-4 md:block" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-2.5 w-10" />
            </div>
          </div>
          <Skeleton className="ml-auto hidden h-4 w-24 md:block" />
          <Skeleton className="ml-auto hidden h-3.5 w-12 md:block" />
          <Skeleton className="ml-auto hidden h-3.5 w-28 md:block" />
          <Skeleton className="mx-auto h-6 w-14 md:ml-auto md:mr-0 md:w-[120px]" />
          <div className="flex flex-col items-end gap-1.5 md:hidden">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}
