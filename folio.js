import {cashSheet,daySheet,fuel} from './terminal.js?v=1'
import {remember,track,linkCharts} from './chart-tools.js?v=1'
import { links } from './intelligence.js?v=prop2';
let serial = 0;
import { badge, rules } from './firms.js?v=prop2';
import { risk, combined } from './model.js?v=prop2';
import { db, fmt, total, cash, received, paid, active, day, demo, kinds } from './model.js?v=prop2';
import { e, btn } from './ui.js';
const sum = (r) => r.amt ?? r.pnl ?? 0;
function group(rows, field = 'date', value = sum) {
  const m = new Map();
  for (const row of rows) {
    const name = typeof field === 'function' ? field(row) : row[field];
    m.set(name, Math.round(((m.get(name) || 0) + value(row)) * 100) / 100);
  }
  return [...m];
}
const daily = (rows) => group(rows).sort(([a], [b]) => a.localeCompare(b));
const rangeMap = new Map(),
  positions = new Map();
let masked = false,
  metric = 'Cash curve';
const money = (v) => (masked ? '••••' : fmt(v));
function period(key, rows, domain = rows) {
  if (key === 'perf1') domain = [...combined(), ...db.pnl.filter((x) => x.phase === 'eval')];
  if (key === 'splits') domain = db.payouts.filter((x) => received(x) || x.requestedAmount > 0);
  const dates = domain
    .map((r) => r.date)
    .filter(Boolean)
    .sort();
  const [from, to] = rangeMap.get(key) || [];
  const clamp = (d) => (d < dates[0] ? dates[0] : d > dates.at(-1) ? dates.at(-1) : d);
  const a = clamp(from || dates[0]),
    b = clamp(to || dates.at(-1));
  const controls = dates.length
    ? `<div class="period" data-key="${key}" data-last="${dates.at(-1)}"><input aria-label="Start date" type="date" value="${e(a)}"> – <input aria-label="End date" type="date" value="${e(b)}"><button data-reset title="All dates">↺</button></div>`
    : '';
  return [remember(rows.filter((r) => r.date >= a && r.date <= b),rows,a,b), controls];
}
function plot(rows, small = false, timeline) {
  const map = new Map(daily(rows));
  const series = rows.length && timeline ? timeline.map((d) => [d, map.get(d) || 0]) : [...map];

  if (!series.length) return '<span class="quiet">No entries in range</span>';
  let v = 0;
  const vals = series.map(([, x]) => (v += x));
  const lo = Math.min(0, ...vals),
    hi = Math.max(0, ...vals),
    peak = Math.max(1, ...series.map(([, x]) => Math.abs(x)));
  const first = Date.parse(series[0][0]),
    span = Date.parse(series.at(-1)[0]) - first;
  const points = vals.map((n, i) => [
    10 +
      580 *
        (span > 0 ? (Date.parse(series[i][0]) - first + 86400000) / (span + 86400000) : (i + 1) / vals.length),
    12 + (202 * (hi - n)) / (hi - lo || 1),
  ]);
  const line = [[10, 12 + (202 * hi) / (hi - lo || 1)], ...points].join(' ');
  const id = 'fade' + serial++,
    zero = 12 + (202 * hi) / (hi - lo || 1);
  return `<svg class="trend" ${track(rows,series,masked)} viewBox="0 0 600 285" preserveAspectRatio="none" role="img" aria-label="Cumulative results"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset=".46" stop-color="currentColor" stop-opacity=".11"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="${line} 590,214 10,214" fill="url(#${id})"/><line x1="10" x2="590" y1="${zero}" y2="${zero}" stroke="currentColor" opacity=".36" stroke-dasharray="4 6"/><polyline pathLength="1" style="stroke-dasharray:1;animation:drawLine .9s ease-out" points="${line}" fill="none" stroke="currentColor" stroke-width="${small ? 1.6 : 2.4}" vector-effect="non-scaling-stroke"/>${points
    .map(([x, y], i) => {
      const [date, n] = series[i],
        h = (Math.abs(n) / peak) * 48;
      return `<g data-tip="${e(date)} · ${money(n)} · Running ${money(vals[i])}">${small ? '' : `<rect x="${x - Math.min(5.5, 150 / vals.length)}" y="${278 - h}" width="${Math.min(11, 300 / vals.length)}" height="${h}" fill="${n < 0 ? '#ce8888' : 'currentColor'}" opacity=".34"/>`}<circle cx="${x}" cy="${y}" r="${i === vals.length - 1 ? 5 : 2}" fill="currentColor"/></g>`;
    })
    .join('')}</svg>`;
}
const calendars=new Map()
function calendar(rows, key) {
  calendars.set(key,rows)
  const intensity=Math.max(1,...daily(rows).map(([,v])=>Math.abs(v)))
  const map = new Map(daily(rows)),
    months = [...map.keys()].map((d) => d.slice(0, 7));
  let month = rangeMap.get('month' + key) || months.at(-1) || day().slice(0, 7);
  if (month < months[0] || month > months.at(-1)) month = months.at(-1);
  const [y, m] = month.split('-').map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  const dashboard = key.startsWith('home');
  const payouts = new Set(key.startsWith('options') ? [] : db.payouts.filter(received).map((x) => x.date));
  let cells = [...'MTWTFSS'].map((s) => '<span>' + s + '</span>').join('');
  if (dashboard) cells += '<span class="weekHead">Week</span>';
  const summaries = [];
  let cents = 0, active = false;
  for (let i = 1; i <= days; i++) {
    const d = month + '-' + String(i).padStart(2, '0');
    const v = map.get(d);
    if (v != null) {
      cents += Math.round(v * 100);
      active = true;
    }
    cells += `<button data-date="${e(d)}" style="--heat:${v&&!masked?(.06+.27*Math.sqrt(Math.abs(v)/intensity)).toFixed(3):0};${i === 1 ? 'grid-column:' + (offset + 1) : ''}" title="${payouts.has(d) ? 'Payout received' : ''}" data-paid="${payouts.has(d)}" class="${v == null ? '' : v < 0 ? 'down' : 'up'}">${i}<small>${v == null ? '' : money(v)}</small></button>`;
    if ((offset + i) % 7 === 0 || i === days) {
      if (dashboard) cells += `<span class="weekNet ${active ? cents < 0 ? 'down' : 'up' : ''}"><small>${active ? money(cents / 100) : '—'}</small></span>`;
      if (!dashboard && active) summaries.push('W' + Math.ceil((offset + i) / 7) + ' ' + money(cents / 100));
      cents = 0;
      active = false;
    }
  }
  return `<div class="fc"><input aria-label="Calendar month" type="month" data-month="${key}" value="${e(month)}"><div class="${dashboard ? 'weeklyGrid' : ''}">${cells}</div><span class="weekTotals">${key.startsWith('options') ? '' : '◆ Receipt · '}${dashboard ? 'Week totals cover visible dates only' : summaries.join(' · ')}</span></div>`;
}
function sheets(page) {
  const a = db.accts,
    p = db.payouts.filter(received),
    m = db.money,
    w = db.personal,
    l = db.pnl,
    c = cash(db),
    profit = cash({ ...db, personal: [] });
  const list = [];
  function add(title, content, tag = '') {
    list.push({ title, content, tag });
  }
  const big = (s, v, h = '') =>
    `<div class="big"><small>${e(s)}</small><strong>${e(v)}</strong><span>${e(h)}</span></div>`;
  const split = (x, y) => '<div class="fsplit">' + x + '<div class="focus">' + y + '</div></div>';
  function bars(title, sub, value, rows, format = money, range = '') {
    const max = Math.max(1, ...rows.map((r) => Math.abs(r[1])));
    add(
      title,
      split(
        big(
          sub,
          value,
          rows.length > 1
            ? 'Highest ' +
                format(Math.max(...rows.map((x) => x[1]))) +
                ' · Lowest ' +
                format(Math.min(...rows.map((x) => x[1])))
            : '',
        ),
        range +
          '<div class="ranks">' +
          (rows
            .map(
              ([name, v, firm]) =>
                `<div><span>${badge(firm || name, !firm)}${e(name)}</span><b>${e(format(v))}</b><i style="width:${(100 * Math.abs(v)) / max}%;background:${v < 0 ? '#c58d8d' : 'currentColor'}"></i></div>`,
            )
            .join('') || 'No records yet') +
          '</div>',
      ),
    );
  }
  function trend(title, sub, data, cal = false) {
    const key = page + title,
      [r, controls] = period(
        page === 'payouts'
          ? 'paidTrend'
          : page === 'evals'
            ? 'evalsprogress'
            : page === 'performance' && !cal
              ? 'perf' + (title === 'Prop profit' ? 0 : 1)
              : key,
        data,
      );
    const dates = daily(r);
    const graph =
      controls +
      plot(r) +
      '<div class="scaleNote">Cumulative · Daily bars <span>' +
      dates.length +
      ' days · ' +
      (dates.length ? 'Best ' + money(Math.max(...dates.map((x) => x[1]))) : '—') +
      '</span></div>';
    add(
      title,
      cal
        ? '<div class="duo"><div class="focus">' +
            big(sub, money(total(r))) +
            graph +
            '</div>' +
            calendar(r, key) +
            '</div>'
        : split(
            big(
              sub,
              money(total(r)),
              dates.length ? 'Average per active day ' + money(total(r) / dates.length) : '',
            ),
            graph,
          ),
    );
  }
  function breakdown(title, data, field, sub = 'Total') {
    const [r, controls] = period(
      page === 'payouts'
        ? list.length === 1
          ? 'paidTrend'
          : 'splits'
        : page === 'performance'
          ? 'perf' + (field === 'firm' ? 0 : 1)
          : page + list.length,
      data,
    );
    bars(title, sub, money(total(r)), group(r, field), money, controls);
  }
  const counts = (title, rows) =>
    bars(
      title,
      'Accounts',
      rows.length,
      group(rows, 'firm', () => 1),
      String,
    );
  const recent = (title, rows) => breakdown(title, rows, 'date', 'Daily total · range');
  if (page === 'home') {
    const domain = [...c, ...db.optx];
    const [options] = period('cash', db.optx, domain);
    const [r, ctrl] = period('cash', c, domain);
    const timeline = daily(r).map(([d]) => d);
    let running = 0,
      peakCash = 0;
    for (const [, v] of daily(r)) {
      running += v;
      peakCash = Math.max(peakCash, running);
    }
    const watch = a
      .filter((x) => active(x) && x.dd)
      .map((x) => [x, risk(x)])
      .sort((l, r) => l[1].headroom - r[1].headroom)[0];
    const sub = timeline.length ? timeline[0] + '  →  ' + timeline.at(-1) : 'No entries';

    const cards = [
      ['Payouts', p],
      ['Trading costs', m],
      ['Withdrawals', w],
      ['Before withdrawals', profit],
      ['Options P&L', db.optx],
    ]
      .map(([name, data], i) => {
        const [part, controls] = period('cash', data, domain);
        const now = new Date(),
          last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const byMonth = (d) =>
          total(
            data.filter((x) =>
              x.date.startsWith(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')),
            ),
          );
        const diff = byMonth(now) - byMonth(last);
        return `<div><button title="Current vs previous month · ${money(diff)}" data-do="${['payouts', 'money', 'withdrawals', 'performance', 'options'][i]}">${name}${masked ? '' : diff > 0 ? ' ↗' : diff < 0 ? ' ↘' : ''}</button>${controls}<strong>${money(total(part))}</strong>${plot(part, true, data === db.optx ? undefined : timeline)}</div>`;
      })
      .join('');
    add(
      'The Portfolio',
      split(
        big('True net profit', money(total(r)), sub)
          .replace('</strong>', `</strong><span class="withOptions">Net including options <b>${money(total([...r, ...options]))}</b></span>`)
          .replace(
          '</div>',
          watch && !masked
            ? `<button class="watchBar" data-do="detail:${a.indexOf(watch[0])}">Cushion · ${e(watch[0].name)} · ${money(watch[1].headroom)}<i style="width:${Math.min(100, Math.max(0, (watch[1].headroom / watch[0].dd) * 100))}%"></i></button></div>`
            : '</div>',
        ),
        ctrl +
          plot(r, false, timeline) +
          '<div class="scaleNote">Net cash · Daily bars <span>' +
          (r.length ? 'Peak ' + money(peakCash) : '') +
          '</span></div>',
      ) +
        '<div class="mini">' +
        cards +
        '</div>',
      'cover',
    );
    const streams = {
      'Cash curve': c,
      'Trading P&L': combined(),

      Payouts: p,
      'Trading costs': m,
      Withdrawals: w,
    };
    trend(
      metric,
      metric === 'Cash curve' ? 'After withdrawals' : metric === 'Trading P&L' ? 'Funded · Live' : metric,
      streams[metric],
      true,
    );
    list.at(-1).content = list.at(-1).content.replace(
      '<div class="focus">',
      '<div class="focus"><select aria-label="Calendar data" id="stream">' +
        Object.keys(streams)
          .map((key) => '<option ' + (key === metric ? 'selected' : '') + '>' + key + '</option>')
          .join('') +
        '</select>',
    );
    breakdown('Monthly cash flow', c, (x) => x.date.slice(0, 7), 'Net cash after withdrawals');
  } else if (page === 'options') {
    trend('Options P&L', 'Realized net', db.optx, true);
    list[0].content = list[0].content.replace('<div class="focus">', '<div class="focus">' +
      btn('new:optx', 'Log options P&L', 'plus', 'outline'));
  } else if (page === 'accounts') {
    counts('Active accounts', a.filter(active));
    counts('All accounts', a);
  } else if (['evals', 'live', 'funded'].includes(page)) {
    const stage = page === 'evals' ? 'eval' : page,
      rows = a.filter((x) => x.stage === stage),
      entries = l.filter((x) => x.phase === stage);
    if (stage === 'eval' && rows.length) add('Drawdown remaining', gauges(rows), 'gauges');
    else if (!rows.length) counts(stage + ' accounts', rows);
    if (rows.length) {
      const [part, controls] = period(page + 'progress', entries);
      bars(
        'Account progress',
        'Active accounts · P&L',
        rows.length,
        rows.map((x) => [
          x.name,
          total(part.filter((r) => String(r.acct) === String(x.id) && !x.previousPhaseEntries?.includes?.(r.id))),
          x.firm,
        ]),
        money,
        controls,
      );
    }
    trend('Trading history', stage + ' P&L', entries);
  } else if (page === 'money') {
    trend('Trading costs', 'Expenses', m);
    breakdown('Spending by firm', m, 'firm');
  } else if (page === 'payouts' || page === 'withdrawals') {
    const payout = page === 'payouts',
      rows = payout ? p : w;
    trend(payout ? 'Payouts received' : 'Withdrawals', payout ? 'Received' : 'Personal', rows);
    breakdown(payout ? 'Monthly payouts' : 'Monthly withdrawals', rows, (x) => x.date.slice(0, 7));
    if (payout) {
      breakdown('Payouts by firm', p, 'firm');
      const [part, filters] = period(
        'splits',
        db.payouts.filter((x) => x.requestedAmount > 0),
      );
      const gross = (x) => x.requestedAmount;
      if (db.payouts.some((x) => x.requestedAmount > 0))
        bars(
          'Payout splits',
          'Total requested',
          money(group(part, () => 1, gross)[0]?.[1] || 0),
          [
            ['Received', total(part.filter(received))],
            ['Awaiting receipt', total(part.filter((x) => !received(x)))],
            ['Firm share', total(part.map((x) => ({ amt: gross(x) - x.amt })))],
            ['Account deductions', total(part.filter((x) => x.debitStage).map((x) => ({ amt: gross(x) })))],
          ],
          money,
          filters,
        );
    }
  } else if (page === 'performance' || page === 'analytics') {
    const propOnly = profit;
    trend('Prop profit', 'Before withdrawals', propOnly);
    breakdown('Results by phase', combined(), 'phase');
    const evalOnly = l.filter((x) => x.phase === 'eval');
    if (evalOnly.length) trend('Evaluation review', 'Simulated · excluded from P&L', evalOnly);
    trend('Trading calendar', 'Funded · live', combined(), true);
    breakdown('Net by firm', propOnly, 'firm');
  }
  const hints = {
    home: [
      ['Active accounts', a.filter(active).length],
      ['Evaluations', a.filter((x) => x.stage === 'eval').length],
      ['Funded', a.filter((x) => x.stage === 'funded').length],
      ['Live', a.filter((x) => x.stage === 'live').length],
    ],
    accounts: [
      ['Ever passed', a.filter((x) => x.passed).length],
      ['Closed', a.filter((x) => !active(x)).length],
      ['Firms', new Set(a.map((x) => x.firm)).size],
    ],
    money: [
      ['Purchases', money(total(m.filter((x) => x.kind === 'buy')))],
      ['Resets', money(total(m.filter((x) => x.kind === 'reset')))],
      ['Entries', m.length],
    ],
    payouts: [
      ['Received', p.length],
      ['Pending', money(total(db.payouts.filter((x) => !received(x))))],
      ['Average', p.length ? money(total(p) / p.length) : '—'],
    ],
    withdrawals: [
      ['Entries', w.length],
      ['Average', w.length ? money(total(w) / w.length) : '—'],
      ['Retained', money(total(c))],
    ],
  };
  const stage = page === 'evals' ? 'eval' : page;
  const phase = l.filter((x) => x.phase === stage);
  const info =
    hints[page] ||
    (['eval', 'funded', 'live'].includes(stage)
      ? [
          ['Active', a.filter((x) => x.stage === stage).length],
          ['Entries', phase.length],
          ['Phase total', money(total(phase))],
        ]
      : [
          ['Trading days', daily(combined()).length],
          ['Positive days', daily(combined()).filter((x) => x[1] > 0).length],
          ['Funded + live', money(total(combined()))],
        ]);
  for (const item of list)
    if (!item.tag && !item.content.includes('class="duo"'))
      item.content +=
        '<div class="facts"><small>All time</small>' +
        info.map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>').join('') +
        '</div>';
  function pair(i, j, title) {
    const second = list.splice(j, 1)[0],
      first = list[i];
    if (['Profit by firm', 'Payout history'].includes(title))
      second.content = second.content.replace('class="big"', 'class="big duplicate"');
    const pane = (x) =>
      '<section><h3>' + x.title + '</h3>' + x.content.split('<div class="facts">')[0] + '</section>';
    list[i] = { title, content: '<div class="twin">' + pane(first) + pane(second) + '</div>', tag: 'paired' };
  }
  if (page === 'performance' || page === 'analytics') {
    pair(0, list.length - 1, 'Profit by firm');
    if (list.length === 4) pair(1, 2, 'Phase review');
  }
  if (page === 'evals' && list.length === 3) pair(1, 2, 'Evaluation results');
  if (page === 'payouts') {
    if (list.length === 4) pair(2, 3, 'Distribution');
    pair(0, 1, 'Payout history');
  }
  const groups = {
    home: [[], [], ['recap']],
    accounts: [['health', 'heat'], ['returns']],
    evals: [['sim'], ['health']],
    funded: [['ready', 'sim'], ['rolling']],
    live: [['ready', 'sim'], ['rolling']],
    performance: [['returns'], ['sim'], ['rolling']],
    withdrawals: [[], ['allocation', 'plan']],
    money: [[], ['returns']],
    payouts: [['ready'], ['returns']],
  };
  list.forEach((x, i) => {
    const keys = groups[page]?.[i];
    if (keys?.length) x.content += links(keys);
  });
  return list;
}
function storyGroup(i, count) {
  return Math.min(Math.floor(i / 2), Math.max(0, Math.floor(count / 2) - 1));
}
function graphic(panel) {
  const line = panel.querySelector('.focus .trend polyline');
  if (line && line.getBoundingClientRect().width) return [line];
  return [...panel.querySelectorAll('.gauge:not(.turned) .dial .arc, .ranks i')].filter((el) => {
    const arc = el.matches('.arc');
    if (arc && !(parseFloat(el.getAttribute('stroke-dasharray')) > 0)) return false;
    const r = el.getBoundingClientRect(),
      box = el.closest('.gaugegrid,.ranks').getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
  });
}
function trace(el, inverse) {
  const svg = el instanceof SVGGeometryElement;
  const box = el.getBoundingClientRect();
  const matrix = svg ? inverse.multiply(el.getScreenCTM()) : inverse;
  const length = svg
    ? el.getTotalLength() * (el.matches('.arc') ? parseFloat(el.getAttribute('stroke-dasharray')) / 100 : 1)
    : box.width;
  const path = Array.from({ length: 201 }, (_, i) => {
    const x = (length * i) / 200;
    return (svg ? el.getPointAtLength(x) : new DOMPoint(box.left + x, box.top + box.height / 2)).matrixTransform(
      matrix,
    );
  });
  const style = getComputedStyle(el);
  return {
    path,
    color: svg ? style.stroke : style.backgroundColor,
    width: svg
      ? parseFloat(style.strokeWidth) * (el.matches('.arc') ? Math.hypot(matrix.a, matrix.b) : 1)
      : box.height,
  };
}
export function mount(page, label) {
  const main = document.querySelector('#main');
  document.body.classList.add('reading');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let cards,
    panels,
    deck,
    step,
    index = positions.get(page) || 0,
    frame,
    points,
    flight,
    moving,
    scrolling,
    pos = index;
  function render() {
    stop();
    pos = index;
    cards = sheets(page);
    pos = index = Math.min(index, cards.length - 1);
    main.innerHTML = `<div id="book"><div id="deck"><header><span>${demo ? 'DEMO · ' : ''}${e(label)}</span>${page === 'home' ? btn('data', 'Data & backups', 'database') : btn('manage', 'Open workspace', 'arrow-up-right')}</header>
 ${cards.map(({ title, content, tag }, i) => `<section class="leaf ${tag}" data-story-group="${storyGroup(i, cards.length)}"><h2>${title}</h2>${content}</section>`).join('')}
 <footer><div>${cards.map((x, i) => `<button data-jump="${i}" aria-label="${x.title}"></button>`).join('')}</div><button id="explore"></button><span></span></footer></div></div>`;
    deck = main.querySelector('#deck');
    panels = [...deck.querySelectorAll('.leaf')];
    linkCharts(deck,page)
    points = panels.map(graphic);
    moving = null;
    deck.insertAdjacentHTML(
      'beforeend',
      '<svg class="flight" aria-hidden="true"><polyline fill="none" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>',
    );
    flight = deck.querySelector('.flight polyline');
    for (const panel of panels) {
      const period = panel.querySelector('.period');
      if (period)
        period.insertAdjacentHTML(
          'afterend',
          '<div class="quick">' +
            ['7D', '30D', '90D', 'YTD', 'All']
              .map((x) => '<button data-span="' + x + '">' + x + '</button>')
              .join('') +
            '</div>',
        );
    }

    if (page === 'home') {
      const amount=deck.querySelector('.cover .big strong')
      if(!masked){
        amount.setAttribute('role','button')
        amount.tabIndex=0
        amount.title='Net profit breakdown and timeline'
        amount.onclick=()=>cashSheet(rangeMap.get('cash'))
        amount.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();amount.click()}}
      }
      const toggle=document.createElement('button')
      toggle.className='focusDesk'
      toggle.textContent=document.body.classList.contains('deepFocus')?'Exit focus':'Focus'
      deck.querySelector('header span').after(toggle)
      const split = deck.querySelector('.cover .fsplit');
      const flip = document.createElement('button');
      flip.className = 'flipDesk';
      flip.textContent = '⇄ Swap sides';
      const reverse = localStorage.getItem('pd.flip') === 'yes';
      split.classList.toggle('reverseDesk', reverse);
      flip.onclick = () => {
        localStorage.setItem('pd.flip', split.classList.toggle('reverseDesk') ? 'yes' : 'no');
        measure();
      };
      deck.querySelector('header span').after(flip);
    }
    if (page === 'home') {
      const brief = document.createElement('button');
      brief.dataset.do = 'brief';
      brief.textContent = 'Briefing';
      deck.querySelector('header span').after(brief);
      const story = document.createElement('button');
      story.className = 'openStory';
      story.textContent = 'Desk Story ↗';
      story.onclick = async () => {
        story.disabled = true;
        try {
          const { openStory } = await import('./desk-story.js?v=ds9');
          if (story.isConnected) openStory(rangeMap.get('cash'), masked);
        } catch (err) {
          story.textContent = 'Retry story ↗';
          console.error(err);
        } finally { story.disabled = false; }
      };
      deck.querySelector('header').append(story);
    }
    measure();
    pos = index;
    draw();
  }
  function measure() {
    step = innerHeight;
    main.firstChild.style.height = '100dvh';
    moving = null;
  }
  function travel(n, t) {
    const a = points[n],
      b = points[n + 1];
    const layer = flight.parentNode;
    if (!a?.length || !b?.length || !t || reduced.matches) {
      layer.style.display = 'none';
      moving = null;
      return;
    }
    if (moving?.a !== a) {
      layer.style.display = 'block';
      const inverse = layer.getScreenCTM().inverse();
      const left = a.map((el) => trace(el, inverse)),
        right = b.map((el) => trace(el, inverse));
      const count = Math.max(left.length, right.length);
      const strokes = Array.from({ length: count }, (_, i) => (i ? flight.cloneNode(false) : flight));
      layer.replaceChildren(...strokes);
      moving = { a, left, right, strokes, w: deck.clientWidth, h: deck.clientHeight };
    }
    const { left, right, strokes, w, h } = moving;
    const z = Math.sin(Math.PI * t) ** 2;
    const blend = (x, y, u) => x + (y - x) * u;
    const k = storyGroup(n, panels.length) % 2 ? 80 : 120;
    // Collapse each fan onto its first real stroke before the central zoom.
    const merge = ease(sat(t / 0.46)),
      split = ease(sat((t - 0.54) / 0.46));
    const u = left.length > 1 && right.length === 1 ? merge : left.length === 1 && right.length > 1 ? split : t;
    for (let j = 0; j < strokes.length; j++) {
      const path = strokes[j],
        from = left[j % left.length],
        to = right[j % right.length];
      const f = left.length === 1 ? 0 : merge,
        g = right.length === 1 ? 0 : 1 - split;
      const mix = (x, y, l, r) => blend(blend(x, l, f), blend(y, r, g), u);
      const opacity = j === 0 ? 1 : Math.max(left.length > j ? 1 - merge : 0, right.length > j ? split : 0);
      path.style.opacity = opacity ? Math.pow(opacity, 0.35) : 0;
      if (!opacity) continue;
      const x = (i) => mix(from.path[i].x, to.path[i].x, left[0].path[i].x, right[0].path[i].x);
      const y = (i) => mix(from.path[i].y, to.path[i].y, left[0].path[i].y, right[0].path[i].y);
      const cx = x(k),
        cy = y(k),
        scale = 1 + z * 3;
      path.setAttribute(
        'points',
        from.path
          .map(
            (_, i) =>
              ((x(i) - cx) * scale + cx * (1 - z) + w * 0.5 * z).toFixed(2) +
              ',' +
              ((y(i) - cy) * scale + cy * (1 - z) + h * 0.5 * z).toFixed(2),
          )
          .join(' '),
      );
      path.style.stroke = 'color-mix(in srgb,' + from.color + ' ' + (100 - u * 100) + '%,' + to.color + ')';
      path.style.strokeWidth = mix(from.width, to.width, left[0].width, right[0].width) + 4 * z + 'px';
    }
    for (const el of [...a, ...b]) el.style.opacity = '0';
  }
  const sat = (x) => Math.max(0, Math.min(1, x)),
    ease = (x) => x * x * (3 - 2 * x);
  function draw() {
    frame = 0;

    let n = Math.floor(pos),
      q = ease(pos - n),
      depth = Math.sin(Math.PI * q) ** 2;
    index = Math.round(pos);
    positions.set(page, index);
    document.body.style.setProperty('--gem', (page === 'home' && index === 0 ? 0.76 : 0.14) * (1 - depth));
    for (const a of points.flat()) a.style.opacity = '';
    panels.forEach((el, j) => {
      const distance = Math.abs(n + q - j);
      const alpha = 1 - ease(sat(distance / (points[n]?.length && points[n + 1]?.length ? 0.38 : 1)));
      el.inert = j !== index || q > 0;
      el.style.visibility = alpha ? 'visible' : 'hidden';
      el.style.opacity = alpha;
    });
    travel(n, q);
    deck.querySelectorAll('[data-jump]').forEach((b, k) => b.classList.toggle('here', index === k));
    const end = index === cards.length - 1;
    deck.querySelector('#explore').hidden = cards.length === 1;
    deck.querySelector('#explore').textContent = end ? '↑ Back to start' : '↓ Scroll to explore';
    deck.querySelector('footer span').textContent = '0' + (index + 1) + '  /  0' + cards.length;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(scrolling);
    scrolling = 0;
  }
  function jump(i) {
    if (scrolling || i === pos || i < 0 || i >= cards.length) return;
    moving = null;
    for (const mark of deck.querySelectorAll(".ranks i,.trend polyline")) for (const animation of mark.getAnimations()) if (["grow","drawLine"].includes(animation.animationName)) animation.finish();
    points = panels.map(graphic);
    const start = performance.now(),
      from = pos;
    function tick(now) {
      const f = reduced.matches ? 1 : sat((now - start) / (1180 * Math.abs(i - from)));
      pos = from + (i - from) * f;
      draw();
      if (f < 1) scrolling = requestAnimationFrame(tick);
      else scrolling = 0;
    }
    scrolling = requestAnimationFrame(tick);
  }
  let delta = 0,
    last = 0,
    touch = null,
    locked = false;
  function internal(t, d) {
    for (let el = t; el && el !== main; el = el.parentElement)
      if (
        /auto|scroll/.test(getComputedStyle(el).overflowY) &&
        el.scrollHeight > el.clientHeight + 2 &&
        (d < 0 ? el.scrollTop > 1 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)
      )
        return true;
    return false;
  }
  function wheel(ev) {
    if (ev.ctrlKey || internal(ev.target, ev.deltaY) || document.querySelector('dialog[open]')) return;
    ev.preventDefault();
    const now = performance.now(),
      gap = now - last;
    last = now;
    if (gap > 120) locked = false;
    if (scrolling || locked) {
      delta = 0;
      return;
    }
    if (gap > 160 || ev.deltaY * delta < 0) delta = 0;
    delta += ev.deltaY * (ev.deltaMode ? 23 : 1);
    if (Math.abs(delta) >= 65) {
      jump(index + Math.sign(delta));
      delta = 0;
      locked = true;
    }
  }
  function key(ev) {
    if (ev.target.closest('input,select,textarea,dialog,button') || document.querySelector('dialog[open]'))
      return;
    const d = { ArrowUp: -1, PageUp: -1, ArrowDown: 1, PageDown: 1 }[ev.key];
    if (d && !internal(ev.target, d)) {
      ev.preventDefault();
      jump(index + d);
    }
  }
  let finger;
  function startTouch(ev) {
    finger = ev.touches[0].clientX;
    touch = ev.target.closest('input,select') ? null : [ev.touches[0].clientY, ev.target.scrollTop];
  }
  function endTouch(ev) {
    if (!touch) return;
    const flip = ev.target.closest('.gauge')?.querySelector('[data-turn]');
    if (flip && Math.abs(finger - ev.changedTouches[0].clientX) > 60) {
      touch = null;
      flip.click();
      return;
    }
    const d = touch[0] - ev.changedTouches[0].clientY;
    touch = null;
    if (Math.abs(d) > 48 && !internal(ev.target, d)) jump(index + Math.sign(d));
  }
  main.addEventListener('wheel', wheel, { passive: false });
  function click(ev) {
    if (scrolling && ev.target.closest('.leaf')) return;
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.span) {
      const { key, last } = b.closest('.leaf').querySelector('.period').dataset;
      const days = b.dataset.span;
      if (days === 'All') rangeMap.delete(key);
      else
        rangeMap.set(key, [
          days === 'YTD'
            ? last.slice(0, 4) + '-01-01'
            : new Date(Date.parse(last) - (parseInt(days) - 1) * 86400000).toISOString().slice(0, 10),
          last,
        ]);
      render();
      return;
    }
    if (b.matches('[data-turn]')) {
      const card = b.closest('.gauge');
      const flipped = card.classList.toggle('turned');
      b.textContent = flipped ? 'Show drawdown' : 'Show progress';
      return;
    }
    if (b.matches('[data-jump]')) jump(+b.dataset.jump);
    if (b.id === 'explore') jump(index === cards.length - 1 ? 0 : index + 1);
    if (b.hasAttribute('data-reset')) {
      rangeMap.delete(b.parentNode.dataset.key);
      render();
    }
    if (b.dataset.date && b.closest('.fc') && !masked){
      const key=b.closest('.fc').querySelector('[data-month]').dataset.month
      daySheet(b.dataset.date,calendars.get(key)||[],b.closest('.leaf').querySelector('h2').textContent)
    }
    if (b.dataset.do === 'privacy') {
      masked = !masked;
      document.body.classList.toggle('masked', masked);
      render();
    }
  }
  function slide(ev) {
    const el = ev.target;
    if (!el.matches('[data-buffer]')) return;
    const card = el.closest('.gauge'),
      percent = (100 * el.value) / el.max;
    fuel(card,percent);
    card.querySelector('output').textContent = percent.toFixed(1) + '%';
    card.querySelector('.arc').style.strokeDasharray = percent + ' 100';
    card.querySelector('strong').textContent = money(+el.value) + ' left';
    card.querySelector('[data-do^=buffer]').disabled = false;
  }
  function change(ev) {
    const t = ev.target;
    if (t.id === 'stream') metric = t.value;
    else if (t.dataset.month) rangeMap.set('month' + t.dataset.month, t.value);
    else if (t.closest('.period')) {
      const [a, b] = t.parentNode.querySelectorAll('input');
      if (a.value && b.value && a.value > b.value) (t === a ? b : a).value = t.value;
      rangeMap.set(t.parentNode.dataset.key, [a.value, b.value]);
    } else return;
    render();
  }
  render();
  const observer = new ResizeObserver(() => {
    measure();
    schedule();
  });
  observer.observe(main);
  const listeners = [
    [main, 'touchstart', startTouch],
    [main, 'touchend', endTouch],
    [window, 'keydown', key],
    [main, 'input', slide],
    [main, 'change', change],
    [document, 'click', click],
  ];
  for (const [o, k, f] of listeners) o.addEventListener(k, f, { passive: true });
  return () => {
    stop();
    cancelAnimationFrame(frame);
    observer.disconnect();
    main.removeEventListener('wheel', wheel);
    document.body.classList.remove('reading');
    document.body.style.removeProperty('--gem');
    for (const [o, k, f] of listeners) o.removeEventListener(k, f);
  };
}

