import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowUp, BarChart2, Landmark, MessageSquareText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CountUp } from '@/components/CountUp';
import { Flash } from '@/components/Flash';
import { ErrorState } from '@/components/States';
import { ChangeBadge, CoinGeckoCredit, CoinIcon, Page } from '@/components/Common';
import { CoinChart } from '@/components/coin/CoinChart';
import { AddToPortfolio } from '@/components/coin/AddToPortfolio';
import { SafetyCard } from '@/components/safety/SafetyCard';
import { useAsync } from '@/hooks/useAsync';
import { getCoin, getCoinChart } from '@/services/coingecko';
import { formatGHS, formatGHSCompact } from '@/lib/format';
import { coinStory } from '@/lib/insights';
import { itemVariants, listVariants } from '@/lib/motion';

export default function CoinPage() {
  const { id } = useParams();
  const coin = useAsync(() => getCoin(id), [id], { interval: 60_000 });
  const chart = useAsync(() => getCoinChart(id, 30), [id]);

  return (
    <Page>
      <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-gold">
        <ArrowLeft className="h-4 w-4" /> Market
      </Link>
      {coin.loading && !coin.data ? (
        <CoinSkeleton />
      ) : coin.error && !coin.data ? (
        <ErrorState
          title={coin.error.status === 404 ? 'We could not find that coin' : 'Could not load this coin'}
          message={coin.error.status === 404 ? `CoinGecko has no coin with the id “${id}”.` : coin.error.message}
          onRetry={coin.error.status === 404 ? undefined : coin.retry}
        />
      ) : (
        <CoinDetail coin={coin.data} chart={chart} />
      )}
    </Page>
  );
}

function CoinDetail({ coin, chart }) {
  const md = coin.market_data ?? {};
  const price = md.current_price?.ghs;
  const story = coinStory(coin);
  const stats = [
    { label: '24h high', value: md.high_24h?.ghs, icon: ArrowUp, fmt: formatGHS },
    { label: '24h low', value: md.low_24h?.ghs, icon: ArrowDown, fmt: formatGHS },
    { label: '24h volume', value: md.total_volume?.ghs, icon: BarChart2, fmt: formatGHSCompact, title: formatGHS(md.total_volume?.ghs, { decimals: 0 }) },
    { label: 'Market cap', value: md.market_cap?.ghs, icon: Landmark, fmt: formatGHSCompact, title: formatGHS(md.market_cap?.ghs, { decimals: 0 }) },
  ];

  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={itemVariants} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <CoinIcon src={coin.image?.large} symbol={coin.symbol} className="h-10 w-10" />
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{coin.name}</h1>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="uppercase">{coin.symbol}</span>
                {coin.market_cap_rank && <Badge variant="muted">Rank #{coin.market_cap_rank}</Badge>}
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              <Flash value={price}>
                <CountUp value={price} duration={1.4} />
              </Flash>
            </span>
            <ChangeBadge value={md.price_change_percentage_24h} size="lg" />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Price for one {coin.symbol?.toUpperCase()} in Ghana cedis</p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="lift p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <s.icon className="h-3.5 w-3.5 text-gold" /> {s.label}
            </div>
            <div className="mt-1.5 truncate text-lg font-bold sm:text-xl" title={s.title}>
              <CountUp value={s.value} format={s.fmt} />
            </div>
          </Card>
        ))}
      </motion.div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <motion.div variants={itemVariants} className="min-w-0 space-y-4">
          <CoinChart state={chart} />
          <SafetyCard coin={coin} />
        </motion.div>
        <div className="space-y-4">
          <motion.div variants={itemVariants}>
            <Card className="p-4 sm:p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <MessageSquareText className="h-4 w-4 text-gold" /> In plain words
              </h2>
              {story.length ? (
                <motion.ul variants={listVariants} className="mt-3 space-y-2.5">
                  {story.map((line) => (
                    <motion.li key={line} variants={itemVariants} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      {line}
                    </motion.li>
                  ))}
                </motion.ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">There is not enough data to tell this coin's story yet.</p>
              )}
              <CoinGeckoCredit className="mt-4" />
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <AddToPortfolio coin={coin} price={price} />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

function CoinSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading coin">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="h-12 w-64 max-w-full" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-2 h-6 w-28" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5">
          <Skeleton className="h-[280px] w-full rounded-xl" />
        </Card>
        <Card className="space-y-3 p-5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}
