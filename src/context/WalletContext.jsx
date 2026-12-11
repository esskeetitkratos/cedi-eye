import { useCallback } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { RPC_URL } from '@/services/solana';

// No explicit adapters. Phantom registers itself through the Solana Wallet Standard and
// WalletProvider picks it up automatically, so there is exactly one Phantom entry.
// (Passing PhantomWalletAdapter as well made a second, legacy Phantom entry that raced
// the standard one during auto-connect.)
const NO_EXPLICIT_ADAPTERS = [];

export function WalletContextProvider({ children }) {
  // Connection errors are shown by WalletButton; this only keeps them out of the
  // provider's default handler, which would open new tabs on some errors.
  const onError = useCallback((err) => {
    if (import.meta.env.DEV) console.warn('[wallet]', err?.name, err?.message || err);
  }, []);

  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={NO_EXPLICIT_ADAPTERS} autoConnect onError={onError}>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
