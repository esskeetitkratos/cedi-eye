import { motion } from 'framer-motion';
import { Activity, Coins, Crown, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/CountUp';
import { Flash } from '@/components/Flash';
import { ErrorState } from '@/components/States';
import { ChangeBadge } from '@/components/Common';
import { formatGHS, formatGHSCompact } from '@/lib/format';
import { marketMood } from '@/lib/insights';
import { itemVariants, listVariants } from '@/lib/motion';
import { cn } from '@/lib/utils';

const pctFormat = (v) => (Number.isFinite(v) ? `${v.toFixed(1)}%` : '—');

export function HeroStats({ global, coins }) {
  if (global.loading && !global.data) return <HeroSkeleton />;
  if (global.error && !global.data) {
    return (
      <ErrorState
        title="Could not load global market stats"
        message={global.error.message}
        onRetry={global.retry}
      />
    );
  }

  const g = global.data ?? {};
  const mood = marketMood(g, coins);
  const MoodIcon = mood.tone === 'up' ? TrendingUp : mood.tone === 'down' ? TrendingDown : Minus;
  const stats = [
    {
      label: 'Total market cap',
      icon: Coins,
      value: g.total_market_cap?.ghs,
      format: formatGHSCompact,
      title: formatGHS(g.total_market_cap?.ghs, { decimals: 0 }),
      change: g.market_cap_change_percentage_24h_usd,
    },
    {
      label: '24h trading volume',
      icon: Activity,
      value: g.total_volume?.ghs,
      format: formatGHSCompact,
      title: formatGHS(g.total_volume?.ghs, { decimals: 0 }),
    },
    {
      label: 'Bitcoin dominance',
      icon: Crown,
      value: g.market_cap_percentage?.btc,
      format: pctFormat,
      hint: 'Share of all crypto value held in Bitcoin',
    },
  ];

  return (
    <motion.section variants={listVariants} initial="hidden" animate="show" aria-label="Global market">
      <motion.div variants={itemVariants} className="mb-4">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold/80">Market today, in cedis</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">The whole crypto market at a glance</h1>
      </motion.div>

      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <motion.div key={s.label} variants={itemVariants}>
            <Card className="lift h-full p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <s.icon className="h-3.5 w-3.5 text-gold" /> {s.label}
                </span>
                {s.change !== undefined && <ChangeBadge value={s.change} />}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight sm:text-[1.7rem]" title={s.title || s.hint}>
                <Flash value={s.value}>
                  <CountUp value={s.value} format={s.format} />
                </Flash>
              </div>
              {s.hint && <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>}
            </Card>
          </motion.div>
        ))}
      </div>

      <motion.div variants={itemVariants}>
        <Card className="mt-3 flex items-start gap-3 p-4 sm:items-center sm:p-5">
          <span
            className={cn(
              'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
              mood.tone === 'up' && 'bg-gain/10 text-gain',
              mood.tone === 'down' && 'bg-loss/10 text-loss',
              mood.tone === 'flat' && 'bg-gold/10 text-gold',
            )}
          >
            <MoodIcon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Market mood · <span className="text-gold">{mood.label}</span>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-foreground/90 sm:text-base">{mood.sentence}</p>
          </div>
        </Card>
      </motion.div>
    </motion.section>
  );
}

function HeroSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading market stats">
      <Skeleton className="mb-2 h-3 w-40" />
      <Skeleton className="mb-4 h-8 w-72 max-w-full" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-7 w-36" />
          </Card>
        ))}
      </div>
      <Card className="mt-3 p-5">
        <Skeleton className="h-4 w-full max-w-lg" />
      </Card>
    </section>
  );
}
