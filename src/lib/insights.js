// Turns fetched numbers into plain sentences. No data is invented here.
import { formatGHS, formatGHSWords, isNum } from './format';

const pct = (v) => `${Math.abs(v).toFixed(1)}%`;

function capWeightedChange(coins) {
  let cap = 0;
  let weighted = 0;
  for (const c of coins ?? []) {
    if (isNum(c.market_cap) && isNum(c.price_change_percentage_24h)) {
      cap += c.market_cap;
      weighted += c.market_cap * c.price_change_percentage_24h;
    }
  }
  return cap > 0 ? weighted / cap : null;
}

export function breadth(coins) {
  const list = (coins ?? []).filter((c) => isNum(c.price_change_percentage_24h));
  const up = list.filter((c) => c.price_change_percentage_24h > 0).length;
  return { up, down: list.length - up, total: list.length };
}

/** { tone: 'up' | 'down' | 'flat', label, sentence } */
export function marketMood(global, coins) {
  let change = global?.market_cap_change_percentage_24h_usd;
  if (!isNum(change)) change = capWeightedChange(coins);
  if (!isNum(change)) {
    return { tone: 'flat', label: 'Unknown', sentence: 'We could not read the market mood right now.' };
  }
  const { up, down, total } = breadth(coins);
  const rising = total ? ` and ${up} of the top ${total} coins are rising` : '';
  const falling = total ? ` and ${down} of the top ${total} coins are falling` : '';

  if (change >= 3)
    return {
      tone: 'up',
      label: 'Upbeat',
      sentence: `The market is in a strong mood today: the value of all crypto is up ${pct(change)} in 24 hours${rising}.`,
    };
  if (change >= 0.5)
    return {
      tone: 'up',
      label: 'Calm, leaning up',
      sentence: `The market is calm and leaning positive, up ${pct(change)} in 24 hours${rising}.`,
    };
  if (change > -0.5)
    return {
      tone: 'flat',
      label: 'Quiet',
      sentence: `The market is mostly flat today, moving just ${pct(change)} in 24 hours.`,
    };
  if (change > -3)
    return {
      tone: 'down',
      label: 'A little nervous',
      sentence: `The market is a little nervous today, down ${pct(change)} in 24 hours${falling}.`,
    };
  return {
    tone: 'down',
    label: 'Rough day',
    sentence: `The market is having a rough day: the value of all crypto is down ${pct(change)} in 24 hours${falling}.`,
  };
}

export function topMovers(coins, n = 5) {
  const list = (coins ?? []).filter((c) => isNum(c.price_change_percentage_24h));
  const sorted = [...list].sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
  return {
    gainers: sorted.filter((c) => c.price_change_percentage_24h > 0).slice(0, n),
    losers: sorted
      .filter((c) => c.price_change_percentage_24h < 0)
      .reverse()
      .slice(0, n),
  };
}

/** One short paragraph for someone who has never bought crypto. */
export function newcomerParagraph(global, coins) {
  const parts = [
    'Crypto coins are a kind of digital money, and their prices change every minute, like goods at a busy market.',
  ];
  const btc = coins?.find((c) => c.id === 'bitcoin');
  if (btc && isNum(btc.current_price)) {
    const ch = btc.price_change_percentage_24h;
    const move = !isNum(ch)
      ? ''
      : Math.abs(ch) < 0.5
        ? ', about the same as yesterday'
        : `, which is ${ch > 0 ? 'up' : 'down'} ${pct(ch)} from yesterday`;
    parts.push(`Bitcoin, the oldest and biggest coin, costs about ${formatGHS(btc.current_price, { decimals: 0 })} for one whole coin right now${move}.`);
    parts.push('You do not have to buy a whole one; people often buy a small piece.');
  }
  const { up, down, total } = breadth(coins);
  if (total) {
    parts.push(
      up >= down
        ? `Of the ${total} biggest coins, ${up} went up and ${down} went down in the last day.`
        : `Of the ${total} biggest coins, only ${up} went up while ${down} went down in the last day.`,
    );
  }
  const cap = global?.total_market_cap?.ghs;
  if (isNum(cap)) parts.push(`All the coins together are worth about ${formatGHSWords(cap)}.`);
  parts.push('Prices can fall as fast as they rise, so only put in money you can afford to lose.');
  return parts.join(' ');
}

/** The coin's last 24 hours in simple sentences. */
export function coinStory(coin) {
  const md = coin?.market_data;
  if (!md) return [];
  const name = coin.name ?? 'This coin';
  const price = md.current_price?.ghs;
  const high = md.high_24h?.ghs;
  const low = md.low_24h?.ghs;
  const vol = md.total_volume?.ghs;
  const cap = md.market_cap?.ghs;
  const ch = md.price_change_percentage_24h;
  const athChange = md.ath_change_percentage?.ghs;
  const ath = md.ath?.ghs;
  const out = [];

  if (isNum(price)) {
    if (!isNum(ch)) out.push(`${name} costs ${formatGHS(price)} right now.`);
    else if (Math.abs(ch) < 0.5)
      out.push(`${name} costs ${formatGHS(price)} right now, almost exactly what it cost this time yesterday.`);
    else
      out.push(
        `${name} costs ${formatGHS(price)} right now. That is ${ch > 0 ? 'up' : 'down'} ${pct(ch)} from this time yesterday${
          Math.abs(ch) >= 8 ? ', which is a big move for one day' : ''
        }.`,
      );
  }

  if (isNum(high) && isNum(low) && high > 0 && low > 0) {
    const swing = ((high - low) / low) * 100;
    let where = '';
    if (isNum(price) && high > low) {
      const pos = (price - low) / (high - low);
      where =
        pos >= 0.8
          ? ' It is sitting near the top of that range.'
          : pos <= 0.2
            ? ' It is sitting near the bottom of that range.'
            : ' It is somewhere in the middle of that range.';
    }
    out.push(
      `Over the last 24 hours it moved between ${formatGHS(low)} and ${formatGHS(high)}, a swing of ${swing.toFixed(1)}%.${where}`,
    );
  }

  if (isNum(vol) && isNum(cap) && cap > 0) {
    const ratio = vol / cap;
    const busy =
      ratio >= 0.25
        ? 'Trading was very busy'
        : ratio >= 0.05
          ? 'Trading was steady'
          : 'Trading was quiet';
    out.push(`${busy}: about ${formatGHSWords(vol)} worth changed hands, compared with a total value of ${formatGHSWords(cap)}.`);
  }

  if (isNum(athChange) && isNum(ath)) {
    if (athChange > -5) out.push('It is very close to the highest price it has ever reached.');
    else out.push(`It is still ${pct(athChange)} below its highest price ever, ${formatGHS(ath)}.`);
  }

  if (isNum(coin.market_cap_rank)) out.push(`By total value, it is number ${coin.market_cap_rank} in the world.`);
  return out;
}
