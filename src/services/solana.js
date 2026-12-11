// All Solana calls live here. Public mainnet RPC by default.
import { Connection, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';

// `?.` lets this module also load outside Vite (e.g. a Node check script).
export const RPC_URL = import.meta.env?.VITE_SOLANA_RPC || 'https://api.mainnet-beta.solana.com';

/** Host only, for display. Full RPC URLs often carry an API key. */
export function rpcHost() {
  try {
    return new URL(RPC_URL).host;
  } catch {
    return 'custom RPC';
  }
}

export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

/** Friendly names for common mints, since RPC returns only addresses. */
export const KNOWN_TOKENS = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', name: 'USD Coin' },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: 'USDT', name: 'Tether' },
  So11111111111111111111111111111111111111112: { symbol: 'wSOL', name: 'Wrapped SOL' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: 'BONK', name: 'Bonk' },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: 'JUP', name: 'Jupiter' },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: 'WIF', name: 'dogwifhat' },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { symbol: 'PYTH', name: 'Pyth Network' },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': { symbol: 'RAY', name: 'Raydium' },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: 'mSOL', name: 'Marinade staked SOL' },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { symbol: 'JitoSOL', name: 'Jito staked SOL' },
};

let connection;
export function getConnection() {
  if (!connection) connection = new Connection(RPC_URL, 'confirmed');
  return connection;
}

// Safety reads fail fast on 429 instead of web3.js's ~10 s of silent retries;
// the panel shows a retry button so the user decides when to try again.
let safetyConnection;
function getSafetyConnection() {
  if (!safetyConnection) {
    safetyConnection = new Connection(RPC_URL, { commitment: 'confirmed', disableRetryOnRateLimit: true });
  }
  return safetyConnection;
}

export function shortAddress(address, chars = 4) {
  if (!address) return '';
  const s = String(address);
  return s.length <= chars * 2 + 3 ? s : `${s.slice(0, chars)}…${s.slice(-chars)}`;
}

/** kind 'input': the address itself is the problem (retrying won't help). kind 'network': the read failed. */
export class SolanaReadError extends Error {
  constructor(message, kind = 'network', cause) {
    super(message);
    this.name = 'SolanaReadError';
    this.kind = kind;
    this.cause = cause;
  }
}

function friendlyRpcError(err, what = 'your wallet') {
  const msg = String(err?.message || err || '');
  const make = (text) => new SolanaReadError(text, 'network', err);
  if (/timed out|timeout/i.test(msg)) {
    return make('The Solana network took too long to answer. Try again, or set VITE_SOLANA_RPC to a faster RPC URL.');
  }
  if (/403|forbidden/i.test(msg)) {
    return make(
      'The public Solana network endpoint refused the request. It limits browser traffic, so try again in a minute or set VITE_SOLANA_RPC to your own RPC URL.',
    );
  }
  if (/specific RPC call/i.test(msg)) {
    // The public mainnet endpoint blocks some heavy methods (e.g. getTokenLargestAccounts) outright.
    return make(
      `The Solana endpoint (${rpcHost()}) refused one of the lookups this check needs. The free public endpoint blocks it. Add your own RPC URL as VITE_SOLANA_RPC in the .env file and restart the app.`,
    );
  }
  // RPC error -32600 from getTokenLargestAccounts on tokens with huge numbers of accounts
  // (USDC, USDT...). A permanent refusal, not rate limiting: retrying gets the same answer.
  const tooManyAccounts = msg.match(/too many accounts requested(?:\s*\((\d+)\s*pubkeys\))?/i);
  if (tooManyAccounts) {
    const limit = tooManyAccounts[1] ? Number(tooManyAccounts[1]).toLocaleString('en-GH') : null;
    const e = make(
      `This token has too many holder accounts for ${rpcHost()} to rank its largest holders${
        limit ? ` (the endpoint reported a limit of ${limit} accounts)` : ''
      }. Trying again on this endpoint will give the same answer.`,
    );
    e.reason = 'too-many-accounts';
    return e;
  }
  // Temporary capacity problem on the provider's side (seen from Helius); genuine failure, retry can work.
  if (/overloaded/i.test(msg)) {
    return make(`${rpcHost()} says it is overloaded right now and could not finish the lookup. Wait a moment and try again.`);
  }
  // Only real rate limiting. A loose /too many/ match used to catch the refusal above.
  if (/\b429\b|too many requests/i.test(msg)) {
    return make('The Solana network endpoint is busy. Wait a minute and try again.');
  }
  if (/failed to fetch|fetch failed|network|ECONN|ENOTFOUND/i.test(msg)) {
    return make('Could not reach the Solana network. Check your internet connection and try again.');
  }
  return make(`Could not read ${what} from Solana: ${msg || 'unknown error'}`);
}

const RPC_TIMEOUT_MS = 20_000;

