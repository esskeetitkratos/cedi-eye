# Cedi Eye

**Crypto in your own money.**

Cedi Eye shows crypto prices in Ghana cedis (GHS), explains each coin in plain words, and helps you check whether a Solana token looks risky before you buy it.

**Live app:** https://cedi-eye.netlify.app

## Demo Video

Watch the demo: https://youtu.be/dLyuf6n_JNg

## Screenshots

### Market

![The Market page with the title "The whole crypto market at a glance", three large cedi stats, a market mood banner, the Check a Token box and the start of the Top 50 table](docs/screenshots/market.png)

The Market page opens with three large numbers in cedis: total market cap (GHC 21.35T, down 0.70%), 24-hour trading volume (GHC 558.37B) and Bitcoin dominance (54.5%). Below them are a plain-words market mood ("A little nervous"), the Check a Token box, and the Top 50 coins table.

### Coin page

![Bitcoin's coin page with price, 24-hour stats, a gold 30-day chart with a price tooltip, and an In plain words summary](docs/screenshots/bitcoin.png)

Bitcoin's coin page shows the price in cedis, 24-hour high, low, volume and market cap, a 30-day chart you can hover for exact prices, and an "In plain words" summary.

### Safety Check on USDC

![The Safety Check for USDC showing a Danger signs verdict](docs/screenshots/usdc-safety-check.png)

The Safety Check gives USDC "Danger signs": its creator can print more coins and freeze them. The holder check shows "Could not check on this endpoint" because USDC has too many holder accounts.

### Portfolio

![The My Holdings tab with a total of GHC 593,179.77, a gold donut chart, and Bitcoin, Solana, USDC and Jupiter rows](docs/screenshots/portfolio.png)

The My Holdings tab shows the total value of your coins in cedis (GHC 593,179.77 here) and a gold donut chart of how it is split. Each row shows the amount you hold and the price of one coin, such as "10 SOL at GHC 697.36 each". The bold figure on the right is the value of the whole holding, with its 24-hour change and share of the total.

### Wallet

![The My Wallet tab for a connected Phantom wallet with 0 SOL and a whole-wallet value of GHC 0.00](docs/screenshots/wallet.png)

The My Wallet tab reads a connected Phantom wallet and shows its total value in cedis. This wallet holds 0 SOL and no other tokens.

### Check a Token

![The Check a Token box showing a Be careful verdict for a token CoinGecko does not track](docs/screenshots/check-a-token.png)

The Check a Token box runs the three checks on any Solana token address. This token gets "Be careful": nobody can print more coins or freeze them, but the 10 biggest accounts hold 71.9% of all coins.

## Features

- **Live crypto market in Ghana cedis.** The top coins by market size, with prices, 24-hour change and a 7-day mini chart.
- **Coin pages.** Each coin has a 30-day price chart and a short summary in plain words.
- **Portfolio tracking.** Add the coins you hold and see what they are worth in cedis.
- **Phantom wallet reading.** Connect a Phantom wallet to see its SOL and token balances. The app only reads balances.
- **Safety Check.** Paste a Solana token address and get three simple checks and a verdict.

## How CoinGecko API is used

All CoinGecko calls are in `src/services/coingecko.js`. The app calls `https://api.coingecko.com/api/v3` from the browser and caches answers in memory and `sessionStorage` to stay inside rate limits.

CoinGecko does not quote prices in cedis. The app asks for USD and converts to GHS with a daily exchange rate from ExchangeRate-API (with a jsDelivr currency-API fallback).

| Endpoint | What it is for |
| --- | --- |
| `/global` | Total market cap and trading volume shown at the top of the market page. |
| `/coins/markets` | The market table: top 50 coins by market cap, with prices, 24-hour change and 7-day sparkline. |
| `/coins/{id}` | Coin page details: description, price, high and low, all-time high and low, and the coin's Solana address if it has one. |
| `/coins/{id}/market_chart` | The 30-day price chart on each coin page. |
| `/coins/solana/contract/{mint}` | Name, price, volume and market cap for a Solana token, found by its mint address. |
| `/simple/price` | Current prices and 24-hour change for the coins in your portfolio. |
| `/simple/token_price/solana` | Cedi prices for the tokens found in a connected wallet. |
| `/search` | The coin search box. |

**API key.** The app uses a CoinGecko Analyst API key. Per CoinGecko's hackathon requirements, the key is held server-side in a Netlify function (`netlify/functions/coingecko.js`) and never enters the front-end bundle.

- In production builds, every CoinGecko call goes to `/.netlify/functions/coingecko`. The function reads the key from the `COINGECKO_API_KEY` environment variable, forwards the request to `https://pro-api.coingecko.com/api/v3` with the `x-cg-pro-api-key` header, and returns CoinGecko's JSON and status.
- The function only forwards the eight endpoints in the table above. Any other path gets a 403, and only GET requests are accepted.
- In local development (`npm run dev`), the app calls the public `https://api.coingecko.com/api/v3` directly with no key.
- There is no `VITE_` variable for the key, because Vite copies those into the bundle. Set `COINGECKO_API_KEY` in the Netlify dashboard under Site configuration, Environment variables.

Data by CoinGecko. The app shows this credit in its footer, linking to https://www.coingecko.com.

## How Solana is used

All Solana calls are in `src/services/solana.js`. The app reads the Solana mainnet through an RPC endpoint set by `VITE_SOLANA_RPC`. The default is the free public endpoint, which limits browser traffic, so a Helius RPC URL is recommended. The app is read-only. It never sends transactions and never asks Phantom to sign anything.

- **Mint authority.** The Safety Check reads the token's mint account (`getParsedAccountInfo`) to see whether anyone can still create new coins.
- **Freeze authority.** The same read shows whether anyone can freeze coins in holders' wallets.
- **Holder concentration.** `getTokenLargestAccounts` returns the biggest token accounts, and `getTokenSupply` returns the total supply. The app adds up the 10 biggest accounts and divides by the supply.
- **Phantom wallet balances.** After you connect Phantom, the app reads the wallet's SOL balance (`getBalance`) and its token accounts (`getParsedTokenAccountsByOwner`, for both the Token and Token-2022 programs). Prices for those tokens come from CoinGecko.

**Read-only by design.** The only wallet actions in the app are connect and disconnect. Phantom shows one approval popup to share your public address, and the app reads balances from that address. It has no code to send, sign or simulate transactions, and no code that touches private keys.

## Safety Check

Paste a token's mint address (also called its contract address). Cedi Eye runs three checks:

1. **Mint authority.** Can the creator print more coins? If yes, your coins can lose value.
2. **Freeze authority.** Can the creator freeze your coins? If yes, you might be unable to sell or send them.
3. **Holder concentration.** Do the 10 biggest accounts hold most of the coins? Above 50% is a warning. Above 80% is a danger sign.

### Verdict levels

- **Few danger signs.** All three checks ran and none found a problem.
- **Be careful.** At least one check gave a warning, or at least one check could not run.
- **Danger signs.** At least one check that ran found a danger sign.

The result is a set of safety signals, not a guarantee. Always do your own research.

### Limitation

The RPC endpoint cannot rank the largest holders for tokens with over 10 million holder accounts. For those tokens the holder check shows **Could not check on this endpoint**, and the verdict is capped at **Be careful**, even if the other two checks pass. A missing check is never counted as a pass.

## Setup

You need Node.js and npm.

```bash
npm install
```

Copy `.env.example` to `.env` and fill in the keys:

```bash
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`.

| Variable | Purpose |
| --- | --- |
| `VITE_SOLANA_RPC` | Solana RPC URL, for example a Helius URL. Optional, but the public default is rate limited. |
| `COINGECKO_API_KEY` | CoinGecko API key. Read only by the Netlify function, so set it in the Netlify dashboard. Not needed for `npm run dev`. |

Never commit `.env`. It is listed in `.gitignore`.

Run the app locally:

```bash
npm run dev
```

Run the 35 tests:

```bash
npm test
```
