import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BookOpen, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/CountUp';
import { ErrorState } from '@/components/States';
import { ChangeBadge, CoinGeckoCredit, CoinIcon, Page } from '@/components/Common';
import { useAsync } from '@/hooks/useAsync';
import { getGlobal, getMarkets } from '@/services/coingecko';
import { marketMood, newcomerParagraph, topMovers } from '@/lib/insights';
import { itemVariants, listVariants } from '@/lib/motion';
import { cn } from '@/lib/utils';

const today = new Intl.DateTimeFormat('en-GH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

async function loadBrief() {
  // Global stats are nice to have; the brief still works from the coin list alone.
  const [coins, global] = await Promise.all([getMarkets(), getGlobal().catch(() => null)]);
  return { coins, global };
}

export default function BriefPage() {
  const brief = useAsync(loadBrief, [], { interval: 120_000 });

  return (
    <Page>
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold/80">{today.format(new Date())}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Today's Brief</h1>
      <p className="mt-1 text-sm text-muted-foreground">The crypto market in two minutes, in cedis and plain words.</p>

      <div className="mt-6">
        {brief.loading && !brief.data ? (
          <BriefSkeleton />
        ) : brief.error && !brief.data ? (
          <ErrorState title="Could not build today's brief" message={brief.error.message} onRetry={brief.retry} />
        ) : (
          <BriefBody {...brief.data} />
        )}
      </div>
    </Page>
  );
}

function BriefBody({ coins, global }) {
  if (!coins?.length) {
    return <ErrorState title="No market data yet" message="CoinGecko returned no coins. Try again in a minute." />;
  }
  const mood = marketMood(global, coins);
  const { gainers, losers } = topMovers(coins, 5);
  const MoodIcon = mood.tone === 'up' ? TrendingUp : mood.tone === 'down' ? TrendingDown : Minus;

  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={itemVariants}>
        <Card className="lift p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <MoodIcon className={cn('h-4 w-4', mood.tone === 'up' ? 'text-gain' : mood.tone === 'down' ? 'text-loss' : 'text-gold')} />
            Market mood · <span className="text-gold">{mood.label}</span>
          </div>
          <p className="mt-2 text-lg font-semibold leading-snug sm:text-xl">{mood.sentence}</p>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="lift p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <BookOpen className="h-4 w-4 text-gold" /> New to crypto? Start here
          </h2>
          <p className="mt-2 leading-relaxed text-foreground/90">{newcomerParagraph(global, coins)}</p>
        </Card>
      </motion.div>

      <div className="grid gap-4 md:grid-cols-2">
        <MoversCard title="Top gainers" icon={TrendingUp} tone="gain" coins={gainers} empty="No coin in the top 50 went up today." />
        <MoversCard title="Top losers" icon={TrendingDown} tone="loss" coins={losers} empty="No coin in the top 50 went down today." />
      </div>
      <CoinGeckoCredit />
    </motion.div>
  );
}

function MoversCard({ title, icon: Icon, tone, coins, empty }) {
  return (
    <motion.div variants={itemVariants}>
      <Card className="lift h-full overflow-hidden">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-5 py-3.5">
          <Icon className={cn('h-4 w-4', tone === 'gain' ? 'text-gain' : 'text-loss')} />
          <h2 className="font-semibold">{title}</h2>
          <span className="ml-auto text-xs text-muted-foreground">24 hours, top 50</span>
        </div>
        {coins.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p>
        ) : (
          <motion.ul variants={listVariants}>
            {coins.map((c) => (
              <motion.li key={c.id} variants={itemVariants}>
                <Link
                  to={`/coin/${c.id}`}
                  className="group flex items-center gap-3 border-b border-white/[0.04] px-5 py-3 transition-colors last:border-b-0 hover:bg-white/[0.03]"
                >
                  <CoinIcon src={c.image} symbol={c.symbol} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold group-hover:text-gold">{c.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      <CountUp value={c.current_price} />
                    </span>
                  </span>
                  <ChangeBadge value={c.price_change_percentage_24h} />
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </Card>
    </motion.div>
  );
}

function BriefSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading brief">
      <Card className="p-5">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-6 w-full max-w-xl" />
      </Card>
      <Card className="space-y-2 p-5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-3/4" />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i} className="space-y-3 p-5">
            {[0, 1, 2, 3, 4].map((j) => (
              <div key={j} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="ml-auto h-4 w-14" />
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
