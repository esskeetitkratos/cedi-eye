import { Link, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, Newspaper, PieChart } from 'lucide-react';
import { EyeLogo } from './EyeLogo';
import { CoinSearch } from './CoinSearch';
import { WalletButton } from './WalletButton';
import { cn } from '@/lib/utils';

export const NAV = [
  { to: '/', label: 'Market', icon: BarChart3, end: true },
  { to: '/brief', label: 'Brief', icon: Newspaper },
  { to: '/portfolio', label: 'Portfolio', icon: PieChart },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40">
      <div className="kente" />
      <div className="border-b border-white/[0.05] bg-[#0D1117]/75 backdrop-blur-xl">
        <div className="container flex h-16 items-center gap-3 md:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Cedi Eye home">
            <EyeLogo className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight text-gold">Cedi Eye</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-underline"
                        className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-gold"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mx-auto hidden w-full max-w-md sm:block">
            <CoinSearch />
          </div>

          <div className="ml-auto shrink-0 sm:ml-0">
            <WalletButton />
          </div>
        </div>
        <div className="container pb-3 sm:hidden">
          <CoinSearch />
        </div>
      </div>
    </header>
  );
}

/** Bottom tab bar on phones. */
export function MobileNav() {
  return (
    <nav
      aria-label="Main"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-[#0D1117]/85 pt-2 backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition-colors',
                isActive ? 'text-gold' : 'text-muted-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    className="absolute -top-2 h-0.5 w-10 rounded-full bg-gold"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon className="h-5 w-5" />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
