import {
  db,
  types,
  keys,
  active,
  stages,
  kinds,
  cats,
  fmt,
  day,
  today,
  total,
  cash,
  received,
  series,
  risk,
  paid,
} from './model.js';
import { $, all, icon, btn, e, date, tool, modal } from './ui.js';
export const flows = keys.filter((k) => k !== 'accts' && k !== 'debts');
export const account = (r) => db.accts.find((x) => String(x.id) === String(r.acct));
export const linked = (r, a) => String(r.acct) === String(a.id);
const title = (tag, words, actions = '') =>
  `<section class="pageTitle"><div><div class="kicker"><i></i>${tag}</div><h1>${words}</h1></div>${actions}</section>`;
const summary = (items) =>
  `<section class="summary">${items.map(([n, v, t]) => `<div><span>${e(n)}</span><strong class="${t || ''}">${e(v)}</strong></div>`).join('')}</section>`;
const tone = (n) => (n < 0 ? 'red' : n > 0 ? 'green' : '');
const empty = (t = 'No entries match this view.') => `<p class="empty">${e(t)}</p>`;
const search = () =>
  `<label class="search">${icon('search', 16)}<input type="search" id="query" aria-label="Filter records" placeholder="Search records"></label>`;
const select = (id, label, values, selected = '') =>
  `<select id="${id}" aria-label="${label}">${Object.entries(values)
    .map(([k, v]) => `<option value="${e(k)}" ${selected === k ? 'selected' : ''}>${e(v)}</option>`)
    .join('')}</select>`;
const bydate = (a, b) => b.r.date.localeCompare(a.r.date);
const phaseName = (a) =>
  a.stage === 'failed' ? (a.passed ? 'Closed after pass' : 'Closed in eval') : stages[a.stage];
const detailName = (k, r) =>
  ({
    money: kinds[r.kind] || r.kind,
    payouts: r.status || 'received',
    personal: cats[r.cat] || r.cat,
    pnl: stages[r.phase],
    journal: 'Journal',
    optx: r.broker,
  })[k];
export const recordName = (k, r) =>
  account(r)?.name || r.sym || (r.acct ? 'Missing account link' : r.firm) || detailName(k, r) || types[k][0];
