// Safety Check verdict rules (src/lib/safety.js). Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessSafety, DISCLAIMER, VERDICTS } from '../src/lib/safety.js';

const AUTH = 'BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG';
const UNAVAILABLE = {
  reason: 'too-many-accounts',
  explanation:
    'This token has too many holder accounts for mainnet.helius-rpc.com to rank its largest holders (the endpoint reported a limit of 10,000,000 accounts). Trying again on this endpoint will give the same answer.',
  rpcMessage:
    'failed to get token largest accounts: Too many accounts requested (10000000 pubkeys), try adding filters to narrow down results',
};

function data(overrides = {}) {
  return {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    program: 'Token',
    programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    decimals: 6,
    supplyUi: '1000000',
    mintAuthority: null,
    freezeAuthority: null,
    extensions: [],
    top10Share: 30,
    holdersUnavailable: null,
    largestAccounts: [{ address: 'Acc1111111111111111111111111111111111111111', uiAmount: '300000', share: 30 }],
    largestReturned: 20,
    rpc: 'mainnet.helius-rpc.com',
    checkedAt: 0,
    ...overrides,
  };
}
const unknownHolders = (overrides = {}) =>
  data({ top10Share: null, largestAccounts: [], largestReturned: 0, holdersUnavailable: UNAVAILABLE, ...overrides });
const statuses = (a) => Object.fromEntries(a.checks.map((c) => [c.id, c.status]));

// ---------- Checks that all ran ----------

test('all checks pass: "Few danger signs", based on all checks', () => {
  const a = assessSafety(data());
  assert.equal(a.level, 'few');
  assert.equal(a.label, 'Few danger signs');
  assert.deepEqual(statuses(a), { mint: 'pass', freeze: 'pass', holders: 'pass' });
  assert.equal(a.partial, false);
  assert.equal(a.basis, 'Based on all 3 checks.');
});

test('mint authority still set is a danger sign', () => {
  const a = assessSafety(data({ mintAuthority: AUTH }));
  assert.equal(a.level, 'danger');
  assert.equal(a.checks.find((c) => c.id === 'mint').answer, 'Yes');
});

test('freeze authority still set is a danger sign', () => {
  const a = assessSafety(data({ freezeAuthority: AUTH }));
  assert.equal(a.level, 'danger');
  assert.equal(a.checks.find((c) => c.id === 'freeze').answer, 'Yes');
});

test('concentration thresholds: >50% warns, >80% is danger, boundaries are not crossed', () => {
  const at = (share) => assessSafety(data({ top10Share: share })).checks.find((c) => c.id === 'holders').status;
  assert.equal(at(50), 'pass');
  assert.equal(at(50.01), 'warn');
  assert.equal(at(80), 'warn');
  assert.equal(at(80.01), 'fail');
  assert.equal(assessSafety(data({ top10Share: 64.7 })).level, 'caution');
  assert.equal(assessSafety(data({ top10Share: 90 })).level, 'danger');
});

test('zero supply is a warning, not an unknown', () => {
  const a = assessSafety(data({ top10Share: null, largestAccounts: [] }));
  assert.equal(statuses(a).holders, 'warn');
  assert.equal(a.partial, false);
  assert.equal(a.level, 'caution');
});

// ---------- Holder check could not run (RPC refused: too many accounts) ----------

test('unknown holders with both authorities revoked: capped at "Be careful", never "Few danger signs"', () => {
  const a = assessSafety(unknownHolders());
  assert.deepEqual(statuses(a), { mint: 'pass', freeze: 'pass', holders: 'unknown' });
  assert.equal(a.level, 'caution');
  assert.equal(a.label, 'Be careful');
  assert.notEqual(a.level, 'few');
  assert.match(a.summary, /could not run/);
});

