import {
  db,
  day,
  fmt,
  total,
  combined,
  cash,
  received,
  active,
  risk,
  series,
  stages,
  kinds,
  deductions,
} from './model.js?v=opt1';
import { e, modal, btn } from './ui.js';
import { badge } from './firms.js?v=opt1';
const pct = (a, b) => (b ? ((a * 100) / b).toFixed(1) + '%' : '—');
const group = (rows, key) => {
  let m = new Map();
  for (const x of rows) {
    let k = key(x) || 'Unassigned';
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return [...m];
};
const byDay = (rows) =>
  group(rows, (x) => x.date)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, x]) => ({ date, amt: total(x) }));
const match = (a, x) => String(a.id) === String(x.acct);
const incoming = () => db.payouts.filter(received);
const paidFor = (a) => incoming().filter((x) => match(a, x));
const costFor = (a) => db.money.filter((x) => match(a, x));
const month = (offset = 0) => {
  let d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};
const section = (t, x, open = false) =>
  `<details class="deskChapter" ${open ? 'open' : ''}><summary>${t}</summary>${x}</details>`;
const table = (cols, rows) =>
  `<div class="scrollTable"><table><thead><tr>${cols.map((c) => '<th>' + c + '</th>').join('')}</tr></thead><tbody>${rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
const metric = (t, v) => `<div class="stat"><small>${t}</small><strong>${v}</strong></div>`;
const grid = (...s) => '<div class="statgrid">' + s.join('') + '</div>';
const input = (id, t, v, max = 1e9) =>
  `<label>${t}<input id="${id}" type="number" min="0" step=".01" max="${max}" value="${v}"></label>`;
const bars = (items, format = fmt) => {
  const max = Math.max(...items.map((x) => Math.abs(x[1])), 1);
  return (
    '<div class="plates">' +
    items
      .map(
        ([t, v]) =>
          `<div><span>${e(t)}</span><b>${format(v)}</b><i style="width:${(100 * Math.abs(v)) / max}%;background:${v < 0 ? 'var(--red)' : 'var(--gold)'}"></i></div>`,
      )
      .join('') +
    '</div>'
  );
};
function curve(points, title) {
  if (points.length < 2) return '<p>No history yet.</p>';
  const vals = points.map((p) => p.value),
    lo = Math.min(0, ...vals),
    hi = Math.max(0, ...vals);
  return `<p>${e(title)} · ${fmt(vals.at(-1))}</p><svg class="reportLine" viewBox="0 0 600 130" preserveAspectRatio="none"><polyline fill="none" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-width="2" points="${vals.map((x, i) => [6 + (588 * i) / (vals.length - 1), 120 - (110 * (x - lo)) / (hi - lo || 1)]).join(' ')}"/></svg>`;
}
function weekly(rows) {
  const weeks = group(byDay(rows.filter(r=>r.date)), (x) => {
    const d = new Date(x.date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  });
  let v = 0;
  const candles = weeks.map(([d, x]) => {
    const a = v,
      all = [a, ...x.map((y) => (v += y.amt))];
    return { d, a, b: v, h: Math.max(...all), l: Math.min(...all) };
  });
  const lo = Math.min(0, ...candles.map((x) => x.l)),
    hi = Math.max(0, ...candles.map((x) => x.h)),
    y = (n) => 95 - (90 * (n - lo)) / (hi - lo || 1);
  return (
    '<div class="candlebook">' +
    candles
      .map(
        (x) =>
          `<div title="${e(x.d)} · ${fmt(x.b - x.a)}" style="color:var(--${x.b < x.a ? 'red' : 'green'})"><i style="top:${y(x.h)}%;height:${y(x.l) - y(x.h)}%"></i><b style="top:${y(Math.max(x.a, x.b))}%;height:${Math.max(1, Math.abs(y(x.a) - y(x.b)))}%"></b></div>`,
      )
      .join('') +
    '</div>'
  );
}
function grouped(column) {
  return table(
    ['Group', 'Accounts', 'Pass rate¹', 'Cost', 'Received', 'Net'],
    group(db.accts, (a) => a[column]).map(([key, list]) => {
      const p = list.filter((x) => x.passed).length,
        c = list.reduce((s, a) => s + total(costFor(a)), 0),
        r = list.reduce((s, a) => s + total(paidFor(a)), 0);
      return [
        (column === 'firm' ? badge(key) : '') + e(key),
        list.length,
        pct(p, p + list.filter((x) => !x.passed && !active(x)).length),
        fmt(c),
        fmt(r),
        fmt(r - c),
      ];
    }),
  );
}
function periods(rows) {
  const periods = [1, 7, 30].map((n) => [
    n + ' days',
    rows.filter((x) => x.date >= day(n - 1) && x.date <= day()),
  ]);
  return [...periods, ...group(rows, (x) => x.date.slice(0, 7)).sort(([a], [b]) => b.localeCompare(a))];
}
function months() {
  return table(
    ['Period', 'Received', 'Costs', 'Withdrawn', 'Options', 'Retained', 'Trading P&L'],
    periods([...cash(db), ...combined()]).map(([k, x]) => {
      const select = (y) =>
        k.includes('days') ? y.date >= day(parseInt(k) - 1) && y.date <= day() : y.date.startsWith(k);
      const a = total(incoming().filter(select)),
        b = total(db.money.filter(select)),
        c = total(db.personal.filter(select));
      return [e(k), fmt(a), fmt(b), fmt(c), fmt(total(db.optx.filter(select))), fmt(total(cash(db).filter(select))), fmt(total(combined().filter(select)))];
    }),
  );
}
function yearMap(days) {
  const m = new Map(days.map((x) => [x.date, x.amt]));
  return (
    '<div class="yearmap">' +
    Array.from({ length: 365 }, (_, i) => {
      const d = day(364 - i),
        val = m.get(d);
      return `<i title="${d} · ${val == null ? 'No session' : fmt(val)}" style="background:${val == null ? 'var(--edge)' : val > 0 ? 'var(--green)' : val < 0 ? 'var(--red)' : 'var(--gold)'}"></i>`;
    }).join('') +
    '</div>'
  );
}
function storyMonth(k) {
  const select = (x) => x.date.startsWith(k);
  const p = total(incoming().filter(select)),
    c = total(db.money.filter(select)),
    w = total(db.personal.filter(select));
  return [
    ['Received', fmt(p)],
    ['Expenses', fmt(c)],
    ['Withdrawals', fmt(w)],
    ['Options P&L', fmt(total(db.optx.filter(select)))],
    ['Retained', fmt(total(cash(db).filter(select)))],
    ['Trading P&L', fmt(total(combined().filter(select)))],
  ];
}
function exportCard(title, lines, hide) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 850;
  const c = canvas.getContext('2d'),
    g = c.createLinearGradient(0, 0, 1200, 850);
  g.addColorStop(0, '#25221f');
  g.addColorStop(1, '#090b0e');
  c.fillStyle = g;
  c.fillRect(0, 0, 1200, 850);
  c.strokeStyle = '#c5a976';
  c.strokeRect(36, 36, 1128, 778);
  c.fillStyle = '#dbbd83';
  c.font = '26px monospace';
  c.fillText('◇   P R O P   D E S K    /    P R I V A T E', 96, 120);
  c.fillStyle = '#fff0d9';
  c.font = '68px Georgia';
  c.fillText(title, 96, 235, 1000);
  lines.forEach(([t, v], i) => {
    c.font = '32px sans-serif';
    c.fillStyle = '#d3cdc3';
    c.fillText(t, 96, 330 + i * 84);
    c.font = '42px DeskNumbers, sans-serif';
    c.textAlign = 'right';
    c.fillStyle = '#fef2df';
    c.fillText(hide ? '••••' : v, 1104, 330 + i * 84, 580);
    c.textAlign = 'left';
  });
  const a = document.createElement('a');
  a.download = 'prop-desk-card.png';
  a.href = canvas.toDataURL();
  a.click();
}
function replay(root) {
  const dates = [
    ...new Set(
      [
        ...db.accts.flatMap((a) => [a.date, a.passedDate, a.blownDate, ...(a.history || []).map((h) => h.date)]),
        ...cash(db).map((x) => x.date),
        day(),
      ].filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)),
    ),
  ].sort();
  let timer;
  const slider = root.querySelector('#asof'),
    out = root.querySelector('#replayBody');
  slider.max = dates.length - 1;
  slider.value = slider.max;
  function draw() {
    const d = dates[+slider.value];
    const accts = db.accts.filter((a) => a.date <= d);
    const stage = (a) =>
      a.blownDate && a.blownDate <= d
        ? 'Closed'
        : a.history?.some((h) => h.date <= d && /moved to live|· Live/i.test(h.text))
          ? 'Live'
          : a.passedDate && a.passedDate <= d
            ? 'Funded / live'
            : a.stage === 'live' && !a.passedDate
              ? 'Live'
              : 'Evaluation';
    const ranks = group(
      cash({ ...db, personal: [], optx: [] }).filter((x) => x.date <= d),
      (x) => x.firm || db.accts.find((a) => match(a, x))?.firm,
    )
      .map(([k, x]) => [k, total(x)])
      .sort((a, b) => b[1] - a[1]);
    out.innerHTML =
      '<h3>' +
      e(d) +
      '</h3>' +
      grid(...group(accts, stage).map(([k, x]) => metric(k, x.length))) +
      bars(ranks) +
      section(
        'Account map',
        table(
          ['Account', 'Stage'],
          accts.map((a) => [badge(a.firm) + e(a.name), stage(a)]),
        ),
      );
  }
  slider.oninput = draw;
  draw();
  const play = root.querySelector('#runrace');
  play.onclick = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
      play.textContent = 'Play';
      return;
    }
    if (slider.value === slider.max) slider.value = 0;
    play.textContent = 'Pause';
    const stride = Math.ceil(dates.length / 90);
    timer = setInterval(() => {
      if (!root.isConnected || !slider.isConnected || slider.value === slider.max) {
        clearInterval(timer);
        timer = null;
        play.textContent = 'Play';
        return;
      }
      slider.value = +slider.value + stride;
      draw();
    }, 300);
  };
}
function waterfall(p, c, w) {
  const net = total(cash(db));
  const data = [
      ['Payouts', 0, p],
      ['Costs', p, p - c],
      ['Withdrawals', p - c, p - c - w],
      ['Options', p - c - w, net],
      ['Retained', 0, net],
    ],
    min = Math.min(0, p - c - w, net),
    max = Math.max(1, p, net);
  return (
    '<div class="falls">' +
    data
      .map(
        ([k, a, b]) =>
          `<div><i style="bottom:${(100 * (Math.min(a, b) - min)) / (max - min)}%;height:${(Math.abs(b - a) * 100) / (max - min)}%;background:var(--${b < a ? 'red' : 'green'})"></i><span>${k}<br>${fmt(b - a)}</span></div>`,
      )
      .join('') +
    '</div>'
  );
}
export function reports(root) {
  const rows = byDay(combined()),
    p = incoming(),
    a = db.accts,
    loss = -total(rows.filter((x) => x.amt < 0)),
    win = total(rows.filter((x) => x.amt > 0)),
    passed = a.filter((x) => x.passed),
    failed = a.filter((x) => !active(x)),
    paid = passed.filter((x) => paidFor(x).length);
  const amount = total(p),
    cost = total(db.money),
    w = total(db.personal);
  const expenses = group(db.money, (x) => kinds[x.kind] || x.kind).map(([k, r]) => [k, total(r)]);
  const last90 = total(cash(db).filter((x) => x.date >= day(89) && x.date <= day())) / 3;
  const events = p.map((x) => x.date.slice(0, 7)),
    monthsPaid = new Set(events);
  let streak = 0,
    best = 0,
    prev;
  for (const k of [...monthsPaid].sort()) {
    const n = Number(k.slice(0, 4)) * 12 + Number(k.slice(5));
    streak = n === prev + 1 ? streak + 1 : 1;
    prev = n;
    best = Math.max(best, streak);
  }
  root.innerHTML = `<div class="suite"><small>PRIVATE STATEMENT / ${day()}</small><h1>Reports</h1><div class="inline"><button class="outline" id="printDesk">Print report</button><input aria-label="Share month" type="month" id="shareMonth" value="${month()}"><label><input type="checkbox" id="hideAmount" checked> Hide amounts</label><button class="outline" id="shareDesk">Save month card</button></div>
 ${grid(metric('Profit factor · daily', loss ? (win / loss).toFixed(2) : '—'), metric('Longest payout streak', best + ' months'), metric('Profit before withdrawals', fmt(amount - cost + total(db.optx))), metric('Retained', fmt(total(cash(db)))))}
 ${section('Cash waterfall & six-month outlook', waterfall(amount, cost, w) + '<p>Scenario using average monthly cash retained over 90 days. This assumes the same pace continues.</p>' + bars(Array.from({ length: 6 }, (_, i) => [month(i + 1), total(cash(db)) + last90 * (i + 1)])), true)}
 ${section('Daily, weekly & monthly results', months())}
 ${section('Trading year & weekly candles', '<p>Funded and live only · trailing 365 days</p>' + yearMap(rows) + '<h3>Weekly trading equity</h3>' + weekly(combined()) + '<h3>Weekly payout receipts</h3>' + weekly(p) + '<h3>Daily trading P&L · latest 30 sessions</h3>' + bars(rows.slice(-30).map((x) => [x.date, x.amt])))}
 ${section(
   'Account funnel & causes',
   bars(
     [
       ['Accounts', a.length],
       ['Passed', passed.length],
       ['Received a payout', paid.length],
     ],
     String,
   ) +
     '<h3>Current stages</h3>' +
     bars(
       group(a, (x) => stages[x.stage]).map(([k, r]) => [k, r.length]),
       String,
     ) +
     '<h3>Closed accounts</h3>' +
     bars(
       group(failed, (x) => x.reason || 'Unspecified').map(([k, r]) => [k, r.length]),
       String,
     ),
 )}
 ${section(
   'Scoreboards · firm, size & program',
   '<p>¹ Passed ÷ resolved accounts. Costs and payouts include linked records only.</p>' +
     ['firm', 'size', 'type'].map(grouped).join('') +
     bars(
       group(a, (x) => x.firm).map(([k, r]) => [
         k,
         (100 * r.filter((x) => x.passed).length) / Math.max(1, r.filter((x) => x.passed || !active(x)).length),
       ]),
       (n) => n.toFixed(1) + '%',
     ),
 )}
 ${section(
   'Account returns',
   table(
     ['Account', 'Fees', 'Received', 'Net', 'Return on fees'],
     a.map((x) => {
       const c = total(costFor(x)),
         p = total(paidFor(x));
       return [badge(x.firm) + e(x.name), fmt(c), fmt(p), fmt(p - c), pct(p - c, c)];
     }),
   ),
 )}
 ${section(
   'Expense map',
   bars(expenses) +
     '<div class="treemap">' +
     expenses
       .filter((x) => x[1] > 0)
       .map(
         ([k, v], i) =>
           `<div title="${e(k)} · ${fmt(v)}" style="flex:${v};background:hsl(${38 + i * 53} 25% 30%)">${e(k)}</div>`,
       )
       .join('') +
     '</div>',
 )}
 ${section('Time machine · firm race', '<p>Estimated stages using recorded dates. Missing transition dates limit historical accuracy. Firm ranking uses received payouts less costs.</p><button id="runrace" class="outline">Play</button><input id="asof" aria-label="Replay date" type="range" min="0"><div id="replayBody"></div>')}
 </div>`;
  replay(root);
  root.querySelector('#shareDesk').onclick = () => {
    const k = root.querySelector('#shareMonth').value;
    if (k) exportCard(k, storyMonth(k), root.querySelector('#hideAmount').checked);
  };
  root.querySelector('#printDesk').onclick = () => {
    const closed = [...root.querySelectorAll('details:not([open])')];
    closed.forEach((x) => (x.open = true));
    window.print();
    closed.forEach((x) => (x.open = false));
  };
}
export function accountCard(a) {
  const closed = !active(a),
    phase = closed ? a.closedFrom || (a.passed ? 'funded' : 'eval') : a.stage;
  const snapshot = { ...a, stage: phase },
    r = risk(snapshot);
  const items = db.pnl.filter(
    (x) =>
      match(a, x) &&
      x.phase === phase &&
      !a.previousPhaseEntries?.includes(x.id) &&
      (phase !== 'eval' || !a.s2 || x.date >= a.s2),
  );
  const flow = [...items, ...deductions(snapshot).map((x) => ({ date: x.date, amt: -x.requestedAmount }))];
  const points = series(flow, 0),
    cap = { eod0: 0, eod100: 100, eodfree: Infinity }[r.rule];
  let high = 0;
  const floor = points.map((x) => {
    high = Math.max(high, x.value);
    return { ...x, value: cap == null ? -a.dd : Math.min(cap, high - a.dd) };
  });
  const lines = [
    ['Stage', stages[a.stage]],
    ['Phase P&L', fmt(r.value)],
    ['Gross deductions', fmt(r.withdrawn)],
    ['Phase balance', fmt(r.balance)],
    ['Received', fmt(total(paidFor(a)))],
  ];
  const el = document.createElement('section');
  el.className = 'tradecard';
  el.innerHTML = `<button class="flipFace"><small>${e(a.firm)} · ${e(a.type)} / ${e(a.size)}</small><strong>${fmt(r.balance)}</strong><span>Phase balance · Flip ↻</span></button><div class="path">${['Opened', a.s2 && 'Step two', a.passed && 'Passed', phase !== 'eval' && stages[phase], closed && 'Closed'].filter(Boolean).join(' → ')}</div>
 <div class="inline"><button class="outline" id="saveFace">Save PNG</button>${a.type === 'LucidMaxx' && a.stage === 'eval' && !a.s2 ? btn('stepTwo:' + db.accts.indexOf(a), 'Begin pre-live', 'arrow-right') : ''}</div>
 ${curve(points, 'Balance after requests')}${a.dd ? curve(floor, 'Drawdown floor') : ' Drawdown limit unavailable'}
 ${!closed && a.dd ? `<label>Simulate P&L<input type="range" min="${-Math.ceil(Math.max(a.dd, r.headroom))}" max="${Math.max(a.dd, a.target || 0)}" value="0" id="simulatePL"></label><output></output>` : ''}`;
  const face = el.querySelector('.flipFace'),
    front = face.innerHTML;
  let back = false;
  face.onclick = () => {
    back = !back;
    face.innerHTML = back ? lines.map(([t, v]) => '<span>' + e(t) + ' · ' + e(v) + '</span>').join('') : front;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      face.animate([{ transform: 'rotateY(82deg)' }, { transform: 'rotateY(0)' }], 350);
  };
  el.querySelector('#saveFace').onclick = () => exportCard(a.name, lines, false);
  const slider = el.querySelector('#simulatePL');
  if (slider) {
    slider.oninput = () => {
      const change = +slider.value,
        v = r.balance + change,
        f = cap == null ? r.floor : Math.max(r.floor, Math.min(cap, v - a.dd));
      el.querySelector('output').textContent =
        'P&L ' +
        fmt(change) +
        ' · Balance ' +
        fmt(v) +
        ' · Floor ' +
        fmt(f) +
        ' · Cushion ' +
        fmt(v - f + (a.bufferOffset || 0));
    };
    slider.oninput();
  }
  document.querySelector('#editor .modalhead').after(el);
}
function getLimits() {
  return {
    cap: Number(localStorage.getItem('pd.feeLimit') || 500),
    loss: Number(localStorage.getItem('pd.lossLimit') || 500),
  };
}
function patterns() {
  const { cap, loss } = getLimits();
  const days = byDay(combined()),
    purchases = db.money.filter((x) => ['buy', 'reset'].includes(x.kind));
  const flags = [];
  for (const x of days) if (x.amt < -loss) flags.push([x.date, 'Daily loss over limit', -x.amt - loss]);
  for (const [date, list] of group(purchases, (x) => x.date)) {
    if (db.accts.some((a) => a.blownDate === date)) flags.push([date, 'Purchase on a closure day', total(list)]);
    else if (list.length >= 3) flags.push([date, 'Three or more purchases / resets', total(list)]);
  }
  for (const [m, list] of group(db.money, (x) => x.date.slice(0, 7)))
    if (total(list) > cap) flags.push([m, 'Monthly fees above limit', total(list) - cap]);
  return flags.sort(([a], [b]) => b.localeCompare(a));
}
export function review(root) {
  const flags = patterns(),
    { cap, loss } = getLimits(),
    days = byDay(combined()),
    p = incoming(),
    m = db.money;
  const recent = (x) => x.date >= day(6) && x.date <= day();
  const week = days.filter(recent),
    recentFlags = flags.filter(([d]) => (d.length === 7 ? d === month() : recent({ date: d })));
  const passed = db.accts.filter((x) => x.passed),
    finished = passed.length + db.accts.filter((x) => !x.passed && !active(x)).length;
  const fees = m.filter((x) => ['buy', 'reset'].includes(x.kind)),
    avg = fees.length ? total(fees) / fees.length : 0;
  const gross = total(p) - total(m);
  const score = week.length ? Math.max(0, 100 - recentFlags.length * 10) : '—';
  const habit = recentFlags.some((x) => x[1].includes('loss'))
    ? 'Set a hard daily loss limit before each session.'
    : recentFlags.length
      ? 'Wait until the next day to review any new fees.'
      : 'Review your remaining drawdown before the first trade.';
  const questions = [
    [
      'What changed this week?',
      week.length +
        ' sessions · ' +
        fmt(total(week)) +
        ' trading P&L · ' +
        fmt(total(p.filter(recent))) +
        ' received · ' +
        fmt(total(m.filter(recent))) +
        ' fees.',
    ],
    [
      'What should I review first?',
      flags.length
        ? e(flags[0][0]) + ' · ' + flags[0][1] + ' · ' + fmt(flags[0][2])
        : 'No patterns triggered your current limits.',
    ],
    [
      'How costly are failed evaluations?',
      fmt(total(db.accts.filter((a) => !a.passed && !active(a)).flatMap(costFor))) +
        ' linked fees across ' +
        (finished - passed.length) +
        ' closed evaluations.',
    ],
    ['Which habit should I practice?', habit],
    ['How much cash remains?', fmt(total(cash(db))) + ' after expenses and withdrawals, before personal taxes.'],
  ];
  const div = document.createElement('div');
  div.className = 'suite';
  div.innerHTML = `<h2>Discipline review</h2>${grid(metric('Weekly score', score), metric('Weekly P&L', fmt(total(week))), metric('Flags this week¹', recentFlags.length))}
 <p>¹ Includes the current monthly fee alert. Each flag costs 10 points. No score without sessions. Flags describe patterns, not motives.</p>
 <h3>This week’s habit</h3><p>${habit}</p>
 ${['Check account limits', 'Set a daily loss ceiling', 'Review fees and payouts'].map((x, i) => `<label><input type="checkbox" data-check="${i}"> ${x}</label>`).join('')}
 ${section('Ask the coach · local analysis', questions.map(([q, r]) => section(q, '<p>' + r + '</p>')).join(''), true)}
 ${section(
   'Automatic mistake tracker',
   '<p>Based on saved entries. Amounts show excess losses, excess fees or spending to review. Categories can overlap.</p><div class="inline">' +
     input('feeLimit', 'Monthly fee ceiling', cap) +
     input('lossLimit', 'Daily loss ceiling', loss) +
     '<button class="outline" id="saveLimits">Apply rules</button></div>' +
     table(
       ['When', 'Potential issue', 'Amount'],
       flags.map(([d, t, v]) => [e(d), t, fmt(v)]),
     ) +
     (flags.length ? '' : 'No flagged records.'),
 )}
 ${section('Funding math & break-even', '<p>Uses purchase and reset fees per attempt, pass rate among resolved accounts, and your projected net receipts per pass.</p>' + grid(metric('Historical pass rate', pct(passed.length, finished)), metric('Expected cost per pass', passed.length ? fmt((avg * finished) / passed.length) : '—')) + input('attempt', 'Cost per attempt', avg.toFixed(2)) + input('expected', 'Expected receipts per pass', passed.length ? (total(p) / passed.length).toFixed(2) : 0) + '<output id="math"></output>')}
 ${section('Tax reserve & cash runway', '<p>Planning estimate only. Use your own effective rate and available cash. Personal withdrawals do not reduce the assumed tax base.</p>' + input('tax', 'Estimated tax %', 0, 100) + input('available', 'Available cash', Math.max(0, total(cash(db))).toFixed(2)) + input('burn', 'Monthly expenses', (total(db.personal.filter((x) => x.date >= day(89) && x.date <= day())) / 3).toFixed(2)) + '<output id="runway"></output>')}
 ${section(
   'LucidMaxx · evaluation to pre-live',
   '<p>Complete the evaluation, then open your account card and select Begin pre-live. Check consistency and the new target before continuing. Only move to Funded after approval.</p><a href="https://support.lucidtrading.com/en/articles/17327076-new-lucidmaxx-program" target="_blank" rel="noreferrer">Official program guide ↗</a>' +
     bars(
       db.money
         .filter((x) => x.type === 'LucidMaxx' && x.kind === 'buy')
         .sort((a, b) => b.date.localeCompare(a.date))
         .slice(0, 10)
         .map((x) => [x.date + ' · ' + x.size, x.amt]),
     ),
 )}
 `;
  root.append(div);
  const get = (id) => div.querySelector('#' + id),
    value = (id) => Math.max(0, +get(id).value);
  div.querySelectorAll('[data-check]').forEach((x, i) => {
    const key = 'pd.task.' + i;
    x.checked = localStorage.getItem(key) === day();
    x.onchange = () => localStorage.setItem(key, x.checked ? day() : '');
  });
  get('saveLimits').onclick = () => {
    for (const id of ['feeLimit', 'lossLimit']) localStorage.setItem('pd.' + id, value(id));
    div.remove();
    review(root);
    root.querySelector('#feeLimit').closest('details').open = true;
  };
  div.oninput = () => {
    const tax = (Math.max(0, gross) * Math.min(100, value('tax'))) / 100;
    get('runway').textContent =
      'Reserve ' +
      fmt(tax) +
      ' · ' +
      (value('burn')
        ? (Math.max(0, value('available') - tax) / value('burn')).toFixed(1) + ' months covered'
        : 'Enter monthly expenses');
    get('math').textContent =
      'Break-even pass rate ' +
      pct(value('attempt'), value('expected')) +
      ' · Payouts needed to recover costs ' +
      fmt(Math.max(0, -gross));
  };
  div.oninput();
}
export function achievements(root) {
  const p = incoming(),
    cashNet = total(cash(db)),
    days = byDay(combined());
  const goals = [
    ['First session', days.length],
    ['First green day', days.some((x) => x.amt > 0)],
    ['First pass', db.accts.some((x) => x.passed)],
    ['Live desk', db.accts.some((x) => x.stage === 'live')],
    ['First payout', p.length],
    ['Five receipts', p.length >= 5],
    ['Ten green days', days.filter((x) => x.amt > 0).length >= 10],
    ['Costs covered', p.length && total(p) >= total(db.money)],
    ['$1K retained', cashNet >= 1000],
    ['$5K retained', cashNet >= 5000],
    ['$10K retained', cashNet >= 10000],
    ['$25K received', total(p) >= 25000],
  ];
  root.innerHTML =
    '<div class="suite"><small>PERSONAL RECORDS</small><h1>Achievements</h1>' +
    grid(
      metric('Best session', days.length ? fmt(Math.max(...days.map((x) => x.amt))) : '—'),
      metric('Largest payout', p.length ? fmt(Math.max(...p.map((x) => x.amt))) : '—'),
      metric('Reached', goals.filter((x) => x[1]).length + ' / 12'),
    ) +
    '<div class="honors">' +
    goals
      .map(([t, v]) => '<div class="' + (v ? 'lit' : '') + '">' + (v ? '✦' : '◇') + ' ' + t + '</div>')
      .join('') +
    '</div></div>';
}