export const entries = () => flows.flatMap((k) => db[k].map((r, i) => ({ k, r, i }))).sort(bydate);
function identity(a) {
  return `<span class="monogram">${e((a.firm || a.name || 'PD').slice(0, 2).toUpperCase())}</span><span class="pair"><b>${e(a.name)}</b><small>${e([a.firm, a.type, a.size].filter(Boolean).join(' · '))}</small></span>`;
}
function accountRow(a) {
  const R = risk(a),
    net = total(cash(db).filter((r) => linked(r, a)));
  return `<button class="row acct" data-do="detail:${db.accts.indexOf(a)}">
 <span class="who">${identity(a)}</span><span class="stage ${a.stage}">${phaseName(a)}</span>
 <span class="pair"><small>Phase P&L</small>${active(a) ? fmt(R.value) : '—'}</span>
 <span class="pair"><small>Loss cushion</small>${active(a) && a.dd ? fmt(R.headroom) : '—'}</span>
 <span class="pair"><small>Cash net</small><b class="${tone(net)}">${fmt(net)}</b></span>${icon('arrow-up-right', 16)}</button>`;
}
function accounts(o) {
  const open = db.accts.filter(active),
    passed = db.accts.filter((a) => a.passed).length,
    finished = passed + db.accts.filter((a) => a.stage === 'failed' && !a.passed).length;
  const firms = [...new Set(db.accts.map((a) => a.firm).filter(Boolean))];
  $('#main').innerHTML =
    title('Trading book', o.title || 'Accounts', btn('new:accts', 'New account', 'plus', 'outline')) +
    summary([
      ['Active accounts', open.length],
      ['Phase P&L', fmt(total(open.map((a) => ({ amt: risk(a).value }))))],
      ['Ever passed', passed],
      ['Pass rate', finished ? Math.round((100 * passed) / finished) + '%' : '—'],
    ]) +
    `<div class="filters">${search()}${select('phase', 'Phase', { all: 'All phases', active: 'Active', ...stages }, o.phase || 'active')}${select('firm', 'Firm', { '': 'All firms', ...Object.fromEntries(firms.map((x) => [x, x])) })}${select('sort', 'Sort', { new: 'Newest first', risk: 'Least cushion', pl: 'Highest P&L' })}</div><div id="results"></div>`;
  function draw() {
    const phase = $('#phase').value,
      q = $('#query').value.toLowerCase();
    const rows = db.accts.filter(
      (a) =>
        (phase === 'all' || (phase === 'active' ? active(a) : a.stage === phase)) &&
        (!$('#firm').value || a.firm === $('#firm').value) &&
        [a.name, a.firm, a.type, a.size].join(' ').toLowerCase().includes(q),
    );
    const sort = $('#sort').value;
    rows.sort((a, b) =>
      sort === 'new'
        ? b.date.localeCompare(a.date)
        : sort === 'risk'
          ? risk(a).headroom - risk(b).headroom
          : risk(b).value - risk(a).value,
    );
    $('#results').innerHTML =
      rows.map(accountRow).join('') || empty('No accounts in this view. Change the phase or add an account.');
  }
  $('.filters').oninput = draw;
  draw();
}
export function detail(i) {
  const a = db.accts[i],
    R = risk(a),
    related = entries().filter(({ r }) => linked(r, a));
  const profits = related.filter(({ k, r }) => k === 'payouts' && received(r)).map((x) => x.r);
  const costs = related.filter(({ k }) => k === 'money').map((x) => x.r);
  modal(
    a.name,
    `<p>${e([a.firm, a.type, a.size, phaseName(a)].join(' · '))}</p>
 ${summary([
   ['Received', fmt(total(profits))],
   ['Costs', fmt(total(costs))],
   ['Phase P&L', active(a) ? fmt(R.value) : '—'],
   ['Cushion', active(a) && a.dd ? fmt(R.headroom) : '—'],
 ])}
 <div class="inline">${btn('new:pnl:' + i, 'Log P&L', 'plus', 'gold')}${btn('new:payouts:' + i, 'Payout', 'banknote', 'outline')}${btn('edit:accts:' + i, 'Edit', 'pencil', 'outline')}</div>
 <h3>Account path</h3>
 ${[
   ['Opened', a.date],
   ['Passed', a.passedDate],
   ['Step two', a.s2],
   ['Closed', a.blownDate],
   ['Reason', a.reason],
   ['Target', a.target && fmt(a.target)],
   ['Consistency', a.cons && a.cons + '%'],
   ['Drawdown', a.dd && fmt(a.dd)],
   ['Floor', active(a) && a.dd && fmt(R.floor)],
 ]
   .filter(([, v]) => v)
   .map(([l, v]) => pair(l, v))
   .join('')}
 ${(a.history || []).map((h) => `<p class="history">${e(h?.date)} · ${e(h?.text)}</p>`).join('')}
 <h3>Linked entries</h3>${related.map(transaction).join('') || empty()}`,
  );
}
export const pair = (l, v) => `<div class="pairline"><span>${e(l)}</span><b>${e(v)}</b></div>`;
function transaction({ k, r, i }) {
  const n = (r.amt ?? r.pnl) * (k === 'money' || k === 'personal' ? -1 : 1);
  return `<button class="row txn" data-do="edit:${k}:${i}">
 <span class="who">${icon(types[k][1], 19)}<span class="pair"><b>${e(recordName(k, r))}</b><small>${e(types[k][0])} · ${e(detailName(k, r))}</small></span></span>
 <span class="description">${e(r.note || r.firm || '')}</span>
 <span class="when">${date(r.date, true)}</span><b class="amount ${k === 'payouts' && !received(r) ? 'pending' : tone(n)}">${fmt(n)}</b>${icon('pencil', 15)}</button>`;
}
function debts() {
  return (
    db.debts
      .map(
        (r, i) =>
          `<button class="row debt" data-do="debt:${i}"><span class="pair"><b>${e(r.name)}</b><small>${fmt(paid(r))} paid of ${fmt(r.total)}</small></span><meter value="${paid(r)}" max="${r.total || 1}"></meter><b>${fmt(r.total - paid(r))} left</b>${icon('arrow-up-right')}</button>`,
      )
      .join('') || empty('Add a payoff balance to start tracking payments.')
  );
}
export function debt(i) {
  const r = db.debts[i];
  modal(
    r.name,
    `<div class="kicker">Remaining</div><h2>${fmt(r.total - paid(r))}</h2>
 ${pair('Opening balance', fmt(r.total)) + pair('Previously paid', fmt(r.base || 0)) + pair('APR', (r.rate || 0) + '%') + pair('Minimum payment', fmt(r.minPay || 0))}
 <p>${e(r.note)}</p><div class="inline">${btn('pay:' + i, 'Log payment', 'plus', 'gold') + btn('edit:debts:' + i, 'Edit balance', 'pencil', 'outline')}</div>
 <h3>Payments</h3>${r.log.map((p, j) => `<button class="row" data-do="pay:${i}:${j}">${date(p.date, true)} ${p.adj ? 'Adjustment' : 'Payment'} <b>${fmt(p.amt)}</b> ${icon('pencil')}</button>`).join('') || empty()}`,
  );
}
function ledger(o) {
  $('#main').innerHTML =
    title(
      'Transaction history',
      o.title || 'Ledger',
      btn(
        o.category && o.category !== 'all' ? 'new:' + o.category : 'add',
        'Log transaction',
        'plus',
        'outline',
      ),
    ) +
    `<div class="filters">${search()}${select('category', 'Category', { all: 'All activity', ...Object.fromEntries(keys.filter((k) => k !== 'accts').map((k) => [k, types[k][0]])) }, o.category)}<input type="date" id="onDate" aria-label="Filter day" value="${e(o.date || '')}">${btn('ledger', 'Clear', 'x')}</div><div id="scope"></div><div id="results"></div>`;
  const allRows = entries();
  function draw() {
    const cat = $('#category').value,
      q = $('#query').value.toLowerCase(),
      d = $('#onDate').value;
    const matched = allRows.filter(
      ({ r, k }) =>
        (cat === 'all' || cat === k) &&
        (!d || r.date === d) &&
        [recordName(k, r), r.note, r.firm, r.broker, detailName(k, r), types[k][0]]
          .join(' ')
          .toLowerCase()
          .includes(q),
    );
    $('#onDate').hidden = $('#query').parentNode.hidden = cat === 'debts';
    $('#scope').innerHTML =
      `<span>${cat === 'debts' ? db.debts.length : matched.length} entries ${cat !== 'all' && cat !== 'debts' ? ' · ' + fmt(total(matched.filter(({ k, r }) => k !== 'payouts' || received(r)).map((x) => x.r))) + (cat === 'payouts' ? ' received' : '') : ''}</span>${cat === 'all' ? btn('liabilities', 'Payoff balances', 'landmark') : btn('new:' + cat, 'Add entry', 'plus')}`;
    $('#results').innerHTML = cat === 'debts' ? debts() : matched.map(transaction).join('') || empty();
  }
  $('.filters').oninput = draw;
  draw();
}
function analytics({ startDate, endDate } = {}) {
  const events = cash(db).sort((a, b) => a.date.localeCompare(b.date));
  const first = events[0]?.date,
    last = events.at(-1)?.date;
  const start = !startDate || startDate < first ? first : startDate > last ? last : startDate;
  const end = !endDate || endDate > last ? last : endDate < first ? first : endDate;
  const controls = events.length
    ? `<div class="period" id="monthlyWindow"><input aria-label="Candle start" type="date" value="${e(start)}"><input aria-label="Candle end" type="date" value="${e(end)}"><button title="All dates">↺</button></div>`
    : '';

  const days = db.pnl,
    profits = db.payouts.filter(received),
    income = total(profits),
    spent = total(db.money),
    months = new Map();
  const net = total(cash(db));
  let running = 0;
  for (const r of events.filter((r) => r.date >= start && r.date <= end)) {
    const m = r.date.slice(0, 7),
      c = months.get(m) || { m, start: running, low: running, high: running };
    running += r.amt;
    c.end = running;
    c.high = Math.max(c.high, running);
    c.low = Math.min(c.low, running);
    months.set(m, c);
  }
  const data = Array.from(months.values()),
    lo = Math.min(0, ...data.map((x) => x.low)),
    hi = Math.max(1, ...data.map((x) => x.high)),
    y = (v) => (100 * (v - lo)) / (hi - lo);
  const grouped = new Map();
  for (const r of [...profits, ...db.money]) {
    const name = r.firm || 'Other',
      item = grouped.get(name) || { name, out: 0, cost: 0 };
    item[profits.includes(r) ? 'out' : 'cost'] += r.amt;
    grouped.set(name, item);
  }
  const byFirm = [...grouped.values()].sort((a, b) => b.out - b.cost - (a.out - a.cost));
  const daily = new Map();
  for (const r of days) daily.set(r.date, (daily.get(r.date) || 0) + (r.amt ?? r.pnl));
  const goal = Number(db.settings.goal || 0),
    got = total(profits.filter((r) => r.date.startsWith(today.slice(0, 7))));
  const wins = [...daily.values()].filter((v) => v > 0).length;
  $('#main').innerHTML =
    title('Performance review', 'Performance', btn('goal', 'Monthly goal', 'goal', 'outline')) +
    summary([
      ['True net profit', fmt(net)],
      ['Before withdrawals', fmt(income - spent)],
      ['Profitable days', daily.size ? Math.round((100 * wins) / daily.size) + '%' : '—'],
      ['Options · separate', fmt(total(db.optx))],
      ['Trading days', daily.size],
      ['Average daily P&L', daily.size ? fmt(total(days) / daily.size) : '—'],
      ['Best trading day', daily.size ? fmt(Math.max(...daily.values())) : '—'],
      ['Worst trading day', daily.size ? fmt(Math.min(...daily.values())) : '—'],
    ]) +
    `<div class="analysis"><div><h3>Monthly cash curve</h3><p>Running net after costs and withdrawals. Select a candle to review its month.</p>
 ${controls}<div class="candles">${data.map(({ m, start, end, low, high }) => `<button data-do="month:${m}" style="--a:${y(low)}%;--b:${y(high) - y(low)}%;--c:${y(Math.min(start, end))}%;--d:${Math.abs(y(end) - y(start))}%;--col:${end >= start ? 'var(--green)' : 'var(--red)'}" title="${m} · ${fmt(end - start)}"><i></i><span>${m ? date(m + '-01').split(' ')[0] : '—'}</span></button>`).join('') || empty()}</div></div>
 <div><h3>Monthly goal</h3><div class="goalNumber">${goal ? Math.round((got / goal) * 100) + '%' : '—'}</div><p>${fmt(got)} received ${goal ? 'of ' + fmt(goal) : 'this month'}</p><meter value="${got}" max="${goal || 1}"></meter>${pair('Pending payouts', fmt(total(db.payouts.filter((x) => !received(x))))) + pair('Total payoff balance', fmt(db.debts.reduce((n, r) => n + r.total - paid(r), 0)))}</div></div>
 <h3>Net return by firm</h3>${byFirm.map((r) => `<div class="row firm"><b>${e(r.name)}</b><span>${fmt(r.out)} received</span><span>${fmt(r.cost)} spent</span><b class="${tone(r.out - r.cost)}">${fmt(r.out - r.cost)}</b></div>`).join('') || empty()}`;
  const panel = $('#monthlyWindow');
  if (panel) {
    const [a, b] = panel.querySelectorAll('input');
    const update = (options) => {
      const back = $('#main [data-do="performance"],#main [data-do="analytics"]');
      analytics(options);
      if (back) $('#main').prepend(back);
    };
    panel.onchange = (ev) => {
      if (a.value && b.value && a.value > b.value) (ev.target === a ? b : a).value = ev.target.value;
      update({ startDate: a.value, endDate: b.value });
    };
    panel.querySelector('button').onclick = () => update({});
  }
}
export function month(m) {
  const rows = entries().filter(
    (x) => x.r.date.startsWith(m) && ['personal', 'money', 'payouts'].includes(x.k),
  );
  modal(
    m,
    `<h3>Cash movement · ${fmt(total(cash(db).filter((x) => x.date.startsWith(m))))}</h3>${rows.map(transaction).join('')}`,
  );
}
// Dedicated routes share the original editors and database schema.
const phasePages = { evals: 'eval', funded: 'funded', live: 'live' };
const moneyPages = {
  money: 'money',
  payouts: 'payouts',
  withdrawals: 'personal',
  vault: 'debts',
  options: 'optx',
};
const labels = {
  evals: 'Evaluations',
  funded: 'Funded accounts',
  live: 'Live accounts',
  money: 'Money spent',
  payouts: 'Payouts',
  withdrawals: 'Withdrawals',
  vault: 'Payoff vault',
  options: 'Options',
};
function board() {
  $('#main').innerHTML =
    title('Account lifecycle', 'Board', btn('new:accts', 'New account', 'plus', 'outline')) +
    `<div class="analysis" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${Object.entries(
      stages,
    )
      .map(([stage, label]) => {
        const rows = db.accts.filter((a) => a.stage === stage);
        return `<section><h3>${e(label)} · ${rows.length}</h3>${rows.map((a) => `<div class="pairline"><span>${identity(a)}</span>${btn('detail:' + db.accts.indexOf(a), 'Open', 'arrow-up-right')}</div><div class="inline">${btn('edit:accts:' + db.accts.indexOf(a), 'Edit phase', 'pencil')}</div>`).join('') || empty('No accounts in this phase.')}</section>`;
      })
      .join('')}</div>`;
}
function coach() {
  const daily = new Map();
  for (const r of db.pnl) daily.set(r.date, (daily.get(r.date) || 0) + r.amt);
  const values = [...daily.values()],
    wins = values.filter((v) => v > 0),
    losses = values.filter((v) => v < 0);
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const open = db.accts
    .filter(active)
    .filter((a) => a.dd)
    .sort((a, b) => risk(a).headroom - risk(b).headroom);
  $('#main').innerHTML =
    title('Trading discipline', 'Trading coach', btn('new:journal', 'Journal entry', 'plus', 'outline')) +
    summary([
      ['Logged trading days', values.length],
      ['Average winning day', fmt(avg(wins))],
      ['Average losing day', fmt(avg(losses))],
      ['Worst logged day', values.length ? fmt(Math.min(...values)) : '—'],
    ]) +
    `<div class="analysis"><section><h3>Pre-session review</h3><p>Define your maximum loss, position size and stop before entering. Avoid increasing risk to recover losses.</p><h3>Account cushions</h3>${open.map((a) => pair(a.name, fmt(risk(a).headroom))).join('') || empty('No active accounts with drawdown limits.')}</section><section><h3>Journal</h3><p>Review your decisions and execution, not just the result. These observations are calculated locally, not generated by an AI service.</p>${
      entries()
        .filter((x) => x.k === 'journal')
        .map(transaction)
        .join('') || empty('No journal entries yet.')
    }</section></div>`;
}
function market() {
  $('#main').innerHTML =
    title('Market workspace', 'Market') +
    `<div class="analysis"><section><h3>Futures watchlist</h3><p>Open an external chart for current market information. Live quotes are not connected to this desk.</p>${[
      ['NQ', 'Nasdaq futures'],
      ['GC', 'Gold futures'],
      ['ES', 'S&P 500 futures'],
    ]
      .map(
        ([sym, name]) =>
          `<div class="pairline"><span>${name}</span><a href="https://www.tradingview.com/symbols/${sym}1!/" target="_blank" rel="noopener noreferrer">${sym} chart ↗</a></div>`,
      )
      .join(
        '',
      )}</section><section><h3>Economic calendar</h3><p>Check scheduled releases before trading.</p><a href="https://www.tradingview.com/economic-calendar/" target="_blank" rel="noopener noreferrer">Open economic calendar ↗</a></section></div>`;
}
export function workspace(page, options = {}) {
  $('#main').innerHTML = '';
  if (Object.hasOwn(phasePages, page))
    return accounts({ ...options, phase: phasePages[page], title: labels[page] });
  if (Object.hasOwn(moneyPages, page))
    return ledger({ ...options, category: moneyPages[page], title: labels[page] });
  const render = { accounts, ledger, analytics, performance: analytics, board, coach, market }[page];
  if (render) return render(options);
  $('#main').innerHTML = title('Workspace', 'Page unavailable') + empty('Select another section.');
}
export function find() {
  modal(
    'Search desk',
    '<input type="search" id="look" placeholder="Accounts, firms, notes, options…" autofocus><div id="hits"></div>',
  );
  function show() {
    let q = $('#look').value.toLowerCase();
    $('#hits').innerHTML =
      db.accts
        .filter((a) => [a.firm, a.name, a.type].join(' ').toLowerCase().includes(q))
        .map((a) => `<button class="row" data-do="detail:${db.accts.indexOf(a)}">${identity(a)}</button>`)
        .join('') +
        entries()
          .filter(({ k, r }) =>
            [recordName(k, r), r.note, r.firm, types[k][0]].join(' ').toLowerCase().includes(q),
          )
          .map(transaction)
          .join('') || empty();
  }
  $('#look').oninput = show;
  show();
}
