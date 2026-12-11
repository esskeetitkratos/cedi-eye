import { Fragment, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  HelpCircle,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/States';
import { CoinGeckoCredit, CoinIcon } from '@/components/Common';
import { useAsync } from '@/hooks/useAsync';
import { getTokenSafety, KNOWN_TOKENS, shortAddress } from '@/services/solana';
import { getTokenMarketByMint } from '@/services/coingecko';
import { assessSafety, CONCENTRATION_DANGER, CONCENTRATION_WARN, DISCLAIMER } from '@/lib/safety';
import { formatGHS, formatGHSCompact } from '@/lib/format';
import { easeOut, itemVariants, listVariants, spring } from '@/lib/motion';
import { cn } from '@/lib/utils';

const STATUS = {
  pass: { icon: CheckCircle2, text: 'text-gain', bg: 'bg-gain/10', bar: 'bg-gain', label: 'Pass' },
  warn: { icon: AlertTriangle, text: 'text-warn', bg: 'bg-warn/10', bar: 'bg-warn', label: 'Warning' },
  fail: { icon: XCircle, text: 'text-loss', bg: 'bg-loss/10', bar: 'bg-loss', label: 'Danger sign' },
  unknown: { icon: HelpCircle, text: 'text-muted-foreground', bg: 'bg-white/[0.06]', bar: 'bg-white/20', label: 'Could not check' },
};

const VERDICT_STYLE = {
  few: { icon: ShieldCheck, text: 'text-gain', box: 'border-gain/25 bg-gain/[0.06]' },
  caution: { icon: ShieldAlert, text: 'text-warn', box: 'border-warn/25 bg-warn/[0.06]' },
  danger: { icon: ShieldX, text: 'text-loss', box: 'border-loss/25 bg-loss/[0.06]' },
};

const timeFmt = new Intl.DateTimeFormat('en-GH', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/**
 * Safety Check for one Solana mint. Reads the chain (services/solana.js), applies the
 * rules (lib/safety.js) and shows market data beside it (services/coingecko.js).
 *
 * `market`: pass { price, volume, marketCap } in GHS when the caller already has it,
 * or leave undefined to look it up by mint.
 * `wide`: put market data in a side column on md+ screens.
 */
export function SafetyPanel({ mint, market: marketProp, name, symbol, image, note, wide = false }) {
  const safety = useAsync(() => getTokenSafety(mint), [mint]);
  const lookupMarket = marketProp === undefined;
  const marketQ = useAsync(() => getTokenMarketByMint(mint), [mint], { enabled: lookupMarket });
  const market = lookupMarket ? marketQ.data : marketProp;

  const known = KNOWN_TOKENS[mint];
  const identity = {
    name: name || market?.name || known?.name,
    symbol: (symbol || market?.symbol || known?.symbol || '').toUpperCase(),
    image: image || market?.image,
  };
  const assessment = useMemo(() => (safety.data ? assessSafety(safety.data) : null), [safety.data]);

  return (
    <div className="space-y-4">
      <TokenIdentity mint={mint} {...identity} />
      {note && <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>}

      {safety.loading && !safety.data ? (
        <SafetySkeleton wide={wide} />
      ) : safety.error && !safety.data ? (
        <SafetyError error={safety.error} onRetry={safety.retry} />
      ) : assessment ? (
        <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
          <VerdictBanner assessment={assessment} />
          <div className={cn('grid gap-4', wide && 'md:grid-cols-[minmax(0,1fr)_220px]')}>
            <motion.ul variants={listVariants} className="space-y-2" aria-label="What was checked">
              {assessment.checks.map((check) => (
                <CheckRow key={check.id} check={check} />
              ))}
            </motion.ul>
            <MarketFacts
              market={market}
              loading={lookupMarket && marketQ.loading}
              error={lookupMarket ? marketQ.error : null}
              wide={wide}
            />
          </div>
          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
          >
            <span>
              Checked {timeFmt.format(safety.data.checkedAt)} · read from {safety.data.rpc}
            </span>
            <Button variant="ghost" size="sm" onClick={safety.retry}>
              <RotateCw /> Check again
            </Button>
          </motion.div>
        </motion.div>
      ) : null}

      <p className="rounded-lg border border-gold/15 bg-gold/[0.05] px-3 py-2 text-xs font-medium text-gold-100/90">
        {DISCLAIMER}
      </p>
    </div>
  );
}

function TokenIdentity({ mint, name, symbol, image }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <CoinIcon src={image} symbol={symbol || '?'} />
      <div className="min-w-0">
        <div className="truncate font-semibold">
          {name || 'Unknown token'}
          {symbol && <span className="ml-1.5 text-xs font-medium text-muted-foreground">{symbol}</span>}
        </div>
        <a
          href={`https://solscan.io/token/${mint}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-gold"
          title={mint}
        >
          {shortAddress(mint, 6)} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

function VerdictBanner({ assessment }) {
  const v = VERDICT_STYLE[assessment.level];
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, scale: 0.96, y: 8 },
        show: { opacity: 1, scale: 1, y: 0, transition: spring },
      }}
      className={cn('flex items-start gap-3 rounded-xl border p-3.5 sm:p-4', v.box)}
      role="status"
    >
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-black/20', v.text)}>
        <v.icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Verdict</p>
        <p className={cn('text-lg font-bold leading-tight', v.text)}>{assessment.label}</p>
        <p className="mt-0.5 text-sm text-foreground/85">{assessment.summary}</p>
        <p
          className={cn(
            'mt-2 text-xs',
            assessment.partial
              ? 'inline-flex items-start gap-1.5 rounded-md bg-black/20 px-2 py-1 font-medium text-foreground/90'
              : 'text-muted-foreground',
          )}
        >
          {assessment.partial && <HelpCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />}
          {assessment.basis}
        </p>
      </div>
    </motion.div>
  );
}

function CheckRow({ check }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const s = STATUS[check.status];
  return (
    <motion.li
      variants={itemVariants}
      className="overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02]"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={detailId}
        className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-none sm:p-4"
      >
        <span className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full', s.bg, s.text)}>
          <s.icon className="h-4 w-4" aria-hidden />
          <span className="sr-only">{s.label}:</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-sm font-semibold">{check.question}</span>
            <span className={cn('text-sm font-bold tabular-nums', s.text)}>{check.answer}</span>
          </span>
          {check.share != null && <ConcentrationBar share={check.share} status={check.status} />}
          <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
            {check.sentence}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn('mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={detailId}
            key="detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: easeOut }}
            className="overflow-hidden"
          >
            <RawDetail check={check} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function ConcentrationBar({ share, status }) {
  const reduce = useReducedMotion();
  const width = `${Math.max(0, Math.min(100, share))}%`;
  return (
    <span className="relative mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]" aria-hidden>
      <motion.span
        className={cn('absolute inset-y-0 left-0 block rounded-full', STATUS[status].bar)}
        initial={reduce ? false : { width: 0 }}
        animate={{ width }}
        transition={{ duration: 0.9, ease: easeOut, delay: 0.25 }}
      />
      <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: `${CONCENTRATION_WARN}%` }} />
      <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: `${CONCENTRATION_DANGER}%` }} />
    </span>
  );
}

function RawDetail({ check }) {
  return (
    <div className="border-t border-white/[0.05] px-3 pb-3.5 pt-3 sm:px-4">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        Raw detail · {check.title}
      </p>
      <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-[auto_minmax(0,1fr)]">
        {check.detail.map((d) => (
          <Fragment key={d.label}>
            <dt className="text-muted-foreground">{d.label}</dt>
            <dd className={cn('min-w-0 break-all text-foreground/90', d.mono && 'font-mono text-[11px]')}>
              {d.href ? (
                <a href={d.href} target="_blank" rel="noopener noreferrer" className="hover:text-gold hover:underline">
                  {d.value}
                </a>
              ) : (
                d.value
              )}
            </dd>
          </Fragment>
        ))}
      </dl>

      {check.accounts?.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-muted-foreground">Top {check.accounts.length} token accounts</p>
          <ol className="space-y-1 text-xs">
            {check.accounts.map((a) => (
              <li key={a.address} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2">
                <span className="text-muted-foreground">{a.rank}</span>
                <a
                  href={a.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-mono text-[11px] text-foreground/85 hover:text-gold"
                  title={a.address}
                >
                  {shortAddress(a.address, 6)}
                </a>
                <span className="tabular-nums text-foreground/85">
                  {a.share == null ? '—' : `${a.share.toFixed(2)}%`}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {check.note && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{check.note}</p>}
    </div>
  );
}

function MarketFacts({ market, loading, error, wide }) {
  const items = market
    ? [
        { label: 'Price', value: formatGHS(market.price) },
        { label: '24h volume', value: formatGHSCompact(market.volume), title: formatGHS(market.volume, { decimals: 0 }) },
        { label: 'Market cap', value: formatGHSCompact(market.marketCap), title: formatGHS(market.marketCap, { decimals: 0 }) },
      ]
    : [];

  return (
    <motion.div
      variants={itemVariants}
      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 sm:p-4"
      aria-label="Market data"
    >
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Market data</p>
      {loading ? (
        <div className={cn('mt-2 grid gap-3', wide ? 'grid-cols-3 md:grid-cols-1' : 'grid-cols-3')}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      ) : market ? (
        <>
          <dl className={cn('mt-2 grid gap-3', wide ? 'grid-cols-3 md:grid-cols-1' : 'grid-cols-3')}>
            {items.map((it) => (
              <div key={it.label} className="min-w-0">
                <dt className="text-[11px] text-muted-foreground">{it.label}</dt>
                <dd className="truncate text-sm font-bold tabular-nums" title={it.title}>
                  {it.value}
                </dd>
              </div>
            ))}
          </dl>
          <CoinGeckoCredit className="mt-3" />
        </>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {error
            ? 'Market data from CoinGecko is not available right now. The safety signals above come straight from the blockchain.'
            : 'CoinGecko does not track this token, so there is no price. Very new or obscure tokens often have none.'}
        </p>
      )}
    </motion.div>
  );
}

function SafetyError({ error, onRetry }) {
  const isInput = error?.kind === 'input';
  return (
    <ErrorState
      title={isInput ? 'We could not check that address' : 'Could not read this token from Solana'}
      message={
        isInput
          ? error.message
          : `${error?.message || 'The Solana network did not answer.'} No verdict is shown because the check did not finish.`
      }
      onRetry={isInput ? undefined : onRetry}
    />
  );
}

function SafetySkeleton({ wide }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Reading the token from the Solana blockchain">
      <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-4">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-40" />
        </div>
      </div>
      <div className={cn('grid gap-4', wide && 'md:grid-cols-[minmax(0,1fr)_220px]')}>
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-start gap-3 rounded-xl border border-white/[0.06] p-4">
              <Skeleton className="h-7 w-7 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/5" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <p className="text-center text-xs text-muted-foreground">Reading the Solana blockchain…</p>
    </div>
  );
}
