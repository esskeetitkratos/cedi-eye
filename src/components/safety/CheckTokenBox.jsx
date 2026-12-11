import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SafetyPanel } from './SafetyPanel';
import { SafetyHeading } from './SafetyCard';
import { isValidSolanaAddress } from '@/services/solana';
import { easeOut } from '@/lib/motion';

/** Market page: paste any Solana mint address and run the Safety Check on it. */
export function CheckTokenBox() {
  const [raw, setRaw] = useState('');
  const [target, setTarget] = useState(null); // { mint, n }; n forces a fresh read on resubmit
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const value = raw.trim();
    if (!value) return setError('Paste a token mint address first.');
    if (!isValidSolanaAddress(value)) {
      return setError('That does not look like a Solana address. Mint addresses are 32 to 44 letters and numbers.');
    }
    setError('');
    setTarget((t) => ({ mint: value, n: (t?.n ?? 0) + 1 }));
  };

  const clear = () => {
    setTarget(null);
    setRaw('');
    setError('');
  };

  return (
    <Card className="p-4 sm:p-5" aria-labelledby="check-token-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <SafetyHeading id="check-token-title">Check a Token</SafetyHeading>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Paste any Solana token’s mint address. Cedi Eye reads its safety signals straight from the blockchain.
          </p>
        </div>
        {target && (
          <Button variant="ghost" size="sm" onClick={clear} aria-label="Clear the token check">
            <X /> Clear
          </Button>
        )}
      </div>

      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row" noValidate>
        <Input
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setError('');
          }}
          placeholder="Token mint address, e.g. JUPyiwrYJFsk…"
          aria-label="Solana token mint address"
          aria-invalid={!!error}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          className="font-mono text-xs sm:text-sm"
        />
        <Button type="submit" className="shrink-0">
          <ShieldCheck /> Check
        </Button>
      </form>
      {error && (
        <p className="mt-2 text-xs text-loss" role="alert">
          {error}
        </p>
      )}

      <AnimatePresence mode="wait">
        {target && (
          <motion.div
            key={`${target.mint}-${target.n}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: easeOut }}
            className="mt-4 border-t border-white/[0.06] pt-4"
          >
            <ErrorBoundary>
              <SafetyPanel mint={target.mint} wide />
            </ErrorBoundary>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
