import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { usePortfolio } from '@/context/PortfolioContext';
import { formatAmount, formatGHS } from '@/lib/format';

/** Parses a typed amount. Accepts "1,000.5". Returns null if invalid. */
export function parseAmount(raw) {
  const n = Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 && n < 1e15 ? n : null;
}

export function AddToPortfolio({ coin, price }) {
  const { holdings, addHolding } = usePortfolio();
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const [added, setAdded] = useState(null);
  const symbol = coin.symbol?.toUpperCase();
  const existing = holdings.find((h) => h.id === coin.id);
  const amount = parseAmount(raw);

  const submit = (e) => {
    e.preventDefault();
    if (!amount) {
      setError('Enter an amount greater than zero.');
      return;
    }
    addHolding({ id: coin.id, name: coin.name, symbol: coin.symbol, image: coin.image?.small || coin.image?.thumb, amount });
    setAdded(amount);
    setRaw('');
    setError('');
  };

  return (
    <Card className="p-4 sm:p-5">
      <h2 className="font-semibold">Add to Portfolio</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {existing ? `You hold ${formatAmount(existing.amount)} ${symbol}. New amounts are added on top.` : `How much ${symbol} do you own?`}
      </p>
      <form onSubmit={submit} className="mt-3 flex gap-2" noValidate>
        <div className="relative flex-1">
          <Input
            inputMode="decimal"
            placeholder="0.00"
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setError('');
              setAdded(null);
            }}
            aria-label={`Amount of ${symbol}`}
            aria-invalid={!!error}
            className="pr-14"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
            {symbol}
          </span>
        </div>
        <Button type="submit">
          <Plus /> Add
        </Button>
      </form>
      <div className="mt-2 min-h-5 text-xs">
        {error ? (
          <span className="text-loss">{error}</span>
        ) : amount && Number.isFinite(price) ? (
          <span className="text-muted-foreground">
            Worth about <span className="font-semibold text-foreground">{formatGHS(amount * price)}</span> today
          </span>
        ) : null}
      </div>
      <AnimatePresence>
        {added && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-1 flex items-center gap-2 rounded-lg bg-gain/10 px-3 py-2 text-sm text-gain"
          >
            <CheckCircle2 className="h-4 w-4" />
            Added {formatAmount(added)} {symbol}.
            <Link to="/portfolio" className="ml-auto font-semibold text-gold hover:underline">
              View portfolio
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
