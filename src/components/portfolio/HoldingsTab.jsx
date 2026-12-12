import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Trash2, Wallet2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/CountUp';
import { Flash } from '@/components/Flash';
import { EmptyState, ErrorState } from '@/components/States';
import { ChangeText, CoinGeckoCredit, CoinIcon } from '@/components/Common';
import { CoinPicker } from './CoinPicker';
import { GOLD_SHADES, GoldDonut } from './GoldDonut';
import { parseAmount } from '@/components/coin/AddToPortfolio';
import { usePortfolio } from '@/context/PortfolioContext';
import { useAsync } from '@/hooks/useAsync';
import { getSimplePrices } from '@/services/coingecko';
import { formatAmount, formatGHS } from '@/lib/format';
import { itemVariants, listVariants, spring } from '@/lib/motion';

export function HoldingsTab() {
  const { holdings, addHolding, removeHolding } = usePortfolio();
  const ids = useMemo(() => holdings.map((h) => h.id).sort().join(','), [holdings]);
  const prices = useAsync(() => getSimplePrices(ids.split(',')), [ids], { enabled: !!ids, interval: 60_000 });

  const rows = useMemo(() => {
    const p = prices.data ?? {};
    const list = holdings.map((h) => {
      const price = p[h.id]?.ghs;
      return {
        ...h,
        price,
        change: p[h.id]?.ghs_24h_change,
        value: Number.isFinite(price) ? price * h.amount : null,
      };
    });
    return list.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  }, [holdings, prices.data]);

  const total = rows.reduce((s, r) => s + (r.value ?? 0), 0);
  const slices = useMemo(() => {
    const priced = rows.filter((r) => r.value > 0);
    const top = priced.slice(0, 6).map((r) => ({ name: r.symbol || r.name, value: r.value }));
    const rest = priced.slice(6).reduce((s, r) => s + r.value, 0);
    return rest > 0 ? [...top, { name: 'Other', value: rest }] : top;
  }, [rows]);

  return (
    <div className="space-y-4">
      <AddHoldingForm onAdd={addHolding} />

      {holdings.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet2}
            title="No coins in your portfolio yet"
            message="Find a coin above and type how much you own. Everything stays on this device."
          />
        </Card>
      ) : prices.error && !prices.data ? (
        <ErrorState title="Could not load prices for your coins" message={prices.error.message} onRetry={prices.retry} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Total value</p>
            <div className="mt-1 text-3xl font-extrabold tracking-tight">
              {prices.loading && !prices.data ? (
                <Skeleton className="h-9 w-44" />
              ) : (
                <Flash value={total}>
                  <CountUp value={total} format={(v) => formatGHS(v, { decimals: 2 })} />
                </Flash>
              )}
            </div>
            <div className="mt-5">
              {prices.loading && !prices.data ? (
                <Skeleton className="mx-auto aspect-square w-full max-w-[260px] rounded-full" />
              ) : slices.length ? (
                <GoldDonut slices={slices} total={total} />
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No prices available yet.</p>
              )}
            </div>
            {slices.length > 0 && (
              <ul className="mt-5 space-y-1.5">
                {slices.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: GOLD_SHADES[i % GOLD_SHADES.length] }} />
                    <span className="flex-1 uppercase">{s.name}</span>
                    <span className="tabular-nums text-muted-foreground">{((s.value / total) * 100).toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] gap-3 border-b border-white/[0.06] px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <span>Coin</span>
              <span className="text-right">Value</span>
              <span />
            </div>
            <motion.ul variants={listVariants} initial="hidden" animate="show">
              <AnimatePresence>
                {rows.map((r) => (
                  <motion.li
                    key={r.id}
                    layout
                    variants={itemVariants}
                    exit={{ opacity: 0, x: -16, transition: { duration: 0.2 } }}
                    transition={spring}
                    className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-3 border-b border-white/[0.04] px-4 py-3 last:border-b-0"
                  >
                    <Link to={`/coin/${r.id}`} className="group flex min-w-0 items-center gap-3">
                      <CoinIcon src={r.image} symbol={r.symbol} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold group-hover:text-gold">{r.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatAmount(r.amount)} {r.symbol} at {formatGHS(r.price)} each
                        </span>
                      </span>
                    </Link>
                    <span className="text-right">
                      <span className="block font-bold">
                        {prices.loading && !prices.data ? (
                          <Skeleton className="h-4 w-20" />
                        ) : (
                          <Flash value={r.value}>{r.value === null ? 'No price' : formatGHS(r.value, { decimals: 2 })}</Flash>
                        )}
                      </span>
                      <span className="block text-xs">
                        <ChangeText value={r.change} />
                        {total > 0 && r.value > 0 && (
                          <span className="text-muted-foreground"> · {((r.value / total) * 100).toFixed(1)}%</span>
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeHolding(r.id)}
                      aria-label={`Remove ${r.name}`}
                      className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-loss/10 hover:text-loss"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </Card>
        </div>
      )}
      {holdings.length > 0 && <CoinGeckoCredit />}
    </div>
  );
}

function AddHoldingForm({ onAdd }) {
  const [coin, setCoin] = useState(null);
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const amount = parseAmount(raw);
    if (!coin) return setError('Pick a coin first.');
    if (!amount) return setError('Enter an amount greater than zero.');
    onAdd({ ...coin, amount });
    setCoin(null);
    setRaw('');
    setError('');
  };

  return (
    <Card className="p-4 sm:p-5">
      <h2 className="font-semibold">Add a coin</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Saved only in this browser. Nothing is sent anywhere.</p>
      <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_auto]" noValidate>
        <CoinPicker
          value={coin}
          onChange={(c) => {
            setCoin(c);
            setError('');
          }}
        />
        <Input
          inputMode="decimal"
          placeholder="Amount"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setError('');
          }}
          aria-label="Amount"
        />
        <Button type="submit">
          <Plus /> Add
        </Button>
      </form>
      {error && <p className="mt-2 text-xs text-loss">{error}</p>}
    </Card>
  );
}
