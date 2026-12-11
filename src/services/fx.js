// USD -> GHS exchange rate. CoinGecko does not price in cedis (GHS is not one of its
// supported vs_currencies), so prices are fetched in USD and converted with this rate.
// Primary: ExchangeRate-API open access (attribution required, see Footer).
// Fallback: fawazahmed0 currency-api on jsDelivr. Both are free, keyless and CORS-enabled.

const TTL = 6 * 60 * 60 * 1000; // rates update daily
const STORAGE_KEY = 'cedi-eye:fx:usd-ghs';

let memo = null; // { rate, t, source }
let inflight = null;

const valid = (r) => Number.isFinite(r) && r > 1 && r < 1000;

function readStored() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return parsed && valid(parsed.rate) ? parsed : null;
  } catch {
    return null;
  }
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const SOURCES = [
  {
    name: 'ExchangeRate-API',
    load: async () => (await fetchJson('https://open.er-api.com/v6/latest/USD'))?.rates?.GHS,
  },
  {
    name: 'currency-api',
    load: async () =>
      (await fetchJson('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'))
        ?.usd?.ghs,
  },
];

/** Cedis per US dollar. */
export async function getUsdToGhs() {
  if (!memo) memo = readStored();
  if (memo && Date.now() - memo.t < TTL) return memo.rate;
  if (inflight) return inflight;

  inflight = (async () => {
    for (const source of SOURCES) {
      try {
        const rate = Number(await source.load());
        if (valid(rate)) {
          memo = { rate, t: Date.now(), source: source.name };
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(memo));
          } catch {
            /* storage unavailable */
          }
          return rate;
        }
      } catch {
        /* try the next source */
      }
    }
    if (memo) return memo.rate; // stale beats nothing
    throw new Error('Could not load the dollar-to-cedi exchange rate. Check your connection and try again.');
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}
