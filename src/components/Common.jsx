import { useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ErrorBoundary } from './ErrorBoundary';
import { formatPct, isNum } from '@/lib/format';
import { easeOut } from '@/lib/motion';
import { cn } from '@/lib/utils';

/** Route wrapper: page enter/exit transition + crash guard. */
export function Page({ children, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.3, ease: easeOut }}
      className={className}
    >
      <ErrorBoundary>{children}</ErrorBoundary>
    </motion.div>
  );
}

export function CoinGeckoCredit({ className }) {
  return (
    <p className={cn('text-xs text-muted-foreground', className)}>
      Data by{' '}
      <a
        href="https://www.coingecko.com"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-foreground/80 underline-offset-2 hover:text-gold hover:underline"
      >
        CoinGecko
      </a>
    </p>
  );
}

export function ChangeBadge({ value, className, size = 'sm' }) {
  if (!isNum(value)) return <Badge variant="muted" className={className}>—</Badge>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <Badge variant={up ? 'gain' : 'loss'} className={cn(size === 'lg' && 'px-2.5 py-1 text-sm', className)}>
      <Icon className={size === 'lg' ? 'h-4 w-4' : 'h-3 w-3'} />
      {formatPct(value)}
    </Badge>
  );
}

export function ChangeText({ value, className }) {
  if (!isNum(value)) return <span className={cn('text-muted-foreground', className)}>—</span>;
  return (
    <span className={cn('font-semibold tabular-nums', value >= 0 ? 'text-gain' : 'text-loss', className)}>
      {formatPct(value)}
    </span>
  );
}

/** Coin logo with a letter fallback if the image fails or is missing. */
export function CoinIcon({ src, symbol, className }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/15 text-xs font-bold uppercase text-gold',
          className,
        )}
      >
        {(symbol || '?').slice(0, 3)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('h-8 w-8 shrink-0 rounded-full bg-white/5', className)}
    />
  );
}
