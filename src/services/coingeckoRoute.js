// Decides where a CoinGecko request goes. Pure and import-free so it is unit testable.
//
// Production: through our Netlify function, which adds the API key server-side.
// Development: straight to the public API with no key, as before.

export const PUBLIC_BASE = 'https://api.coingecko.com/api/v3';
export const PROXY_URL = '/.netlify/functions/coingecko';

/** @param {{ production: boolean }} options */
export function buildCoinGeckoUrl(path, params = {}, { production }) {
  if (production) {
    const qs = new URLSearchParams({ path, ...params }).toString();
    return `${PROXY_URL}?${qs}`;
  }
  const qs = new URLSearchParams(params).toString();
  return `${PUBLIC_BASE}${path}${qs ? `?${qs}` : ''}`;
}