test('USDC case: unknown holders with mint and freeze set gives "Danger signs" from the two checks that ran', () => {
  const a = assessSafety(unknownHolders({ mintAuthority: AUTH, freezeAuthority: '7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar' }));
  assert.deepEqual(statuses(a), { mint: 'fail', freeze: 'fail', holders: 'unknown' });
  assert.equal(a.level, 'danger');
  assert.equal(a.label, 'Danger signs');
  assert.equal(a.fails, 2);
  assert.equal(a.unknowns, 1);
  assert.match(a.summary, /^2 of the 2 checks that ran found a danger sign/);
});

test('unknown holders with one authority set is still "Danger signs"', () => {
  assert.equal(assessSafety(unknownHolders({ mintAuthority: AUTH })).level, 'danger');
  assert.equal(assessSafety(unknownHolders({ freezeAuthority: AUTH })).level, 'danger');
});

test('unknown holder row: label, existing explanation, raw RPC response, no bar or account list', () => {
  const holders = assessSafety(unknownHolders()).checks.find((c) => c.id === 'holders');
  assert.equal(holders.status, 'unknown');
  assert.equal(holders.answer, 'Could not check on this endpoint');
  assert.equal(holders.sentence, UNAVAILABLE.explanation);
  assert.equal(holders.share, undefined);
  assert.deepEqual(holders.accounts, []);
  const rpcRow = holders.detail.find((d) => d.label === 'RPC response');
  assert.equal(rpcRow.value, UNAVAILABLE.rpcMessage);
});

test('verdict area states it is based only on the checks that could run whenever a check is unknown', () => {
  for (const d of [unknownHolders(), unknownHolders({ mintAuthority: AUTH })]) {
    const a = assessSafety(d);
    assert.equal(a.partial, true);
    assert.match(a.basis, /^Based only on the 2 of 3 checks that could run\./);
    assert.match(a.basis, /cannot be better than “Be careful”/);
  }
});

// ---------- Invariants over every combination ----------

const HOLDER_CASES = {
  pass: { top10Share: 30 },
  warn: { top10Share: 65 },
  fail: { top10Share: 90 },
  zeroSupply: { top10Share: null, largestAccounts: [] },
  unknown: { top10Share: null, largestAccounts: [], largestReturned: 0, holdersUnavailable: UNAVAILABLE },
};
const RANK = { few: 0, caution: 1, danger: 2 }; // higher = more severe, "few" is greenest

function allCombinations() {
  const out = [];
  for (const mintAuthority of [null, AUTH])
    for (const freezeAuthority of [null, AUTH])
      for (const [holderCase, h] of Object.entries(HOLDER_CASES))
        out.push({ name: `mint=${!!mintAuthority} freeze=${!!freezeAuthority} holders=${holderCase}`, d: data({ mintAuthority, freezeAuthority, ...h }) });
  return out;
}

test('any unknown check: verdict is never greener than "Be careful" (all 20 combinations)', () => {
  for (const { name, d } of allCombinations()) {
    const a = assessSafety(d);
    if (a.checks.some((c) => c.status === 'unknown')) {
      assert.ok(RANK[a.level] >= RANK.caution, `${name} gave ${a.level}`);
      assert.equal(a.partial, true, name);
    }
  }
});

test('verdict level always follows the rules (all 20 combinations)', () => {
  for (const { name, d } of allCombinations()) {
    const a = assessSafety(d);
    const s = a.checks.map((c) => c.status);
    const expected = s.includes('fail') ? 'danger' : s.includes('warn') || s.includes('unknown') ? 'caution' : 'few';
    assert.equal(a.level, expected, name);
    assert.equal(a.label, VERDICTS[expected], name);
  }
});

test('the word "safe" never appears in any verdict, row, detail or disclaimer', () => {
  const texts = [DISCLAIMER, ...Object.values(VERDICTS)];
  for (const { d } of allCombinations()) texts.push(JSON.stringify(assessSafety(d)));
  for (const t of texts) assert.doesNotMatch(t, /\bsafe\b/i);
});
