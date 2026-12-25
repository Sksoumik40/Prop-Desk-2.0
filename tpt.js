import { db, fmt } from './model.js?v=prop2';
export const firm = 'Take Profit Trader';
export const sizes = { 25: [1500, 1000, 3, 500], 50: [3000, 2000, 6, 1000], 150: [9000, 4500, 12, 2500] };
const legacy = {
  25: [1500, 1500, 3],
  50: sizes[50],
  75: [4500, 2500, 9],
  100: [6000, 3000, 12],
  150: [9000, 4500, 15],
};
export const presets = {};
for (const plan of ['Classic', 'Intraday', 'EOD', 'Legacy']) {
  for (const [size, [target, dd]] of Object.entries(plan === 'Legacy' ? legacy : sizes))
    presets[[firm, plan, size + 'K'].join('|')] = [target, dd, 50];
}
export function terms(a, ref) {
  const row = (a.type === 'Legacy' ? legacy : sizes)[parseInt(a.size)];
  if (!row || !ref) return 'Choose a Take Profit Trader preset for plan details.';
  const test = a.stage === 'eval',
    live = a.stage === 'live',
    eod = a.type === 'EOD';
  const intraday = a.type === 'Intraday' || (!test && !live && !eod);
  return [
    a.type === 'Legacy' ? 'Legacy · Tests bought before Nov 23, 2026.' : '',
    test
      ? 'Test · $' +
        ref[0] +
        ' target · ' +
        (a.type === 'Legacy' ? 'Check original minimum days' : '3 trading days minimum') +
        ' · best day strictly below 50% of net profit.'
      : live
        ? 'PRO+ · Invitation only · 90% share, no withdrawal buffer.'
        : 'PRO · 80% share above the $' +
          ref[1] +
          ' buffer from day one. 50% of the buffer available after closure.',
    row[2] + ' contracts or ' + row[2] * 10 + ' permitted micros maximum.',
    '$' +
      ref[1] +
      ' trailing drawdown · ' +
      (intraday
        ? 'Intraday including unrealized highs. Logged P&L only estimates remaining room. Check Control Center.'
        : 'End of day.') +
      ' Touching the minimum balance fails the account.',
    eod
      ? 'Daily limit $' +
        row[3] +
        ' including open P&L and commissions. Trading stops for the day. Below starting balance, the account fails.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
export function guide(a, ref) {
  const link = (id, title) =>
    '<a href="https://takeprofittraderhelp.zendesk.com/hc/en-us/articles/' +
    id +
    '" target="_blank" rel="noopener noreferrer">' +
    title +
    ' ↗</a>';
  const days = new Map();
  for (const x of db.pnl)
    if (String(x.acct) === String(a.id) && x.phase === 'eval' && !a.previousPhaseEntries?.includes(x.id))
      days.set(x.date, (days.get(x.date) || 0) + Math.round((x.amt ?? x.pnl ?? 0) * 100));
  const best = Math.max(0, ...days.values()),
    net = [...days.values()].reduce((sum, x) => sum + x, 0);
  const need = Math.max(a.target * 100 || 0, best * 2 + 1);
  const progress =
    a.stage === 'eval' && days.size
      ? '<p>' +
        days.size +
        ' logged days · Best day ' +
        fmt(best / 100) +
        ' · Remaining for target and consistency ' +
        fmt(Math.max(0, need - net) / 100) +
        '</p>'
      : '';
  return (
    progress +
    '<p>' +
    terms(a, ref) +
    '</p><details><summary>TPT rules</summary>Approved futures only. Flat by 4:55 PM ET / 3:55 PM CT or earlier product close. No opposing positions across accounts or correlated products. Unlimited Tests, five active funded accounts and ten Test activations per rolling 30 days. ' +
    (a.stage === 'eval'
      ? ''
      : 'Trade at least one round trip per calendar month. Avoid price limits. No positions or working orders within one minute either side of prohibited FOMC, NFP and CPI releases. PRO requires manual trading. ') +
    '<p>' +
    [
      [15169070804125, 'Targets'],
      [15169066911133, 'Contracts'],
      [15170265979165, 'Drawdown'],
      [15170316538013, 'Consistency'],
      [15170347090461, 'Hours'],
      [15172695563933, 'Accounts'],
      [15171769361053, 'PRO'],
      [15172219527581, 'Withdrawals'],
      [15172006753821, 'PRO+'],
      [15171929948829, 'Live split'],
    ]
      .map((x) => link(...x))
      .join(' · ') +
    '</p></details>'
  );
}
