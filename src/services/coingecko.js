// All CoinGecko calls live here.
// Production builds go through the Netlify function (netlify/functions/coingecko.js), which
// adds the API key server-side. Local development calls the public API directly, no key.
// Responses are cached in memory and sessionStorage, and identical in-flight requests are shared.
//
// CoinGecko has no GHS quote currency, so every call asks for USD and the money fields
// are converted to cedis here. Callers always receive `.ghs` values; percentages are
// left untouched because they are the same in any currency.
import { getUsdToGhs } from './fx';
import { buildCoinGeckoUrl } from './coingeckoRoute';

const STORAGE_PREFIX = 'cedi-eye:cg:';

const memory = new Map(); // url -> { t, data }
const inflight = new Map(); // url -> Promise

export class CoinGeckoError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'CoinGeckoError';
    this.status = status;
  }
}

function readCache(url) {
  const hit = memory.get(url);
  if (hit) return hit;
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + url);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.t === 'number') {
      memory.set(url, parsed);
      return parsed;
    }
  } catch {
    /* storage unavailable or corrupt: ignore */
  }
  return null;
}

function writeCache(url, data) {
  const entry = { t: Date.now(), data };
  memory.set(url, entry);
  try {
    sessionStorage.setItem(STORAGE_PREFIX + url, JSON.stringify(entry));
  } catch {
    /* quota exceeded: memory cache is enough */
  }
}

async function get(path, params = {}, ttl = 60_000) {
  const url = buildCoinGeckoUrl(path, params, { production: import.meta.env.PROD });

  const cached = readCache(url);
  if (cached && Date.now() - cached.t < ttl) return cached.data;
  if (inflight.has(url)) return inflight.get(url);

  const request = (async () => {
    let res;
    try {
      res = await fetch(url, { headers: { accept: 'application/json' } });
    } catch {
      // Direct (dev) calls: CoinGecko's 429 responses carry no CORS headers, so rate limits also land here.
      if (cached) return cached.data;
      throw new CoinGeckoError(
        'Could not reach CoinGecko. You may be offline, or the free API is busy. Wait a moment and try again.',
      );
    }
    if (!res.ok) {
      if (cached) return cached.data;
      if (res.status === 429) {
        throw new CoinGeckoError('CoinGecko is getting too many requests right now. Wait a minute and try again.', 429);
      }
      if (res.status === 404) throw new CoinGeckoError('CoinGecko could not find that.', 404);
      throw new CoinGeckoError(`CoinGecko returned an error (${res.status}).`, res.status);
    }
    const data = await res.json();
    writeCache(url, data);
    return data;
  })().finally(() => inflight.delete(url));

  inflight.set(url, request);
  return request;
}

// ---------- USD -> GHS conversion helpers ----------

const toGhs = (usd, rate) => (Number.isFinite(usd) ? usd * rate : usd);

/** Copies a CoinGecko { usd: n, ... } currency map, adding `ghs`. */
function withGhs(map, rate, { percent = false } = {}) {
  if (!map || typeof map !== 'object') return map;
  return { ...map, ghs: percent ? map.usd : toGhs(map.usd, rate) };
}

const MARKET_MONEY_FIELDS = [
  'current_price',
  'market_cap',
  'fully_diluted_valuation',
  'total_volume',
  'high_24h',
  'low_24h',
  'price_change_24h',
  'market_cap_change_24h',
  'ath',
  'atl',
];

function convertMarketRow(row, rate) {
  const out = { ...row };
  for (const f of MARKET_MONEY_FIELDS) out[f] = toGhs(row[f], rate);
  if (row.sparkline_in_7d?.price) {
    out.sparkline_in_7d = { price: row.sparkline_in_7d.price.map((p) => toGhs(p, rate)) };
  }
  return out;
}

// ---------- Public API ----------

/** Global market stats. Values in data.total_market_cap.ghs etc. */
export async function getGlobal() {
  const [json, rate] = await Promise.all([get('/global', {}, 120_000), getUsdToGhs()]);
  const data = json?.data;
  if (!data) return null;
  return {
    ...data,
    total_market_cap: withGhs(data.total_market_cap, rate),
    total_volume: withGhs(data.total_volume, rate),
  };
}

/** Top coins by market cap, priced in cedis, with 7-day sparkline. */
export async function getMarkets({ perPage = 50 } = {}) {
  const [data, rate] = await Promise.all([
    get('/coins/markets', {
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: String(perPage),
      page: '1',
      sparkline: 'true',
      price_change_percentage: '24h',
    }),
    getUsdToGhs(),
  ]);
  return Array.isArray(data) ? data.map((row) => convertMarketRow(row, rate)) : [];
}

