import { useMemo, useState } from 'react';
import { LayoutList, TrendingDown, TrendingUp } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CoinGeckoCredit, Page } from '@/components/Common';
import { HeroStats } from '@/components/market/HeroStats';
import { MarketTable } from '@/components/market/MarketTable';
import { CheckTokenBox } from '@/components/safety/CheckTokenBox';
import { useSearch } from '@/context/SearchContext';
import { useAsync } from '@/hooks/useAsync';
import { getGlobal, getMarkets } from '@/services/coingecko';

const TABS = [
  { value: 'all', label: 'All', icon: LayoutList },
  { value: 'gainers', label: 'Gainers', icon: TrendingUp },
  { value: 'losers', label: 'Losers', icon: TrendingDown },
];

export default function MarketPage() {
  const global = useAsync(getGlobal, [], { interval: 120_000 });
  const markets = useAsync(() => getMarkets(), [], { interval: 60_000 });
  const { query, setQuery } = useSearch();
  const [tab, setTab] = useState('all');

  const coins = useMemo(() => {
    let list = markets.data ?? [];
    if (tab === 'gainers') {
      list = list
        .filter((c) => c.price_change_percentage_24h > 0)
        .sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
    } else if (tab === 'losers') {
      list = list
        .filter((c) => c.price_change_percentage_24h < 0)
        .sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);
    }
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((c) => c.name?.toLowerCase().includes(q) || c.symbol?.toLowerCase().includes(q));
    return list;
  }, [markets.data, tab, query]);

  return (
    <Page>
      <HeroStats global={global} coins={markets.data} />

      <section className="mt-6" aria-label="Check a Token">
        <CheckTokenBox />
      </section>

      <section className="mt-8" aria-labelledby="top-coins">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="top-coins" className="text-lg font-bold tracking-tight sm:text-xl">
              Top 50 coins in cedis
            </h2>
            <p className="text-xs text-muted-foreground">Ranked by market cap · tap a coin for its full story</p>
          </div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              {TABS.map(({ value, label, icon: Icon }) => (
                <TabsTrigger key={value} value={value} active={tab === value} layoutId="market-tab">
                  <Icon /> {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <MarketTable state={markets} coins={coins} tab={tab} query={query.trim()} onClearQuery={() => setQuery('')} />
        <CoinGeckoCredit className="mt-3 text-center sm:text-left" />
      </section>
    </Page>
  );
}
