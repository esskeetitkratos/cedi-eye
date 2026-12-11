import { useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/States';
import { ChangeBadge, CoinGeckoCredit } from '@/components/Common';
import { formatGHS } from '@/lib/format';

const dateFmt = new Intl.DateTimeFormat('en-GH', { day: 'numeric', month: 'short' });
const fullFmt = new Intl.DateTimeFormat('en-GH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function CoinChart({ state }) {
  const reduce = useReducedMotion();
  const points = state.data ?? [];
  const change = useMemo(() => {
    if (points.length < 2) return null;
    return ((points[points.length - 1].price - points[0].price) / points[0].price) * 100;
  }, [points]);

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Last 30 days</h2>
          <p className="text-xs text-muted-foreground">Price in Ghana cedis</p>
        </div>
        {change !== null && <ChangeBadge value={change} />}
      </div>

      <div className="h-[240px] sm:h-[320px]">
        {state.loading && !state.data ? (
          <Skeleton className="h-full w-full rounded-xl" />
        ) : state.error && !state.data ? (
          <ErrorState className="h-full justify-center" title="Could not load the chart" message={state.error.message} onRetry={state.retry} />
        ) : points.length < 2 ? (
          <div className="grid h-full place-items-center text-sm text-muted-foreground">No price history available.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="coinArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D8A24A" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#D8A24A" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="t"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(t) => dateFmt.format(t)}
                tick={{ fill: '#8B949E', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={40}
              />
              <YAxis hide domain={['dataMin', 'dataMax']} />
              <Tooltip
                cursor={{ stroke: 'rgba(216,162,74,0.4)', strokeDasharray: '3 3' }}
                content={<ChartTooltip />}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke="#D8A24A"
                strokeWidth={2}
                fill="url(#coinArea)"
                isAnimationActive={!reduce}
                animationDuration={1600}
                animationEasing="ease-out"
                activeDot={{ r: 4, fill: '#D8A24A', stroke: '#0D1117', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
      <CoinGeckoCredit className="mt-2" />
    </Card>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { t, price } = payload[0].payload;
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs">
      <div className="text-muted-foreground">{fullFmt.format(t)}</div>
      <div className="mt-0.5 text-sm font-bold">{formatGHS(price)}</div>
    </div>
  );
}
