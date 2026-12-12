// Netlify Function: /.netlify/functions/coingecko
// Holds the CoinGecko API key server-side so it never enters the front-end bundle.
// The browser sends ?path=/coins/markets&vs_currency=usd...; this forwards the call to
// CoinGecko with the key in the x-cg-pro-api-key header. Set COINGECKO_API_KEY in the
// Netlify site's environment variables.
import { handleCoinGeckoRequest } from '../lib/coingecko-proxy.js';

export default async (request) => handleCoinGeckoRequest(request, { COINGECKO_API_KEY: process.env.COINGECKO_API_KEY });
