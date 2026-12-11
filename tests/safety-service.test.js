// getTokenSafety failure handling (src/services/solana.js), with stubbed RPC responses.
// No network: the three Connection methods it uses are replaced per test.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Connection, PublicKey } from '@solana/web3.js';
import { getTokenSafety, SolanaReadError, TOKEN_PROGRAM_ID } from '../src/services/solana.js';
import { assessSafety } from '../src/lib/safety.js';

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const MINT_AUTH = 'BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG';
const FREEZE_AUTH = '7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar';

// Exact error texts seen from real endpoints.
const TOO_MANY_ACCOUNTS =
  'failed to get token largest accounts: Too many accounts requested (10000000 pubkeys), try adding filters to narrow down results';
const RATE_LIMITED =
  '429 Too Many Requests:  {"jsonrpc":"2.0","error":{"code": 429, "message":"Too many requests for a specific RPC call"}}';
const PLAIN_429 = 'failed to get token largest accounts: 429 Too Many Requests';
const NETWORK = 'failed to get token largest accounts: TypeError: fetch failed';
const OVERLOADED = 'failed to get token largest accounts: account index service overloaded, please try again';

const original = {
  info: Connection.prototype.getParsedAccountInfo,
  supply: Connection.prototype.getTokenSupply,
  largest: Connection.prototype.getTokenLargestAccounts,
};
afterEach(() => {
  Connection.prototype.getParsedAccountInfo = original.info;
  Connection.prototype.getTokenSupply = original.supply;
  Connection.prototype.getTokenLargestAccounts = original.largest;
});

function stubRpc({ largest, supply } = {}) {
  Connection.prototype.getParsedAccountInfo = async () => ({
    context: { slot: 1 },
    value: {
      owner: TOKEN_PROGRAM_ID,
      data: { parsed: { type: 'mint', info: { mintAuthority: MINT_AUTH, freezeAuthority: FREEZE_AUTH, decimals: 6, isInitialized: true } } },
    },
  });
  Connection.prototype.getTokenSupply =
    supply ?? (async () => ({ context: { slot: 1 }, value: { amount: '8509773555570757', decimals: 6, uiAmountString: '8509773555.570757' } }));
  Connection.prototype.getTokenLargestAccounts =
    largest ??
    (async () => ({
      context: { slot: 1 },
      value: [{ address: new PublicKey(MINT_AUTH), amount: '1000000', decimals: 6, uiAmount: 1, uiAmountString: '1' }],
    }));
}
const reject = (message) => async () => {
  throw new Error(message);
};

test('"Too many accounts requested" becomes an unknown holder check, and the USDC verdict is "Danger signs"', async () => {
  stubRpc({ largest: reject(TOO_MANY_ACCOUNTS) });
  const d = await getTokenSafety(USDC);
  assert.equal(d.holdersUnavailable.reason, 'too-many-accounts');
  assert.match(d.holdersUnavailable.explanation, /too many holder accounts/);
  assert.match(d.holdersUnavailable.explanation, /limit of 10,000,000 accounts/);
  assert.equal(d.holdersUnavailable.rpcMessage, TOO_MANY_ACCOUNTS);
  assert.equal(d.top10Share, null);
  assert.deepEqual(d.largestAccounts, []);
  assert.equal(d.mintAuthority, MINT_AUTH);
  assert.equal(d.freezeAuthority, FREEZE_AUTH);

  const a = assessSafety(d);
  assert.equal(a.label, 'Danger signs');
  assert.equal(a.checks.find((c) => c.id === 'holders').status, 'unknown');
  assert.equal(a.partial, true);
});

for (const [name, message] of [
  ['rate limiting on a specific call', RATE_LIMITED],
  ['plain 429 rate limiting', PLAIN_429],
  ['network failure', NETWORK],
  ['provider overloaded', OVERLOADED],
]) {
  test(`genuine failure (${name}) on the holder call still gives no verdict`, async () => {
    stubRpc({ largest: reject(message) });
    await assert.rejects(getTokenSafety(USDC), (err) => {
      assert.ok(err instanceof SolanaReadError);
      assert.equal(err.kind, 'network');
      assert.notEqual(err.reason, 'too-many-accounts');
      return true;
    });
  });
}

test('rate limiting is not mistaken for "too many accounts"', async () => {
  stubRpc({ largest: reject(PLAIN_429) });
  await assert.rejects(getTokenSafety(USDC), /busy/);
});

test('an overloaded provider is named as the cause', async () => {
  stubRpc({ largest: reject(OVERLOADED) });
  await assert.rejects(getTokenSafety(USDC), /overloaded right now/);
});

test('a failed supply read still gives no verdict, even if the holder call was refused', async () => {
  stubRpc({ supply: reject('failed to get token supply: TypeError: fetch failed'), largest: reject(TOO_MANY_ACCOUNTS) });
  await assert.rejects(getTokenSafety(USDC), (err) => err instanceof SolanaReadError && err.kind === 'network');
});

test('a normal holder response still computes concentration', async () => {
  stubRpc();
  const d = await getTokenSafety(USDC);
  assert.equal(d.holdersUnavailable, null);
  assert.equal(d.largestReturned, 1);
  assert.equal(typeof d.top10Share, 'number');
});
