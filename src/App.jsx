import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { WalletContextProvider } from '@/context/WalletContext';
import { PortfolioProvider } from '@/context/PortfolioContext';
import { SearchProvider } from '@/context/SearchContext';
import { Background } from '@/components/Background';
import { Header, MobileNav } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import MarketPage from '@/pages/MarketPage';
import CoinPage from '@/pages/CoinPage';
import PortfolioPage from '@/pages/PortfolioPage';
import BriefPage from '@/pages/BriefPage';
import NotFoundPage from '@/pages/NotFoundPage';

export default function App() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <WalletContextProvider>
          <PortfolioProvider>
            <SearchProvider>
              <Background />
              <div className="relative z-10 flex min-h-dvh flex-col">
                <Header />
                <main className="container flex-1 pb-8 pt-6 sm:pt-8">
                  <AnimatePresence mode="wait">
                    <Routes location={location} key={location.pathname}>
                      <Route path="/" element={<MarketPage />} />
                      <Route path="/coin/:id" element={<CoinPage />} />
                      <Route path="/portfolio" element={<PortfolioPage />} />
                      <Route path="/brief" element={<BriefPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </AnimatePresence>
                </main>
                <Footer />
                <MobileNav />
              </div>
            </SearchProvider>
          </PortfolioProvider>
        </WalletContextProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
