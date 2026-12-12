// Server-side logic for the CoinGecko proxy (netlify/functions/coingecko.js).
// Kept separate and dependency-free so it can be unit tested with `node --test`.
// The API key is read from the environment passed in by the function. It is never
// written to a response, a log or a URL.

export const UPSTREAM_BASE = 'https://pro-api.coingecko.com/api/v3';
export const KEY_HEADER = 'x-cg-pro-api-key';

const ID = '[A-Za-z0-9][A-Za-z0-9._-]{0,99}'; // coin id; must start alphanumeric so ".." is impossible
const MINT = '[A-Za-z0-9]{1,64}'; // Solana mint address (base58)

// Exactly the endpoints src/services/coingecko.js calls. Anything else is refused.
const ALLOWED_PATHS = [
  /^\/global$/,
  /^\/coins\/markets$/,
  // /coins/{id}, but not the reserved words that are other (heavier) endpoints.
  new RegExp(`^/coins/(?!(?:list|categories|markets|top_gainers_losers)$)${ID}$`),
  new RegExp(`^/coins/${ID}/market_chart$`),
  new RegExp(`^/coins/solana/contract/${MINT}$`),
  /^\/simple\/price$/,
  /^\/simple\/token_price\/solana$/,
  /^\/search$/,
];

const MAX_QUERY_LENGTH = 4000;

export function isAllowedPath(path) {
  return typeof path === 'string' && path.length <= 300 && ALLOWED_PATHS.some((re) => re.test(path));
}

const json = (status, body, extraHeaders = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extraHeaders },
  });

/**
 * Turns the incoming request URL into the upstream CoinGecko URL.
 * Returns { url } or { error: Response }.
 */
export function buildUpstreamUrl(requestUrl) {
  const incoming = new URL(requestUrl);
  const path = incoming.searchParams.get('path');
  if (!isAllowedPath(path)) {
    return { error: json(403, { error: 'This CoinGecko endpoint is not allowed.' }) };
  }
  const forwarded = new URLSearchParams();
  for (const [name, value] of incoming.searchParams) {
    if (name === 'path') continue;
    // Never let a caller supply their own credentials.
    if (/^x[-_]cg/i.test(name) || /api[-_]?key/i.test(name)) continue;
    forwarded.append(name, value);
  }
  const qs = forwarded.toString();
  if (qs.length > MAX_QUERY_LENGTH) {
    return { error: json(414, { error: 'Request is too long.' }) };
  }
  return { url: `${UPSTREAM_BASE}${path}${qs ? `?${qs}` : ''}` };
}

/**
 * The whole proxy. `env` and `fetchImpl` are injected so tests need no network or real key.
 */
export async function handleCoinGeckoRequest(request, env = {}, fetchImpl = fetch) {
  if (request.method !== 'GET') {
    return json(405, { error: 'Only GET is supported.' }, { allow: 'GET' });
  }

  const built = buildUpstreamUrl(request.url);
  if (built.error) return built.error;

  const key = env.COINGECKO_API_KEY;
  if (!key) {
    // Generic message on purpose: do not describe server configuration to the browser.
    return json(500, { error: 'The market data service is not configured.' });
  }

  let upstream;
  try {
    upstream = await fetchImpl(built.url, { headers: { accept: 'application/json', [KEY_HEADER]: key } });
  } catch {
    return json(502, { error: 'Could not reach CoinGecko.' });
  }

  const body = await upstream.text();
  const headers = {
    'content-type': upstream.headers.get('content-type') || 'application/json',
    // Short shared cache: eases the rate limit when many visitors load the same page.
    'cache-control': upstream.ok ? 'public, max-age=30' : 'no-store',
  };
  const retryAfter = upstream.headers.get('retry-after');
  if (retryAfter) headers['retry-after'] = retryAfter;
  return new Response(body, { status: upstream.status, headers });
}
