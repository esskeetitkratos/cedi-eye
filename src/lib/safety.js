// Rule-based Safety Check verdict. Pure: takes the raw data from getTokenSafety()
// and returns the checklist plus a three-level verdict. No React, no network.

export const CONCENTRATION_WARN = 50; // top-10 share above this is a warning
export const CONCENTRATION_DANGER = 80; // above this is a danger sign

export const VERDICTS = {
  few: 'Few danger signs',
  caution: 'Be careful',
  danger: 'Danger signs',
};

export const DISCLAIMER = 'Safety signals, not a guarantee. Always do your own research.';

const solscan = (kind, address) => `https://solscan.io/${kind}/${address}`;
const amountFmt = new Intl.NumberFormat('en-GH', { maximumFractionDigits: 4 });
const formatUi = (ui) => {
  const n = Number(ui);
  return Number.isFinite(n) ? amountFmt.format(n) : String(ui);
};

function authorityCheck({ id, title, question, holder, yesSentence, noSentence, note }) {
  const set = !!holder;
  return {
    id,
    title,
    question,
    status: set ? 'fail' : 'pass',
    answer: set ? 'Yes' : 'No',
    sentence: set ? yesSentence : noSentence,
    detail: [
      {
        label: title,
        value: set ? holder : 'None (revoked)',
        href: set ? solscan('account', holder) : undefined,
        mono: set,
      },
    ],
    note: set ? note : undefined,
  };
}

export function assessSafety(data) {
  const tokenFacts = [
    { label: 'Mint address', value: data.mint, href: solscan('token', data.mint), mono: true },
    { label: 'Token program', value: `${data.program} (${data.programId})`, mono: true },
    { label: 'Total supply', value: formatUi(data.supplyUi) },
    { label: 'Decimals', value: String(data.decimals) },
    ...(data.program === 'Token-2022'
      ? [{ label: 'Extensions', value: data.extensions.length ? data.extensions.join(', ') : 'None' }]
      : []),
  ];

  const mint = authorityCheck({
    id: 'mint',
    title: 'Mint authority',
    question: 'Can the creator print more coins?',
    holder: data.mintAuthority,
    yesSentence:
      'Someone still holds the power to create new coins at any time. More coins can make each one you hold worth less.',
    noSentence:
      'The power to create new coins has been switched off for good, so nobody can add more and water down what you hold.',
    note:
      'Some large, regulated issuers, such as dollar stablecoins, keep this power on purpose so they can create coins when money is deposited. It still means you are trusting whoever controls that address.',
  });
  mint.detail.push(...tokenFacts);

  const freeze = authorityCheck({
    id: 'freeze',
    title: 'Freeze authority',
    question: 'Can the creator freeze your coins?',
    holder: data.freezeAuthority,
    yesSentence:
      'Someone holds the power to freeze the coins in your wallet, which would stop you selling or sending them.',
    noSentence: 'Nobody can freeze the coins in your wallet, so you stay free to sell or send them.',
    note:
      'Regulated stablecoins often keep this power to meet legal rules. On a new or unknown token it is a common sign of a trap where you can buy but never sell.',
  });

  const share = data.top10Share;
  const unavailable = data.holdersUnavailable;
  let concentration;
  if (unavailable) {
    // The RPC refused to rank holders (too many accounts). Not a pass, not a fail: unknown.
    concentration = {
      status: 'unknown',
      answer: 'Could not check on this endpoint',
      sentence: unavailable.explanation,
    };
  } else if (share === null || share === undefined) {
    concentration = {
      status: 'warn',
      answer: 'Unknown',
      sentence: 'This token has no coins in circulation yet, so there is nothing to measure.',
    };
  } else {
    // Near a threshold, one decimal would make 50.009% look like 50.0% while being a warning.
    const nearLine = [CONCENTRATION_WARN, CONCENTRATION_DANGER].some((t) => Math.abs(share - t) < 0.1);
    const pct = nearLine ? `${(Math.floor(share * 1000) / 1000).toFixed(3)}%` : `${share.toFixed(1)}%`;
    const status = share > CONCENTRATION_DANGER ? 'fail' : share > CONCENTRATION_WARN ? 'warn' : 'pass';
    concentration = {
      status,
      answer: pct,
      share,
      sentence:
        status === 'fail'
          ? `The 10 biggest accounts hold ${pct} of all coins. If even one of them sells, the price could crash.`
          : status === 'warn'
            ? `The 10 biggest accounts hold ${pct} of all coins. A few big sellers could move the price a lot.`
            : `The 10 biggest accounts hold ${pct} of all coins, so ownership is fairly spread out.`,
    };
  }
  const holders = {
    id: 'holders',
    title: 'Holder concentration',
    question: 'Do a few wallets hold most of the coins?',
    ...concentration,
    detail: unavailable
      ? [
          { label: 'Result', value: 'Not checked' },
          { label: 'RPC endpoint', value: data.rpc },
          { label: 'RPC response', value: unavailable.rpcMessage, mono: true },
          { label: 'Total supply', value: formatUi(data.supplyUi) },
          { label: 'Rule', value: `Above ${CONCENTRATION_WARN}% is a warning, above ${CONCENTRATION_DANGER}% is a danger sign` },
        ]
      : [
          { label: 'Top 10 share (exact)', value: share == null ? 'Not available' : `${share.toFixed(4)}%` },
          { label: 'Total supply', value: formatUi(data.supplyUi) },
          { label: 'Largest accounts returned', value: String(data.largestReturned) },
          { label: 'Rule', value: `Above ${CONCENTRATION_WARN}% is a warning, above ${CONCENTRATION_DANGER}% is a danger sign` },
        ],
    accounts: (data.largestAccounts ?? []).map((a, i) => ({ ...a, rank: i + 1, href: solscan('account', a.address) })),
    note: unavailable
      ? 'Very widely held tokens can exceed what an RPC provider will scan in one request. A provider with higher limits may be able to run this check.'
      : 'These are token accounts, not people. The biggest are often exchanges, trading pools or locked team funds, so a high number is a reason to look closer, not proof of a scam.',
  };

  const checks = [mint, freeze, holders];
  const ran = checks.filter((c) => c.status !== 'unknown');
  const fails = ran.filter((c) => c.status === 'fail').length;
  const warns = ran.filter((c) => c.status === 'warn').length;
  const unknowns = checks.length - ran.length;

  // A check that could not run is never a pass: with any unknown, the best possible verdict is "Be careful".
  const level = fails ? 'danger' : warns || unknowns ? 'caution' : 'few';

  let summary;
  if (level === 'danger') {
    summary = `${fails} of the ${ran.length} checks that ran found a danger sign. Read each one below before you buy.`;
  } else if (warns) {
    summary = 'No serious danger signs, but something below needs a closer look.';
  } else if (unknowns) {
    summary = `The checks that ran found no danger sign, but ${unknowns === 1 ? 'one check' : `${unknowns} checks`} could not run, so the picture is incomplete.`;
  } else {
    summary = `None of the ${checks.length} checks below found a danger sign.`;
  }

  const basis = unknowns
    ? `Based only on the ${ran.length} of ${checks.length} checks that could run. While any check is missing, this verdict cannot be better than “${VERDICTS.caution}”.`
    : `Based on all ${checks.length} checks.`;

  return { level, label: VERDICTS[level], summary, basis, partial: unknowns > 0, checks, fails, warns, unknowns };
}
