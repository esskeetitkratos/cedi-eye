import { useState } from 'react';
import { Coins, Wallet } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Page } from '@/components/Common';
import { HoldingsTab } from '@/components/portfolio/HoldingsTab';
import { WalletTab } from '@/components/portfolio/WalletTab';

export default function PortfolioPage() {
  const [tab, setTab] = useState('holdings');
  return (
    <Page>
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold/80">Your money, in cedis</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Portfolio</h1>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList>
          <TabsTrigger value="holdings" active={tab === 'holdings'} layoutId="portfolio-tab">
            <Coins /> My Holdings
          </TabsTrigger>
          <TabsTrigger value="wallet" active={tab === 'wallet'} layoutId="portfolio-tab">
            <Wallet /> My Wallet
          </TabsTrigger>
        </TabsList>
        <TabsContent value="holdings" className="mt-4">
          <HoldingsTab />
        </TabsContent>
        <TabsContent value="wallet" className="mt-4">
          <WalletTab />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
