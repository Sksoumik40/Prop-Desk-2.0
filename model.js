export const types = {
  accts: ['Accounts', 'layers'],
  pnl: ['Trading P&L', 'chart-candlestick'],
  payouts: ['Payouts', 'banknote'],
  money: ['Trading costs', 'credit-card'],
  personal: ['Withdrawals', 'wallet'],
  optx: ['Legacy archive', 'activity'],
  journal: ['Journal', 'notebook-pen'],
  debts: ['Payoff balances', 'landmark'],
};
export const keys = Object.keys(types);
export const stages = { eval: 'Evaluation', funded: 'Funded', live: 'Live', failed: 'Closed' };
export const kinds = {
  buy: 'Evaluation',
  sub: 'Subscription',
  activation: 'Activation',
  reset: 'Reset',
  data: 'Market data',
  other: 'Other',
};
export const cats = {
  cc: 'Credit card',
  bills: 'Bills',
  rent: 'Rent',
  india: 'Sent to India',
  loans: 'Loans',
  saru: 'Family expenses',
  other: 'Other',
};
export const demo = new URLSearchParams(location.search).get('demo') === '1';
export const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function day(n = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
}
export const today = day();
export const fmt = (n) => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const total = (rows) => rows.reduce((n, x) => n + Math.round(100 * (x.amt ?? x.pnl ?? 0)), 0) / 100;
export const received = (r) => !r.status || r.status === 'received';
export const active = (r) => r.stage !== 'failed';
export const count = (d) => keys.reduce((n, k) => n + d[k].length, 0);
export const cash = (d) => [
  ...d.payouts.filter(received),
  ...[...d.money, ...d.personal].map((x) => ({ ...x, amt: -x.amt })),
];
export const paid = (d) => Math.max(0, Math.min(d.total, (d.base || 0) + total(d.log || [])));
export const blank = () => Object.fromEntries([...keys.map((k) => [k, []]), ['settings', { goal: 10000 }]]);
export const listIds = (d) => new Set(d.accts.map((a) => String(a.id)));
export function loose(d) {
  const ids = listIds(d);
  return [...d.money, ...d.payouts, ...d.pnl, ...d.journal].filter((x) => x.acct && !ids.has(String(x.acct)))
    .length;
}
export function validate(data) {
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (obj(data) && !Object.hasOwn(data, 'optx')) data = { ...data, optx: [] };
  if (!obj(data) || !obj(data.settings) || !keys.every((k) => Array.isArray(data[k])))
    throw Error('Select a complete Prop Desk backup with all eight record lists and settings.');
  for (const k of keys) {
    const ids = new Set();
    for (const r of data[k]) {
      const bad = () => {
        throw Error('Check ' + types[k][0] + '. There is a missing or invalid field or a repeated record ID.');
      };
      if (
        !obj(r) ||
        !(Number.isSafeInteger(r.id) || (typeof r.id === 'string' && r.id.length)) ||
        ids.has(String(r.id))
      )
        bad();
      ids.add(String(r.id));
      if (
        typeof r.date !== 'string' ||
        (r.date && (!/^\d{4}-\d\d-\d\d$/.test(r.date) || isNaN(Date.parse(r.date))))
      )
        bad();
      if (
        k === 'payouts' &&
        r.requestedAmount != null &&
        (!Number.isFinite(r.requestedAmount) ||
          r.requestedAmount <= 0 ||
          !Number.isFinite(r.splitPercent) ||
          r.splitPercent < 0 ||
          r.splitPercent > 100 ||
          splitNet(r.requestedAmount, r.splitPercent) !== r.amt)
      )
        bad();
      if (k === 'accts') {
        if (
          typeof r.name !== 'string' ||
          !Object.hasOwn(stages, r.stage) ||
          (r.history && !Array.isArray(r.history))
        )
          bad();
      } else if (k === 'debts') {
        if (
          !Number.isFinite(r.total) ||
          !Array.isArray(r.log) ||
          r.log.some((x) => !obj(x) || !Number.isFinite(x.amt))
        )
          bad();
      } else if (!Number.isFinite(k === 'journal' ? r.pnl : r.amt)) bad();
    }
  }
  return Object.fromEntries([...keys, 'settings'].map((k) => [k, data[k]]));
}
export function combine(local, remote) {
  let conflicts = 0,
    added = 0;
  let next = structuredClone(local);
  for (let k of keys) {
    const have = new Map(local[k].map((x) => [String(x.id), x]));
    for (const r of remote[k]) {
      const current = have.get(String(r.id));
      if (!current) {
        next[k].push(r);
        added++;
      } else if (!same(current, r)) conflicts++;
    }
  }
  if (!count(local)) next.settings = remote.settings;
  return { next, conflicts, added };
}
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
    return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k]))
  );
}
function sample() {
  let d = blank(),
    seed = 6917;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const firms = ['Apex Trader Funding', 'Topstep', 'Lucid Trading', 'Tradeify'];
  let uid = 1;
  for (let i = 0; i < 15; i++) {
    const stage = i < 3 ? 'live' : i < 8 ? 'funded' : i < 12 ? 'eval' : 'failed',
      date = day(202 - i * 5),
      firm = firms[i % 4],
      size = ['50K', '100K', '150K'][i % 3];
    d.accts.push({
      id: uid++,
      name:
        [
          'Aurora',
          'Atlas',
          'Orion',
          'Vega',
          'Delta',
          'Sierra',
          'Solstice',
          'Onyx',
          'Halo',
          'Polaris',
          'Meridian',
          'Aspen',
          'Opal',
          'Terra',
          'Lumen',
        ][i] +
        ' ' +
        size,
      stage,
      firm,
      type: ['Performance', 'Trading Combine', 'LucidPro', 'Growth'][i % 4],
      size,
      date,
      passed: i < 8,
      passedDate: i < 8 ? day(184 - i * 4) : '',
      blownDate: i >= 12 ? day(88 - i) : '',
      dd: [2000, 3000, 4500][i % 3],
      target: [3000, 6000, 9000][i % 3],
      cons: 40,
      history: [{ date, text: 'Purchased evaluation' }],
    });
  }
  function linked(k, i, t, amt, extra = {}) {
    const { id, firm, type, size } = d.accts[i];
    d[k].push({ id: uid++, acct: String(id), firm, type, size, date: day(t), amt, note: '', ...extra });
  }
  for (let i = 0; i < 15; i++) linked('money', i, 202 - i * 5, 149, { kind: 'buy' });
  for (let t = 150; t >= 0; t--) {
    if (t % 3 === 0) linked('payouts', t % 8, t, Math.floor(rnd() * 1220 + 475) + 0.25, { status: 'received' });
    if (t % 5 === 2) linked('money', t % 11, t, Math.floor(55 + rnd() * 280), { kind: 'sub' });
    if (t % 6 === 1)
      d.personal.push({ id: uid++, date: day(t), cat: 'bills', amt: Math.floor(rnd() * 550 + 155) });
    if (t < 45)
      for (let i = 0; i < 12; i++)
        if (rnd() > 0.45) linked('pnl', i, t, Math.floor(rnd() * 740 - 277), { phase: d.accts[i].stage });
  }
  linked('payouts', 1, 1, 1875, { status: 'requested' });
  d.journal = [
    {
      id: uid++,
      date: day(1),
      pnl: 0,
      note: 'Waited for the opening range to settle before entering.',
      firm: 'Topstep',
    },
  ];
  d.debts = [
    {
      id: uid++,
      name: 'Car loan',
      total: 16500,
      base: 6300,
      log: [{ id: uid++, date: day(12), amt: 640 }],
      rate: 4,
      minPay: 340,
      date: day(149),
    },
  ];
  return d;
}
const store = demo ? sessionStorage : localStorage;
const key = demo ? 'nocturne_sample' : 'nocturne_desk';
function read() {
  const text = store.getItem(key);
  if (text) return validate(JSON.parse(text));
  if (demo) return sample();
  const d = blank();
  for (let k of [...keys, 'settings']) {
    const raw = store.getItem('pd_' + k);
    if (raw) d[k] = JSON.parse(raw);
  }
  return validate(d);
}
export let db = read();
let previous = store.getItem(key);
const past = [],
  future = [];
