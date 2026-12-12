import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCoinGeckoUrl, PROXY_URL, PUBLIC_BASE } from '../src/services/coingeckoRoute.js';
import { isAllowedPath, buildUpstreamUrl, handleCoinGeckoRequest, UPSTREAM_BASE, KEY_HEADER } from '../netlify/lib/coingecko-proxy.js';

const SECRET = 'CG-test-secret-123';
const req = (qs, init) => new Request(`https://cedi-eye.netlify.app/.netlify/functions/coingecko?${qs}`, init);

// ---- client routing ----

test('development calls the public API directly, with no key and no proxy', () => {
  const url = buildCoinGeckoUrl('/coins/markets', { vs_currency: 'usd', per_page: '50' }, { production: false });
  assert.equal(url, `${PUBLIC_BASE}/coins/markets?vs_currency=usd&per_page=50`);
  assert.ok(!url.includes('netlify'));
});

test('development with no params has no trailing question mark', () => {
  assert.equal(buildCoinGeckoUrl('/global', {}, { production: false }), `${PUBLIC_BASE}/global`);
});

test('production routes through the Netlify function and never to CoinGecko directly', () => {
  const url = buildCoinGeckoUrl('/coins/bitcoin/market_chart', { vs_currency: 'usd', days: '30' }, { production: true });
  assert.ok(url.startsWith(`${PROXY_URL}?`));
  assert.ok(!url.includes('coingecko.com'));
  const q = new URL(url, 'https://x.test').searchParams;
  assert.equal(q.get('path'), '/coins/bitcoin/market_chart');
  assert.equal(q.get('vs_currency'), 'usd');
  assert.equal(q.get('days'), '30');
});

test('every URL the client builds in production is accepted by the proxy allowlist', () => {
  const calls = [
    ['/global', {}],
    ['/coins/markets', { vs_currency: 'usd', sparkline: 'true' }],
    ['/coins/bitcoin', { localization: 'false' }],
    ['/coins/bitcoin/market_chart', { vs_currency: 'usd', days: '30' }],
    ['/coins/solana/contract/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', {}],
    ['/simple/price', { ids: 'bitcoin,ethereum', vs_currencies: 'usd' }],
    ['/simple/token_price/solana', { contract_addresses: 'abc', vs_currencies: 'usd' }],
    ['/search', { query: 'sol' }],
  ];
  for (const [path, params] of calls) {
    const url = new URL(buildCoinGeckoUrl(path, params, { production: true }), 'https://cedi-eye.netlify.app');
    const built = buildUpstreamUrl(url.toString());
    assert.ok(built.url, `${path} should be allowed`);
    assert.ok(built.url.startsWith(`${UPSTREAM_BASE}${path}`));
  }
});

// ---- allowlist ----

test('allowlist refuses endpoints the app does not use', () => {
  for (const p of [
    '/ping',
    '/coins/list',
    '/coins/categories',
    '/coins/top_gainers_losers',
    '/coins/bitcoin/tickers',
    '/coins/bitcoin/history',
    '/exchanges',
    '/key',
    '/coins/solana/contract/abc/market_chart',
    '/coins/../key',
    '/coins/..',
    '/coins/bitcoin/../../key',
    '//global',
    '/global/',
    '/global?x=1',
    'https://evil.test/global',
    '',
    null,
    undefined,
  ]) {
    assert.equal(isAllowedPath(p), false, `${p} should be refused`);
  }
});

test('the Solana coin page is still allowed', () => {
  assert.equal(isAllowedPath('/coins/solana'), true);
  assert.equal(isAllowedPath('/coins/usd-coin'), true);
});

test('missing or bad path gives 403 and no upstream call', async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return new Response('{}');
  };
  for (const qs of ['', 'path=/ping', 'path=/coins/../key']) {
    const res = await handleCoinGeckoRequest(req(qs), { COINGECKO_API_KEY: SECRET }, fetchImpl);
    assert.equal(res.status, 403);
  }
  assert.equal(called, false);
});

// ---- proxy behaviour ----

test('proxy forwards to the pro API with the key in a header, not in the URL', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return new Response(JSON.stringify([{ id: 'bitcoin' }]), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const res = await handleCoinGeckoRequest(req('path=/coins/markets&vs_currency=usd&per_page=50'), { COINGECKO_API_KEY: SECRET }, fetchImpl);
  assert.equal(seen.url, `${UPSTREAM_BASE}/coins/markets?vs_currency=usd&per_page=50`);
  assert.equal(seen.init.headers[KEY_HEADER], SECRET);
  assert.ok(!seen.url.includes(SECRET));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), [{ id: 'bitcoin' }]);
  assert.ok(!JSON.stringify([...res.headers]).includes(SECRET));
});

test('caller-supplied credentials are dropped, not forwarded', async () => {
  let seenUrl;
  const fetchImpl = async (url) => {
    seenUrl = url;
    return new Response('{}');
  };
  await handleCoinGeckoRequest(req('path=/global&x_cg_pro_api_key=evil&x-cg-demo-api-key=evil&api_key=evil'), { COINGECKO_API_KEY: SECRET }, fetchImpl);
  assert.equal(seenUrl, `${UPSTREAM_BASE}/global`);
});

test('upstream status and body pass through (429, 404)', async () => {
  for (const status of [429, 404]) {
    const fetchImpl = async () => new Response(JSON.stringify({ error: 'x' }), { status, headers: { 'retry-after': '12' } });
    const res = await handleCoinGeckoRequest(req('path=/global'), { COINGECKO_API_KEY: SECRET }, fetchImpl);
    assert.equal(res.status, status);
    assert.deepEqual(await res.json(), { error: 'x' });
    if (status === 429) assert.equal(res.headers.get('retry-after'), '12');
  }
});

test('missing key gives a generic 500 and never calls CoinGecko', async () => {
  let called = false;
  const res = await handleCoinGeckoRequest(req('path=/global'), {}, async () => {
    called = true;
    return new Response('{}');
  });
  assert.equal(res.status, 500);
  assert.equal(called, false);
  assert.ok(!(await res.text()).includes('COINGECKO_API_KEY'));
});

test('non-GET methods are refused', async () => {
  const res = await handleCoinGeckoRequest(req('path=/global', { method: 'POST', body: '{}' }), { COINGECKO_API_KEY: SECRET }, async () => new Response('{}'));
  assert.equal(res.status, 405);
});

test('network failure upstream gives 502 without leaking the key', async () => {
  const res = await handleCoinGeckoRequest(req('path=/global'), { COINGECKO_API_KEY: SECRET }, async () => {
    throw new Error(`boom ${SECRET}`);
  });
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes(SECRET));
});
