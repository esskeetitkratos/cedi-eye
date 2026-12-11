import { EyeLogo } from './EyeLogo';
import { CoinGeckoCredit } from './Common';

export function Footer() {
  return (
    <footer className="relative mt-10 border-t border-white/[0.05] pb-24 md:pb-0">
      <div className="container flex flex-col items-center gap-3 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-2">
          <EyeLogo className="h-5 w-5" />
          <p className="text-sm text-foreground/80">
            <span className="font-semibold text-gold">Cedi Eye</span> - crypto in your own money
          </p>
        </div>
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <CoinGeckoCredit />
          <p className="text-xs text-muted-foreground">
            Cedi rate by{' '}
            <a
              href="https://www.exchangerate-api.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground/80 underline-offset-2 hover:text-gold hover:underline"
            >
              ExchangeRate-API
            </a>
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1 text-xs font-medium text-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            Built for the Long Tail Hackathon
          </span>
        </div>
      </div>
    </footer>
  );
}
