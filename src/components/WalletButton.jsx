import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, Copy, ExternalLink, Loader2, LogOut, RotateCw, Wallet, X } from 'lucide-react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletReadyState } from '@solana/wallet-adapter-base';
import { Button } from '@/components/ui/button';
import { useAsync } from '@/hooks/useAsync';
import { getSolBalance, shortAddress } from '@/services/solana';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';

// Name Phantom registers under in the Solana Wallet Standard.
const PHANTOM = 'Phantom';
const CONNECT_TIMEOUT_MS = 15_000;

const isMobile = () => /android|iphone|ipad|ipod/i.test(navigator.userAgent);
const isReady = (w) => w?.readyState === WalletReadyState.Installed || w?.readyState === WalletReadyState.Loadable;

function describeWalletError(err) {
  const msg = String(err?.error?.message || err?.message || '');
  if (err?.error?.code === 4001 || /reject|denied|declin|cancel|closed/i.test(msg)) {
    return 'You closed or rejected the Phantom request, so nothing was connected.';
  }
  if (err?.name === 'WalletNotReadyError') {
    return 'Phantom is not ready. Make sure the extension is installed and unlocked.';
  }
  return `Phantom could not connect${msg ? `: ${msg}` : '.'}`;
}

export function WalletButton() {
  const { wallet, wallets, select, connect, disconnect, connected, connecting, publicKey } = useWallet();
  const address = publicKey?.toBase58();
  const balance = useAsync(() => getSolBalance(address), [address], { enabled: !!address, interval: 30_000 });
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [burst, setBurst] = useState(0);
  const [attempting, setAttempting] = useState(false);
  const [error, setError] = useState(null);
  const attemptRef = useRef(false); // true while a user-initiated connect is in flight
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  const wasConnected = useRef(connected);
  const rootRef = useRef(null);

  const phantoms = useMemo(() => wallets.filter((w) => w.adapter.name === PHANTOM), [wallets]);
  const phantom = phantoms[0];

  // Dev aid: shows what the provider detected. Expect exactly one "Phantom (Installed)".
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    console.info('[wallet] detected wallets:', wallets.map((w) => `${w.adapter.name} (${w.readyState})`));
    if (phantoms.length > 1) console.warn(`[wallet] ${phantoms.length} Phantom entries found; expected 1.`);
  }, [wallets, phantoms.length]);

  const finishAttempt = () => {
    attemptRef.current = false;
    setAttempting(false);
  };

  // Gentle pulse the moment the wallet connects.
  useEffect(() => {
    if (connected) {
      finishAttempt();
      setError(null);
      if (!wasConnected.current && !reduce) {
        controls.start({ scale: [1, 1.07, 0.98, 1], transition: { duration: 0.6, ease: 'easeOut' } });
        setBurst((n) => n + 1);
      }
    } else {
      setMenuOpen(false);
    }
    wasConnected.current = connected;
  }, [connected, reduce, controls]);

  // Connection errors from Phantom (rejected, closed, failed) for attempts the user started.
  useEffect(() => {
    const adapter = phantom?.adapter;
    if (!adapter) return undefined;
    const onError = (err) => {
      if (!attemptRef.current) return; // ignore failed silent reconnects on page load
      finishAttempt();
      setError(describeWalletError(err));
    };
    adapter.on('error', onError);
    return () => adapter.off('error', onError);
  }, [phantom]);

  // Watchdog: any connect that hasn't finished in 15 s, clicked or automatic on page load.
  // `select` changes identity when the selected wallet changes; a ref keeps the timer from restarting.
  const selectRef = useRef(select);
  selectRef.current = select;
  const busy = !connected && (connecting || attempting);
  useEffect(() => {
    if (!busy) return undefined;
    const t = setTimeout(() => {
      finishAttempt();
      setError('Phantom did not respond within 15 seconds. Open the Phantom extension, make sure it is unlocked, then try again.');
      selectRef.current(null); // clears the provider's stuck "connecting" state so a retry starts clean
    }, CONNECT_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [busy]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const startConnect = async () => {
    setError(null);
    if (!isReady(phantom)) {
      // No Phantom here: on phones open this page inside Phantom's browser, otherwise go to the download page.
      const url = isMobile()
        ? `https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`
        : 'https://phantom.app/download';
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (phantom.adapter.connecting) {
      // An earlier request is still open inside Phantom; a new one would be silently ignored.
      setError('Phantom is still waiting on an earlier request. Open the Phantom extension, approve or reject it, then try again.');
      return;
    }
    attemptRef.current = true;
    setAttempting(true);
    if (wallet?.adapter.name !== PHANTOM) {
      // Selecting makes WalletProvider call adapter.connect(), which opens Phantom's approval popup.
      select(PHANTOM);
      return;
    }
    try {
      await connect();
    } catch (err) {
      if (attemptRef.current) {
        finishAttempt();
        setError(describeWalletError(err));
      }
    }
  };

  const handleClick = () => {
    if (connected) setMenuOpen((o) => !o);
    else startConnect();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  const sol = balance.data;

  return (
    <div ref={rootRef} className="relative">
      <motion.button
        type="button"
        animate={controls}
        whileTap={{ scale: 0.97 }}
        onClick={handleClick}
        disabled={busy}
        aria-haspopup={connected ? 'menu' : undefined}
        aria-expanded={connected ? menuOpen : undefined}
        className={cn(
          'wallet-glow inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-70 sm:px-4',
          connected
            ? 'border border-gold/40 bg-gold/10 text-gold-100 hover:bg-gold/15'
            : 'bg-gold text-ink hover:bg-gold-300',
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
        {connected ? (
          <span className="flex items-center gap-2 tabular-nums">
            <span>{shortAddress(address)}</span>
            <span className="hidden h-4 w-px bg-gold/30 min-[380px]:block" />
            <span className="hidden text-gold min-[380px]:inline">
              {sol === undefined ? '… SOL' : `${formatAmount(sol, 3)} SOL`}
            </span>
          </span>
        ) : (
          <span>
            {busy ? (
              'Connecting…'
            ) : (
              <>
                <span className="hidden min-[380px]:inline">Connect </span>Wallet
              </>
            )}
          </span>
        )}
        <AnimatePresence>
          {burst > 0 && (
            <motion.span
              key={burst}
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-xl border-2 border-gold"
              initial={{ opacity: 0.7, scale: 1 }}
              animate={{ opacity: 0, scale: 1.35 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {error && !connected && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="glass absolute right-0 top-12 z-50 w-72 origin-top-right rounded-xl border-loss/30 p-3 text-left"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-loss" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Could not connect Phantom</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={startConnect}>
              <RotateCw /> Try again
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menuOpen && connected && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="glass absolute right-0 top-12 z-50 w-60 origin-top-right rounded-xl p-1.5"
          >
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Phantom wallet
              <div className="mt-0.5 font-mono text-[11px] text-foreground/80">{shortAddress(address, 8)}</div>
            </div>
            <MenuItem onClick={copy} icon={copied ? Check : Copy}>
              {copied ? 'Copied' : 'Copy address'}
            </MenuItem>
            <MenuItem
              as="a"
              href={`https://solscan.io/account/${address}`}
              target="_blank"
              rel="noopener noreferrer"
              icon={ExternalLink}
            >
              View on Solscan
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuOpen(false);
                disconnect().catch(() => {});
              }}
              icon={LogOut}
              className="text-loss hover:text-loss"
            >
              Disconnect
            </MenuItem>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuItem({ as: Tag = 'button', icon: Icon, children, className, ...props }) {
  return (
    <Tag
      role="menuitem"
      type={Tag === 'button' ? 'button' : undefined}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-foreground/90 transition-colors hover:bg-white/[0.06] hover:text-foreground',
        className,
      )}
      {...props}
    >
      <Icon className="h-4 w-4" />
      {children}
    </Tag>
  );
}