export function snapshots() {
  try {
    return JSON.parse(store.getItem(key + '_copies') || '[]');
  } catch {
    return [];
  }
}
export function save(data, restore = false, move = false) {
  const next = validate(data);
  if (store.getItem(key) !== previous) throw Error('This desk changed in another tab. Reload before saving.');
  const text = JSON.stringify(next);
  if (restore && count(db)) store.setItem(key + '_safety', JSON.stringify(db));
  if (count(db)) {
    let copies = [{ when: Date.now(), data: db }, ...snapshots()].slice(0, 5);
    while (copies.length)
      try {
        store.setItem(key + '_copies', JSON.stringify(copies));
        break;
      } catch {
        copies.pop();
      }
  }
  try {
    store.setItem(key, text);
  } catch (err) {
    store.removeItem(key + '_copies');
    store.setItem(key, text);
  }
  previous = text;
  if (restore) {
    past.length = 0;
    future.length = 0;
  } else if (!move) {
    past.push(db);
    if (past.length > 10) past.shift();
    future.length = 0;
  }
  db = next;
}
export const prior = () => JSON.parse(store.getItem(key + '_safety') || 'null');
export function undo(reverse = false) {
  const [from, to] = reverse ? [future, past] : [past, future];
  if (!from.length) throw Error('No further changes in this session.');
  const old = db;
  save(from.at(-1), false, true);
  from.pop();
  to.push(old);
}
export function splitNet(gross, percent) {
  return Math.round((Math.round(gross * 100) * Math.round(percent * 100)) / 10000) / 100;
}
export function deductions(a, stage = a.stage) {
  return db.payouts.filter(
    (x) =>
      String(x.acct) === String(a.id) &&
      x.debitStage === stage &&
      x.requestedAmount > 0 &&
      !a.previousPayouts?.includes(x.id),
  );
}
export function series(rows, range = 90) {
  let m = new Map();
  for (let r of rows) if (r.date) m.set(r.date, (m.get(r.date) || 0) + Math.round(100 * (r.amt ?? r.pnl)));
  let dates = [...m.keys()].sort();
  let start = range ? day(range - 1) : dates[0] || day(29);
  const initial = total(rows.filter((x) => !x.date || x.date < start));
  let cents = Math.round(initial * 100),
    value = initial,
    points = [{ date: start, value }];
  for (let date of dates)
    if (date >= start) {
      cents += m.get(date);
      value = cents / 100;
      points.push({ value, date });
    }
  if (points.at(-1).date < today) points.push({ date: today, value });
  return points;
}
export function risk(a) {
  const phase = db.pnl.filter(
    (x) =>
      String(x.acct) === String(a.id) &&
      x.phase === a.stage &&
      !(Array.isArray(a.previousPhaseEntries) && a.previousPhaseEntries.includes(x.id)) &&
      (a.stage !== 'eval' || !a.s2 || x.date >= a.s2),
  );
  const dd = Math.abs(a.dd || 0),
    cap = { static: null, eod0: 0, eod100: 100, eodfree: Infinity };
  const auto =
    a.stage === 'eval' &&
    (/^FTMO Futures$/i.test(a.firm) || (a.firm === 'MyFundedFutures' && a.type === 'Rapid EOD'))
      ? 'eod0'
      : (a.type === 'LucidMaxx' && a.stage !== 'eval') || /^Miami/.test(a.type)
        ? 'static'
        : ['Topstep', 'Alpha Futures', 'Take Profit Trader'].includes(a.firm)
          ? 'eod0'
          : ['Tradeify', 'Lucid Trading', 'MyFundedFutures'].includes(a.firm)
            ? 'eod100'
            : 'static';
  const rule = Object.hasOwn(cap, a.ddRule) ? a.ddRule : auto,
    debits = deductions(a),
    withdrawn = total(debits.map((x) => ({ amt: x.requestedAmount }))),
    balance = total(phase) - withdrawn,
    high = Math.max(
      0,
      ...series([...phase, ...debits.map((x) => ({ date: x.date, amt: -x.requestedAmount }))], 0).map(
        (p) => p.value,
      ),
    ),
    floor = cap[rule] == null ? -dd : Math.min(high - dd, cap[rule]);
  return {
    value: total(phase),
    balance,
    withdrawn,
    floor,
    headroom: balance - floor + (a.stage === 'eval' && Number.isFinite(a.bufferOffset) ? a.bufferOffset : 0),
    rule,
  };
}

// Only received net payouts enter retained cash.
export function financialSummary(d = db) {
  const payouts = total(d.payouts.filter(received));
  const costs = total(d.money);
  const withdrawals = total(d.personal);
  return {
    payouts,
    costs,
    withdrawals,
    propProfit: Math.round((payouts - costs) * 100) / 100,
    retainedCash: Math.round((payouts - costs - withdrawals) * 100) / 100,

    payoffRemaining: total(d.debts.map((r) => ({ amt: r.total - paid(r) }))),
  };
}

export function combined() {
  return db.pnl.filter((x) => ['funded', 'live'].includes(x.phase));
}
