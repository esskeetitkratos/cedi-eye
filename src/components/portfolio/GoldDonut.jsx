import { useReducedMotion } from 'framer-motion';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatGHS } from '@/lib/format';

export const GOLD_SHADES = ['#D8A24A', '#E8C27F', '#B7853A', '#F2DDB0', '#8E6A2E', '#C9A35F', '#6E5426'];

/** slices: [{ name, value }] already sorted, values in GHS. */
export function GoldDonut({ slices, total, centerLabel = 'Total' }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="100%"
            paddingAngle={slices.length > 1 ? 2 : 0}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={!reduce}
            animationDuration={1100}
            animationEasing="ease-out"
          >
            {slices.map((s, i) => (
              <Cell key={s.name} fill={GOLD_SHADES[i % GOLD_SHADES.length]} />
            ))}
          </Pie>
          <Tooltip content={<DonutTooltip total={total} />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xs text-muted-foreground">{centerLabel}</div>
          <div className="text-base font-bold sm:text-lg">{formatGHS(total, { decimals: 2 })}</div>
        </div>
      </div>
    </div>
  );
}

function DonutTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0].payload;
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs">
      <div className="font-semibold">{name}</div>
      <div className="text-muted-foreground">
        {formatGHS(value)} · {total > 0 ? ((value / total) * 100).toFixed(1) : '0'}%
      </div>
    </div>
  );
}