function withTimeout(promise, ms = RPC_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** True for a string that decodes to a 32-byte Solana public key. */
export function isValidSolanaAddress(value) {
  const s = String(value ?? '').trim();
  if (s.length < 32 || s.length > 44) return false;
  try {
    return new PublicKey(s).toBase58() === s;
  } catch {
    return false;
  }
}

/** SOL balance in SOL. */
export async function getSolBalance(address) {
  try {
    const lamports = await getConnection().getBalance(new PublicKey(address), 'confirmed');
    return lamports / LAMPORTS_PER_SOL;
  } catch (err) {
    throw friendlyRpcError(err);
  }
}

/** Every SPL token account (classic and Token-2022) with a non-zero balance, merged by mint. */
export async function getTokenBalances(address) {
  const owner = new PublicKey(address);
  const conn = getConnection();
  const results = await Promise.allSettled(
    [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID].map((programId) =>
      conn.getParsedTokenAccountsByOwner(owner, { programId }, 'confirmed'),
    ),
  );

  if (results.every((r) => r.status === 'rejected')) throw friendlyRpcError(results[0].reason);

  const byMint = new Map();
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const { account } of r.value.value) {
      const info = account?.data?.parsed?.info;
      const mint = info?.mint;
      const amount = Number.parseFloat(info?.tokenAmount?.uiAmountString ?? '0');
      if (!mint || !Number.isFinite(amount) || amount <= 0) continue;
      const prev = byMint.get(mint);
      byMint.set(mint, {
        mint,
        amount: (prev?.amount ?? 0) + amount,
        decimals: info.tokenAmount.decimals,
        ...(KNOWN_TOKENS[mint] ?? {}),
      });
    }
  }
  return {
    tokens: [...byMint.values()].sort((a, b) => b.amount - a.amount),
    partial: results.some((r) => r.status === 'rejected'),
  };
}

/**
 * Raw onchain safety data for one SPL token mint (classic Token or Token-2022).
 * Three RPC reads: the parsed mint account, getTokenSupply, getTokenLargestAccounts.
 * All-or-nothing: if any read fails this throws, so no verdict is ever built from partial data.
 */
export async function getTokenSafety(mintAddress) {
  const address = String(mintAddress ?? '').trim();
  if (!isValidSolanaAddress(address)) {
    throw new SolanaReadError(
      'That is not a valid Solana address. A token mint address is 32 to 44 letters and numbers.',
      'input',
    );
  }
  const mint = new PublicKey(address);
  const conn = getSafetyConnection();

  const [accountRes, supplyRes, largestRes] = await Promise.allSettled([
    withTimeout(conn.getParsedAccountInfo(mint, 'confirmed')),
    withTimeout(conn.getTokenSupply(mint, 'confirmed')),
    withTimeout(conn.getTokenLargestAccounts(mint, 'confirmed')),
  ]);

  // The account read decides whether this is a mint at all; check it first so a wallet
  // address gets a clear "not a token" message instead of a confusing RPC error.
  if (accountRes.status === 'rejected') throw friendlyRpcError(accountRes.reason, 'this token');
  const account = accountRes.value?.value;
  if (!account) {
    throw new SolanaReadError(
      'No account exists at that address on Solana mainnet. Check that you copied the full mint address.',
      'input',
    );
  }
  const owner = account.owner?.toBase58?.();
  const parsed = account.data?.parsed;
  const isTokenProgram = owner === TOKEN_PROGRAM_ID.toBase58() || owner === TOKEN_2022_PROGRAM_ID.toBase58();
  if (!isTokenProgram || parsed?.type !== 'mint' || !parsed.info) {
    throw new SolanaReadError(
      "That address is a Solana account, but not a token mint. Paste the token's mint address (also called its contract address), not a wallet address.",
      'input',
    );
  }
  if (supplyRes.status === 'rejected') throw friendlyRpcError(supplyRes.reason, 'this token');

  // One refusal is tolerated: the endpoint won't rank holders of tokens with huge account
  // sets (USDC, USDT). That check becomes "unknown"; every other failure still means no verdict.
  let holdersUnavailable = null;
  if (largestRes.status === 'rejected') {
    const err = friendlyRpcError(largestRes.reason, 'this token');
    if (err.reason !== 'too-many-accounts') throw err;
    holdersUnavailable = {
      reason: err.reason,
      explanation: err.message,
      rpcMessage: String(largestRes.reason?.message ?? largestRes.reason ?? ''),
    };
  }

  const info = parsed.info;
  const supply = supplyRes.value.value;
  const supplyRaw = BigInt(supply.amount);
  // BigInt keeps exact precision for 9-decimal tokens with huge supplies.
  const shareOf = (raw) => (supplyRaw > 0n ? Number((raw * 1_000_000n) / supplyRaw) / 10_000 : null);

  const largestList = largestRes.status === 'fulfilled' ? (largestRes.value.value ?? []) : [];
  const largest = largestList.map((a) => ({
    address: a.address.toBase58(),
    raw: BigInt(a.amount),
    uiAmount: a.uiAmountString ?? String(a.uiAmount ?? 0),
  }));
  const top10 = largest.slice(0, 10);
  const top10Raw = top10.reduce((sum, a) => sum + a.raw, 0n);

  return {
    mint: address,
    program: owner === TOKEN_2022_PROGRAM_ID.toBase58() ? 'Token-2022' : 'Token',
    programId: owner,
    decimals: supply.decimals,
    supplyUi: supply.uiAmountString ?? String(supply.uiAmount ?? 0),
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    extensions: Array.isArray(info.extensions) ? info.extensions.map((e) => e?.extension).filter(Boolean) : [],
    top10Share: holdersUnavailable ? null : shareOf(top10Raw),
    holdersUnavailable,
    largestAccounts: top10.map((a) => ({ address: a.address, uiAmount: a.uiAmount, share: shareOf(a.raw) })),
    largestReturned: largest.length,
    rpc: rpcHost(),
    checkedAt: Date.now(),
  };
}

/** SOL balance plus token balances for one wallet. */
export async function getWalletSnapshot(address) {
  const [sol, tokenResult] = await Promise.all([getSolBalance(address), getTokenBalances(address)]);
  return { address, sol, tokens: tokenResult.tokens, partial: tokenResult.partial };
}