function gauges(rows) {
  return (
    '<p>100% = full drawdown available · Slide to preview, then save to calibrate. P&L updates the estimate.</p><div class="gaugegrid">' +
    rows
      .map((a) => {
        const i = db.accts.indexOf(a),
          dd = Math.abs(a.dd || 0),
          r = risk(a);
        const left = Math.min(dd, Math.max(0, r.headroom)),
          percent = dd ? (100 * left) / dd : 0;
        return `<article class="gauge"><button data-do="detail:${i}">${badge(a.firm)}${e(a.name || a.firm)} ↗</button>
<span>${e(a.firm)} · ${e(a.size)}</span><svg class="dial" viewBox="0 0 200 108"><path d="M12 100 A88 88 0 0 1 188 100"/><path class="arc" pathLength="100" stroke-dasharray="${percent} 100" d="M12 100 A88 88 0 0 1 188 100"/></svg>
<output>${dd ? percent.toFixed(1) + '%' : '—'}</output><strong>${dd ? money(left) + ' left' : 'Set drawdown'}</strong>
<button data-turn>Show progress</button><span class="progressFace">${a.target ? Math.max(0, (100 * r.value) / a.target).toFixed(1) + '% of target' : 'Target not set'} · ${money(r.value)}</span>
<input data-buffer="${i}" aria-label="Remaining drawdown" type="range" min="0" max="${dd}" step=".01" value="${left}" ${dd ? '' : 'disabled'}>
<span>Limit ${money(dd)} · P&L ${money(r.value)}</span><span>${a.target ? money(Math.max(0, a.target - r.value)) + ' to target' : 'No target'}</span>
<div>${btn('edit:accts:' + i, 'Edit', 'pencil')} <button data-do="buffer:${i}" disabled>Save</button> ${a.bufferOffset != null ? btn('auto:' + i, 'Auto', 'undo-2') : ''}</div></article>`;
      })
      .join('') +
    '</div>'
  );
}
