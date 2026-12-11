import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SafetyPanel } from './SafetyPanel';
import { solanaMintOf } from '@/services/coingecko';
import { isValidSolanaAddress } from '@/services/solana';

export function SafetyHeading({ id, children = 'Safety Check' }) {
  return (
    <h2 id={id} className="flex items-center gap-2 font-semibold">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-gold/10 text-gold">
        <ShieldCheck className="h-4 w-4" />
      </span>
      {children}
    </h2>
  );
}

/** Coin page card. Runs the check when CoinGecko lists a Solana mint for the coin. */
export function SafetyCard({ coin }) {
  const mint = solanaMintOf(coin);
  const valid = mint && isValidSolanaAddress(mint);
  const md = coin?.market_data;
  const bridged = valid && coin?.asset_platform_id !== 'solana';

  return (
    <Card className="p-4 sm:p-5">
      <SafetyHeading />
      {!valid ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3">
          <p className="text-sm text-foreground/90">Safety check available for Solana tokens.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {coin?.id === 'solana'
              ? 'SOL is the Solana network’s own coin, not a token, so there is no token mint to check.'
              : `${coin?.name ?? 'This coin'} has no token on Solana that CoinGecko knows of.`}
          </p>
        </motion.div>
      ) : (
        <div className="mt-4">
          <ErrorBoundary>
            <SafetyPanel
              mint={mint}
              name={coin.name}
              symbol={coin.symbol}
              image={coin.image?.small}
              market={{
                price: md?.current_price?.ghs,
                volume: md?.total_volume?.ghs,
                marketCap: md?.market_cap?.ghs,
              }}
              note={
                bridged
                  ? `${coin.name} started on another blockchain. This checks its token on Solana; the market data is for ${coin.name} overall.`
                  : undefined
              }
              wide
            />
          </ErrorBoundary>
        </div>
      )}
    </Card>
  );
}
