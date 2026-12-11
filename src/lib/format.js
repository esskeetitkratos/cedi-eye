const formatters = new Map();
function nf(min, max) {
  const key = `${min}-${max}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat('en-GH', { minimumFractionDigits: min, maximumFractionDigits: max }),
    );
  }
  return formatters.get(key);
}

const ok = (v) => typeof v === 'number' && Number.isFinite(v);

/** Small coins need more decimals to be meaningful. */
function priceDecimals(v) {
  const a = Math.abs(v);
  if (a === 0 || a >= 1) return [2, 2];
  if (a >= 0.01) return [2, 4];
  if (a >= 0.0001) return [4, 6];
  return [6, 10];
}

/** GH₵ 1,234.56 */
export function formatGHS(v, { decimals } = {}) {
  if (!ok(v)) return '—';
  const [min, max] = decimals != null ? [decimals, decimals] : priceDecimals(v);
  return `GH₵ ${nf(min, max).format(v)}`;
}

/** GH₵ 31.24T, for big totals in tight spaces. */
export function formatGHSCompact(v) {
  if (!ok(v)) return '—';
  const a = Math.abs(v);
  for (const [n, s] of [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
  ]) {
    if (a >= n) return `GH₵ ${nf(2, 2).format(v / n)}${s}`;
  }
  return formatGHS(v);
}

/** GH₵ 31.2 trillion, for sentences. */
export function formatGHSWords(v) {
  if (!ok(v)) return 'an unknown amount';
  const a = Math.abs(v);
  for (const [n, s] of [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
  ]) {
    if (a >= n) return `GH₵ ${nf(1, 1).format(v / n)} ${s}`;
  }
  return formatGHS(v);
}

export function formatPct(v, { sign = true } = {}) {
  if (!ok(v)) return '—';
  return `${sign && v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

export function formatAmount(v, max = 6) {
  if (!ok(v)) return '—';
  return nf(0, Math.abs(v) >= 1000 ? 2 : max).format(v);
}

export const isNum = ok;
