import { accountCard } from './reports.js?v=split1';
import { badge, rules } from './firms.js?v=split1';
import {
  db,
  combined,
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
} from './model.js?v=split1';
import { $, all, icon, btn, e, date, tool, modal } from './ui.js';
export const flows = keys.filter((k) => k !== 'optx' && k !== 'journal' && k !== 'accts' && k !== 'debts');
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
  })[k];
export const recordName = (k, r) =>
  account(r)?.name || r.sym || (r.acct ? 'Missing account link' : r.firm) || detailName(k, r) || types[k][0];
export const entries = () => flows.flatMap((k) => db[k].map((r, i) => ({ k, r, i }))).sort(bydate);
function identity(a) {
  return `${badge(a.firm)}<span class="pair"><b>${e(a.name)}</b><small>${e([a.firm, a.type, a.size].filter(Boolean).join(' · '))}</small></span>`;
}
function accountRow(a) {
  const R = risk(a),
    net = total(cash(db).filter((r) => linked(r, a)));
  return `<button class="row acct" data-do="detail:${db.accts.indexOf(a)}">
 <span class="who">${identity(a)}</span><span class="stage ${a.stage}">${phaseName(a)}</span>
 <span class="pair"><small>Phase balance</small>${active(a) ? fmt(R.balance) : '—'}</span>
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
      [
        'Funded & live P&L',
        fmt(total(open.filter((a) => a.stage !== 'eval').map((a) => ({ amt: risk(a).value })))),
      ],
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
    `${rules(a)}<p>${badge(a.firm)}${e([a.firm, a.type, a.size, phaseName(a)].join(' · '))}</p>
 ${summary([
   ['Received', fmt(total(profits))],
   ['Costs', fmt(total(costs))],
   ['Phase P&L', active(a) ? fmt(R.value) : '—'],
   ['Phase balance', active(a) ? fmt(R.balance) : '—'],
   ['Gross deducted', fmt(R.withdrawn)],
   ['Cushion', active(a) && a.dd ? fmt(R.headroom) : '—'],
 ])}
 <div class="inline">${btn('new:pnl:' + i, 'Log P&L', 'plus', 'gold')}${['live', 'funded'].includes(a.stage) ? btn('new:payouts:' + i, 'Payout', 'banknote', 'outline') : ''}${btn('edit:accts:' + i, 'Edit', 'pencil', 'outline')}</div>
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
  accountCard(a);
}
export const pair = (l, v) => `<div class="pairline"><span>${e(l)}</span><b>${e(v)}</b></div>`;
function transaction({ k, r, i }) {
  const n = (r.amt ?? r.pnl) * (k === 'money' || k === 'personal' ? -1 : 1);
  return `<button class="row txn" data-do="edit:${k}:${i}">
 <span class="who">${badge(account(r)?.firm || r.firm) || icon(types[k][1], 19)}<span class="pair"><b>${e(recordName(k, r))}</b><small>${e(types[k][0])} · ${e(detailName(k, r))}${k === 'payouts' && r.requestedAmount ? ' · ' + fmt(r.requestedAmount) + ' × ' + e(r.splitPercent) + '%' : ''}</small></span></span>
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
      btn(o.category && o.category !== 'all' ? 'new:' + o.category : 'add', 'Log transaction', 'plus', 'outline'),
    ) +
    `<div class="filters">${search()}${select('category', 'Category', { all: 'All activity', ...Object.fromEntries(keys.filter((k) => k !== 'optx' && k !== 'journal' && k !== 'accts' && k !== 'debts').map((k) => [k, types[k][0]])) }, o.category)}<input type="date" id="onDate" aria-label="Filter day" value="${e(o.date || '')}">${btn('ledger', 'Clear', 'x')}</div><div id="scope"></div><div id="results"></div>`;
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
      `<span>${cat === 'debts' ? db.debts.length : matched.length} entries ${cat !== 'all' && cat !== 'debts' ? ' · ' + fmt(total(matched.filter(({ k, r }) => (k !== 'payouts' || received(r)) && (k !== 'pnl' || ['funded', 'live'].includes(r.phase))).map((x) => x.r))) + (cat === 'pnl' ? ' funded & live' : cat === 'payouts' ? ' received' : '') : ''}</span>${cat === 'all' ? btn('liabilities', 'Payoff balances', 'landmark') : btn('new:' + cat, 'Add entry', 'plus')}`;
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

  const days = combined(),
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

      ['Trading days', daily.size],
      ['Average daily P&L', daily.size ? fmt(total(days) / daily.size) : '—'],
      ['Best trading day', daily.size ? fmt(Math.max(...daily.values())) : '—'],
      ['Worst trading day', daily.size ? fmt(Math.min(...daily.values())) : '—'],
    ]) +
    `<div class="analysis"><div><h3>Monthly cash curve</h3><p>Running net after costs and withdrawals. Select a candle to review its month.</p>
 ${controls}<div class="candles">${data.map(({ m, start, end, low, high }) => `<button data-do="month:${m}" style="--a:${y(low)}%;--b:${y(high) - y(low)}%;--c:${y(Math.min(start, end))}%;--d:${Math.abs(y(end) - y(start))}%;--col:${end >= start ? 'var(--green)' : 'var(--red)'}" title="${m} · ${fmt(end - start)}"><i></i><span>${m ? date(m + '-01').split(' ')[0] : '—'}</span></button>`).join('') || empty()}</div></div>
 <div><h3>Monthly goal</h3><div class="goalNumber">${goal ? Math.round((got / goal) * 100) + '%' : '—'}</div><p>${fmt(got)} received ${goal ? 'of ' + fmt(goal) : 'this month'}</p><meter value="${got}" max="${goal || 1}"></meter>${pair('Pending payouts', fmt(total(db.payouts.filter((x) => !received(x))))) + pair('Total payoff balance', fmt(db.debts.filter((x) => x.cardBalance).reduce((n, r) => n + r.total - paid(r), 0)))}</div></div>
 <h3>Net return by firm</h3>${byFirm.map((r) => `<div class="row firm"><b>${badge(r.name)}${e(r.name)}</b><span>${fmt(r.out)} received</span><span>${fmt(r.cost)} spent</span><b class="${tone(r.out - r.cost)}">${fmt(r.out - r.cost)}</b></div>`).join('') || empty()}`;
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
  const rows = entries().filter((x) => x.r.date.startsWith(m) && ['personal', 'money', 'payouts'].includes(x.k));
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
};
const labels = {
  evals: 'Evaluations',
  funded: 'Funded accounts',
  live: 'Live accounts',
  money: 'Money spent',
  payouts: 'Payouts',
  withdrawals: 'Withdrawals',
  vault: 'Payoff vault',
};
function board() {
  const column = (stage, archive = false) => {
    const rows = db.accts.filter((a) => a.stage === stage);
    const failed = stage === 'failed';
    if (failed)
      rows.sort(
        (a, b) =>
          String(b.blownDate || '').localeCompare(String(a.blownDate || '')) ||
          (b.closedAt || 0) - (a.closedAt || 0),
      );
    const content =
      (failed && !archive ? rows.slice(0, 8) : rows)
        .map((a) => {
          const i = db.accts.indexOf(a);
          return `<article class="${failed ? '' : a.dd && risk(a).headroom < a.dd * 0.2 ? 'atRisk' : stage === 'eval' && a.target && risk(a).value >= a.target * 0.9 ? 'nearGoal' : ''}" draggable="${stage !== 'failed'}" data-card="${i}"><button data-do="detail:${i}">${identity(a)}</button>${btn('edit:accts:' + i, 'Edit', 'pencil')}<div class="boardFacts">${failed ? e(a.reason || 'Cause not set') + ' · ' + e(a.blownDate || '') : e(stages[stage]) + ' balance ' + fmt(risk(a).balance)}${stage === 'eval' ? btn('promote:' + i, 'Fund', 'arrow-right') : ''}${stage === 'funded' ? btn('promote:' + i, 'Go live', 'arrow-right') : ''}${failed ? '' : btn('failAccount:' + i, 'Fail', 'x')}</div></article>`;
        })
        .join('') || '<p>No accounts</p>';
    const head = e(stages[stage]) + ' · ' + rows.length;
    if (failed && !archive)
      return `<section data-lane="failed"><h3>Failed · ${rows.length}</h3>${content}<button class="older">${rows.length > 8 ? '+' + (rows.length - 8) + ' older · ' : ''}View all closed ↓</button></section>`;
    return archive
      ? `<details id="archive"><summary>${head}</summary><div>${content}</div></details>`
      : `<section data-lane="${stage}"><h3>${head}</h3>${content}</section>`;
  };
  $('#main').innerHTML =
    title('Account lifecycle', 'Board', btn('new:accts', 'New account', 'plus', 'outline')) +
    '<p class="boardHelp">Drag an evaluation to Funded or a funded account to Live. Each new phase starts at $0 P&L. Drop any active account into Failed to close it. Edit its closure reason anytime.</p><div class="compact">' +
    ['eval', 'funded', 'live', 'failed'].map((s) => column(s)).join('') +
    column('failed', true) +
    '</div>';
  const board = $('.compact');
  board.querySelector('.older').onclick = () => {
    const a = board.querySelector('#archive');
    a.open = true;
    a.scrollIntoView({ block: 'start' });
  };
  let source;
  board.ondragstart = (ev) => {
    source = ev.target.closest('[data-card]');
    if (!source || source.draggable === false) {
      source = null;
      return;
    }
    ev.dataTransfer.setData('text/plain', source.dataset.card);
    ev.dataTransfer.effectAllowed = 'move';
  };
  const target = (ev) => {
    const lane = ev.target.closest('[data-lane]');
    if (!source || !lane || source.draggable === false) return;
    if (lane.dataset.lane === 'failed') return lane;
    const allowed = { eval: 'funded', funded: 'live' };
    if (allowed[db.accts[source.dataset.card].stage] === lane.dataset.lane) return lane;
  };
  board.ondragover = (ev) => {
    const lane = target(ev);
    if (lane) {
      ev.preventDefault();
      lane.classList.add('drop');
    }
  };
  board.ondragleave = (ev) => ev.target.closest('[data-lane]')?.classList.remove('drop');
  board.ondrop = (ev) => {
    if (!target(ev)) return;
    ev.preventDefault();
    source
      .querySelector(target(ev).dataset.lane === 'failed' ? '[data-do^=failAccount]' : '[data-do^=promote]')
      .click();
    source = null;
  };
  board.ondragend = () => {
    source = null;
    board.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop'));
  };
}
function vault() {
  const cards = db.debts.filter((r) => r.cardBalance === true);
  const rows = cards
    .map(
      (r) =>
        `<button class="row debt" data-do="debt:${db.debts.indexOf(r)}"><span>${e(r.name)}</span><meter value="${paid(r)}" max="${r.total || 1}"></meter><b>${fmt(r.total - paid(r))} left</b>${icon('arrow-up-right')}</button>`,
    )
    .join('');
  $('#main').innerHTML =
    title('Personal cards', 'Payoff Vault', btn('new:debts', 'Add card balance', 'plus', 'gold')) +
    summary([
      ['Outstanding', fmt(cards.reduce((s, r) => s + r.total - paid(r), 0))],
      ['Cards', cards.length],
      ['Minimums due', fmt(cards.reduce((s, r) => s + (paid(r) < r.total ? r.minPay || 0 : 0), 0))],
    ]) +
    '<p>Use a nickname only. Record payments here separately from withdrawals.</p>' +
    (rows || empty('Add your first card balance to begin.')) +
    (cards.length < db.debts.length
      ? '<details><summary>Previous balances · excluded from card totals</summary>' +
        db.debts
          .map((r, i) =>
            r.cardBalance
              ? ''
              : btn('debt:' + i, r.name + ' · ' + fmt(r.total - paid(r)), 'arrow-up-right', 'outline'),
          )
          .join('') +
        '</details>'
      : '');
}
function coach() {
  const { pnl, accts, money, payouts, personal, debts } = db;
  const p = payouts.filter(received),
    gross = total(p) - total(money),
    left = gross - total(personal);
  const by = (rows, f) => {
    const m = new Map();
    for (const r of rows) m.set(f(r), (m.get(f(r)) || 0) + Math.round(r.amt * 100) / 100);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const days = by(combined(), (r) => r.date),
    win = days.filter((x) => x[1] > 0),
    loss = days.filter((x) => x[1] < 0);
  const firms = by([...p, ...money.map((x) => ({ ...x, amt: -x.amt }))], (x) => x.firm || 'Other');
  const resets = money.filter((r) => r.kind === 'reset');
  const open = accts
    .filter(active)
    .filter((a) => a.dd)
    .sort((a, b) => risk(a).headroom - risk(b).headroom);
  const pass = accts.filter((a) => a.passed).length,
    fail = accts.filter((a) => a.stage === 'failed' && !a.passed).length;
  const insight = (heading, body, tip, page) =>
    `<section><button data-do="${page}">${heading} ↗</button><p>${page === 'accounts' ? badge(open[0]?.firm) : ''}${page === 'payouts' && firms.length ? 'Highest net ' + badge(firms[0][0]) + e(pair(firms[0])) + ' · Lowest ' + badge(firms.at(-1)[0]) + e(pair(firms.at(-1))) : e(body)}</p><small>${e(tip)}</small></section>`;
  const pair = (x) => (x ? x[0] + ' (' + fmt(x[1]) + ')' : '—');
  const spend = by(personal, (r) => cats[r.cat] || r.cat || 'Other');
  const cards = debts.filter((x) => x.cardBalance && paid(x) < x.total).sort((a, b) => b.rate - a.rate);
  const avg = (xs) => (xs.length ? fmt(xs.reduce((s, x) => s + x[1], 0) / xs.length) : '—');
  const phase = ['funded', 'live']
    .map((s) => stages[s] + ' ' + fmt(total(pnl.filter((x) => x.phase === s))))
    .join(' · ');
  $('#main').innerHTML =
    title('Local analysis · all records', 'Trading Coach') +
    summary([
      ['Prop profit', fmt(gross)],
      ['After withdrawals', fmt(left)],
      ['Funded & live days', days.length],
      ['Positive days', days.length ? Math.round((100 * win.length) / days.length) + '%' : '—'],
    ]) +
    '<div class="reviews">' +
    insight(
      'Cash discipline',
      fmt(total(p)) +
        ' received, ' +
        fmt(total(money)) +
        ' spent and ' +
        fmt(total(personal)) +
        ' withdrawn. Largest withdrawal category: ' +
        pair(spend[0]) +
        '.',
      left < 0
        ? 'Withdrawals and costs exceed receipts. Review the gap before another withdrawal.'
        : gross > 0
          ? 'You kept ' + ((100 * left) / gross).toFixed(1) + '% of prop profit after withdrawals.'
          : 'Track received payouts separately from pending amounts.',
      'withdrawals',
    ) +
    insight(
      'Daily performance',
      'Average positive day ' + avg(win) + ' · Average loss ' + avg(loss) + '. ' + phase,
      loss.length
        ? 'Review ' +
            pair(loss.at(-1)) +
            ' before sizing your next session. Multiple accounts can share a trading day.'
        : 'No losing day logged. Confirm the sample includes losses.',
      'performance',
    ) +
    insight(
      'Evaluation discipline',
      pass +
        ' passed · ' +
        fail +
        ' closed without a pass · ' +
        accts.filter((a) => a.stage === 'funded').length +
        ' currently funded. ' +
        resets.length +
        ' resets cost ' +
        fmt(total(resets)) +
        '.',
      pass
        ? 'Total recorded trading costs per pass: ' +
            fmt(total(money) / pass) +
            '. Compare this with actual payouts before buying another evaluation.'
        : 'Set a reset budget before starting the next account.',
      'evals',
    ) +
    insight(
      'Firm returns',
      'Highest net: ' + pair(firms[0]) + '. Lowest: ' + pair(firms.at(-1)) + '.',
      firms.at(-1)?.[1] < 0
        ? 'Review fees at the lowest-return firm before renewing. New accounts may still be awaiting payouts.'
        : 'Compare received cash against fees at each firm.',
      'payouts',
    ) +
    insight(
      'Risk first',
      open.length
        ? 'Smallest estimated cushion: ' + open[0].name + ' · ' + fmt(risk(open[0]).headroom)
        : 'No active limits recorded.',
      open.length && risk(open[0]).headroom < open[0].dd * 0.25
        ? 'Less than a quarter of the limit remains. Check firm rules before trading again.'
        : 'Confirm end-of-day estimates against the firm dashboard.',
      'accounts',
    ) +
    insight(
      'Payout pipeline',
      p.length + ' received · ' + fmt(total(payouts.filter((x) => !received(x)))) + ' pending or requested.',
      'Only count settled payouts when planning withdrawals.',
      'payouts',
    ) +
    insight(
      'Card review',
      cards.length +
        ' open card balances · ' +
        fmt(cards.reduce((s, x) => s + x.total - paid(x), 0)) +
        ' remaining.',
      cards[0]?.rate
        ? 'After minimums, review the highest APR first: ' + cards[0].name + '.'
        : 'Add APR and minimum payments for a payoff comparison.',
      'vault',
    ) +
    '</div>';
}
function market() {
  const symbols = [
    ['CME_MINI:NQ1!', 'Nasdaq'],
    ['CME_MINI:ES1!', 'S&P 500'],
    ['COMEX:GC1!', 'Gold'],
  ];
  $('#main').innerHTML =
    title('TradingView · quotes may be delayed', 'Market') +
    `<div class="inline">${symbols.map(([s, n], i) => `<button class="outline" data-symbol="${i}">${n}</button>`).join('')}<a id="chartLink" target="_blank" rel="noopener noreferrer">Open futures ↗</a></div><iframe class="marketFrame" title="Futures chart" referrerpolicy="no-referrer"></iframe><p>Embedded OANDA index and spot charts are indicative. Futures prices differ. Use Open futures for the selected contract.</p><h3>Economic calendar</h3><a target="_blank" rel="noopener noreferrer" href="https://www.tradingview.com/economic-calendar/">Open calendar ↗</a><iframe title="Economic calendar" class="marketFrame" src="https://www.tradingview-widget.com/embed-widget/events/?locale=en#%7B%22colorTheme%22%3A%22dark%22%2C%22width%22%3A%22100%25%22%2C%22height%22%3A%22100%25%22%2C%22currencyFilter%22%3A%22USD%22%7D"></iframe>`;
  function show(i) {
    const symbol = encodeURIComponent(symbols[i][0]);
    $('#chartLink').textContent = 'Open ' + ['NQ', 'ES', 'GC'][i] + ' futures ↗';
    $('#chartLink').href = 'https://www.tradingview.com/chart/?symbol=' + symbol;
    $('.marketFrame').src =
      'https://www.tradingview.com/widgetembed/?symbol=' +
      encodeURIComponent(['OANDA:NAS100USD', 'OANDA:SPX500USD', 'OANDA:XAUUSD'][i]) +
      '&interval=D&theme=dark&timezone=America%2FNew_York&locale=en&hideideas=1';
    document.querySelectorAll('[data-symbol]').forEach((b, j) => b.classList.toggle('gold', i === j));
  }
  document.querySelectorAll('[data-symbol]').forEach((b, i) => (b.onclick = () => show(i)));
  show(0);
}
export function workspace(page, options = {}) {
  $('#main').innerHTML = '';
  if (page === 'vault') return vault();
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
    '<input type="search" id="look" placeholder="Accounts, firms, notes…" autofocus><div id="hits"></div>',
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