/** Full coin details, with market_data.*.ghs filled in. */
export async function getCoin(id) {
  const [coin, rate] = await Promise.all([
    get(`/coins/${encodeURIComponent(id)}`, {
      localization: 'false',
      tickers: 'false',
      market_data: 'true',
      community_data: 'false',
      developer_data: 'false',
      sparkline: 'false',
    }),
    getUsdToGhs(),
  ]);
  return convertCoin(coin, rate);
}

function convertCoin(coin, rate) {
  const md = coin?.market_data;
  if (!md) return coin;
  const money = ['current_price', 'high_24h', 'low_24h', 'total_volume', 'market_cap', 'ath', 'atl', 'fully_diluted_valuation'];
  const percents = ['ath_change_percentage', 'atl_change_percentage', 'price_change_percentage_24h_in_currency'];
  const next = { ...md };
  for (const f of money) next[f] = withGhs(md[f], rate);
  for (const f of percents) next[f] = withGhs(md[f], rate, { percent: true });
  return { ...coin, market_data: next };
}

/** The Solana mint address CoinGecko lists for a coin, or null. */
export function solanaMintOf(coin) {
  const mint = coin?.detail_platforms?.solana?.contract_address || coin?.platforms?.solana;
  return typeof mint === 'string' && mint.trim() ? mint.trim() : null;
}

/**
 * Market data in cedis for a Solana token by mint address.
 * Returns null when CoinGecko does not track the token.
 */
export async function getTokenMarketByMint(mint) {
  try {
    const [coin, rate] = await Promise.all([
      get(`/coins/solana/contract/${encodeURIComponent(mint)}`, {}, 300_000),
      getUsdToGhs(),
    ]);
    if (!coin?.id) return null;
    const md = convertCoin(coin, rate).market_data ?? {};
    return {
      id: coin.id,
      name: coin.name,
      symbol: coin.symbol,
      image: coin.image?.small || coin.image?.thumb,
      price: md.current_price?.ghs,
      volume: md.total_volume?.ghs,
      marketCap: md.market_cap?.ghs,
    };
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

/**
 * Price history in cedis. Returns [{ t, price }].
 * Converted at today's exchange rate, so the line shows the coin's own movement.
 */
export async function getCoinChart(id, days = 30) {
  const [data, rate] = await Promise.all([
    get(`/coins/${encodeURIComponent(id)}/market_chart`, { vs_currency: 'usd', days: String(days) }, 300_000),
    getUsdToGhs(),
  ]);
  return (data?.prices ?? [])
    .filter((p) => Array.isArray(p) && Number.isFinite(p[1]))
    .map(([t, price]) => ({ t, price: price * rate }));
}

/** simple/price for a list of coin ids. Returns { [id]: { ghs, ghs_24h_change } }. */
export async function getSimplePrices(ids) {
  const list = [...new Set(ids)].filter(Boolean).sort();
  if (!list.length) return {};
  const [data, rate] = await Promise.all([
    get('/simple/price', { ids: list.join(','), vs_currencies: 'usd', include_24hr_change: 'true' }),
    getUsdToGhs(),
  ]);
  const out = {};
  for (const [id, v] of Object.entries(data ?? {})) {
    out[id] = { ghs: toGhs(v?.usd, rate), ghs_24h_change: v?.usd_24h_change };
  }
  return out;
}

/**
 * Cedi prices for Solana SPL tokens by mint address.
 * Returns { [mint]: priceInGhs } for the tokens CoinGecko recognises.
 */
export async function getTokenPrices(addresses) {
  const list = [...new Set(addresses)].filter(Boolean).sort();
  if (!list.length) return {};
  const rate = await getUsdToGhs();
  const out = {};

  const pick = (data) => {
    if (!data || typeof data !== 'object') return;
    const lower = {};
    for (const [k, v] of Object.entries(data)) lower[k.toLowerCase()] = v;
    for (const address of list) {
      const entry = data[address] ?? lower[address.toLowerCase()];
      if (entry && Number.isFinite(entry.usd)) out[address] = entry.usd * rate;
    }
  };

  try {
    pick(
      await get('/simple/token_price/solana', {
        contract_addresses: list.join(','),
        vs_currencies: 'usd',
      }),
    );
    return out;
  } catch (err) {
    if (list.length === 1) throw err;
  }

  // The public tier may only accept one contract address per call: fall back to one at a time.
  for (const address of list.slice(0, 15)) {
    try {
      pick(await get('/simple/token_price/solana', { contract_addresses: address, vs_currencies: 'usd' }));
    } catch {
      /* this token stays unpriced */
    }
  }
  return out;
}

/** Coin search. Returns [{ id, name, symbol, thumb, large, market_cap_rank }]. */
export async function searchCoins(query) {
  const q = query.trim();
  if (!q) return [];
  const data = await get('/search', { query: q }, 300_000);
  return Array.isArray(data?.coins) ? data.coins : [];
}
