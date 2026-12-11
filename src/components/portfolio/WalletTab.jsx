import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Info, ShieldCheck, Wallet } from 'lucide-react';
import { SafetyModal } from '@/components/safety/SafetyModal';
import { cn } from '@/lib/utils';
import { useWallet } from '@solana/wallet-adapter-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/CountUp';
import { Flash } from '@/components/Flash';
import { EmptyState, ErrorState } from '@/components/States';
import { CoinGeckoCredit, CoinIcon } from '@/components/Common';
import { WalletButton } from '@/components/WalletButton';
import { useAsync } from '@/hooks/useAsync';
import { getSimplePrices, getTokenPrices } from '@/services/coingecko';
import { getWalletSnapshot, shortAddress } from '@/services/solana';
import { formatAmount, formatGHS } from '@/lib/format';
import { itemVariants, listVariants } from '@/lib/motion';

const SOL_LOGO = 'https://coin-images.coingecko.com/coins/images/4128/small/solana.png';

async function loadWallet(address) {
  const wallet = await getWalletSnapshot(address);
  let priceError = false;
  const [solPrice, tokenPrices] = await Promise.all([
    getSimplePrices(['solana'])
      .then((r) => r?.solana?.ghs ?? null)
      .catch(() => {
        priceError = true;
        return null;
      }),
    getTokenPrices(wallet.tokens.map((t) => t.mint)).catch(() => {
      priceError = true;
      return {};
    }),
  ]);
  return { ...wallet, solPrice, tokenPrices, priceError };
}

export function WalletTab() {
  const { publicKey, connected } = useWallet();
  const address = publicKey?.toBase58();
  const snap = useAsync(() => loadWallet(address), [address], { enabled: connected && !!address, interval: 60_000 });
  const [checkToken, setCheckToken] = useState(null);
  const closeCheck = useCallback(() => setCheckToken(null), []);

  const view = useMemo(() => {
    const d = snap.data;
    if (!d) return null;
    const solValue = Number.isFinite(d.solPrice) ? d.sol * d.solPrice : null;
    const tokens = d.tokens.map((t) => {
      const price = d.tokenPrices[t.mint];
      return { ...t, price, value: Number.isFinite(price) ? price * t.amount : null };
    });
    tokens.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.amount - a.amount);
    const total = (solValue ?? 0) + tokens.reduce((s, t) => s + (t.value ?? 0), 0);
    const unpriced = tokens.filter((t) => t.value === null).length;
    return { ...d, solValue, tokens, total, unpriced };
  }, [snap.data]);

  if (!connected) {
    return (
      <Card>
        <EmptyState
          icon={Wallet}
          title="Connect Phantom to see your wallet in cedis"
          message="Cedi Eye only reads your public balances. It can never move your funds."
          action={<WalletButton />}
        />
      </Card>
    );
  }

  if (snap.loading && !snap.data) return <WalletSkeleton />;
  if (snap.error && !snap.data) {
    return <ErrorState title="Could not read your wallet" message={snap.error.message} onRetry={snap.retry} />;
  }
  if (!view) return null;

  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={itemVariants}>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Whole wallet value</p>
          <div className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            <Flash value={view.total}>
              <CountUp value={view.total} format={(v) => formatGHS(v, { decimals: 2 })} />
            </Flash>
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{shortAddress(view.address, 6)}</p>
          {(view.unpriced > 0 || view.priceError || view.partial) && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
              <span>
                {view.unpriced > 0 &&
                  `${view.unpriced} token${view.unpriced > 1 ? 's have' : ' has'} no CoinGecko price and ${view.unpriced > 1 ? 'are' : 'is'} not counted in the total. `}
                {view.priceError && 'Some prices could not be loaded right now. '}
                {view.partial && 'Some token accounts could not be read from Solana.'}
              </span>
            </p>
          )}
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="overflow-hidden">
          <div className={cn(ROW_GRID, 'border-b border-white/[0.06] py-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground')}>
            <span>Asset</span>
            <span className="text-right">Value</span>
            <span className="sr-only">Safety Check</span>
          </div>
          <motion.ul variants={listVariants}>
            <AssetRow
              logo={SOL_LOGO}
              symbol="SOL"
              name="Solana"
              amount={view.sol}
              price={view.solPrice}
              value={view.solValue}
            />
            {view.tokens.map((t) => (
              <AssetRow
                key={t.mint}
                symbol={t.symbol}
                name={t.name}
                mint={t.mint}
                amount={t.amount}
                price={t.price}
                value={t.value}
                onCheck={() => setCheckToken({ mint: t.mint, name: t.name, symbol: t.symbol })}
              />
            ))}
          </motion.ul>
          {view.tokens.length === 0 && (
            <p className="border-t border-white/[0.04] px-4 py-4 text-sm text-muted-foreground">
              No SPL tokens with a balance in this wallet.
            </p>
          )}
        </Card>
      </motion.div>
      <CoinGeckoCredit />
      <SafetyModal token={checkToken} onClose={closeCheck} />
    </motion.div>
  );
}

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-3 px-4';

function AssetRow({ logo, symbol, name, mint, amount, price, value, onCheck }) {
  const label = symbol || shortAddress(mint);
  return (
    <motion.li
      variants={itemVariants}
      className={cn(ROW_GRID, 'border-b border-white/[0.04] py-3 last:border-b-0')}
    >
      <div className="flex min-w-0 items-center gap-3">
        {logo ? (
          <CoinIcon src={logo} symbol={symbol} />
        ) : (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/15 text-[10px] font-bold uppercase text-gold">
            {(symbol || '?').slice(0, 4)}
          </span>
        )}
        <div className="min-w-0">
          <div className="truncate font-semibold">{name || label}</div>
          <div className="truncate text-xs text-muted-foreground">
            {formatAmount(amount)} {label}
            {mint && !symbol && (
              <a
                href={`https://solscan.io/token/${mint}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1 text-gold/80 hover:underline"
              >
                view
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="text-right">
        {value === null ? (
          <span className="text-sm text-muted-foreground">No price</span>
        ) : (
          <>
            <div className="font-bold">
              <Flash value={value}>{formatGHS(value, { decimals: 2 })}</Flash>
            </div>
            <div className="text-xs text-muted-foreground">{formatGHS(price)} each</div>
          </>
        )}
      </div>
      {onCheck ? (
        <button
          type="button"
          onClick={onCheck}
          aria-label={`Safety Check for ${name || label}`}
          title="Safety Check"
          className="grid h-9 w-9 place-items-center rounded-lg text-gold/80 transition-colors hover:bg-gold/10 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
        >
          <ShieldCheck className="h-4 w-4" />
        </button>
      ) : (
        <span aria-hidden />
      )}
    </motion.li>
  );
}

function WalletSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading wallet">
      <Card className="p-5">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-2 h-9 w-52" />
      </Card>
      <Card className="divide-y divide-white/[0.04]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="ml-auto h-4 w-20" />
          </div>
        ))}
      </Card>
    </div>
  );
}
