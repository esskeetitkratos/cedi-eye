import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'cedi-eye:holdings';
const PortfolioContext = createContext(null);

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (h) => h && typeof h.id === 'string' && Number.isFinite(h.amount) && h.amount > 0,
    );
  } catch {
    return [];
  }
}

export function PortfolioProvider({ children }) {
  const [holdings, setHoldings] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
    } catch {
      /* private mode or full storage: keep in memory */
    }
  }, [holdings]);

  // Keep tabs in sync.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setHoldings(load());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** Adds to an existing holding of the same coin. */
  const addHolding = useCallback(({ id, name, symbol, image, amount }) => {
    if (!id || !Number.isFinite(amount) || amount <= 0) return;
    setHoldings((prev) => {
      const existing = prev.find((h) => h.id === id);
      if (existing) {
        return prev.map((h) =>
          h.id === id ? { ...h, amount: h.amount + amount, image: image || h.image } : h,
        );
      }
      return [...prev, { id, name: name || id, symbol: (symbol || '').toUpperCase(), image, amount }];
    });
  }, []);

  const removeHolding = useCallback((id) => {
    setHoldings((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const value = useMemo(() => ({ holdings, addHolding, removeHolding }), [holdings, addHolding, removeHolding]);
  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
