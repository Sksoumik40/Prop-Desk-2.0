import { db, fmt, total, active, received, financialSummary, risk, series, stages } from './model.js?v=prop2';
import { e, modal, muted, $ } from './ui.js';
const motion = () => !muted() && !document.body.classList.contains('still');
const ratio = (n, max) => Math.min(100, Math.max(0, (n / max) * 100));
const owner = (r) =>
  db.accts.find((a) => String(a.id) === String(r.acct))?.name || r.firm || r.sym || r.note || r.cat || '';
export function daySheet(date, rows, metric) {
  const part = rows.filter((r) => r.date === date);
  modal(
    date,
    '<div class="daySheet"><small>' +
      e(metric) +
      '</small><h3>' +
      fmt(total(part)) +
      '</h3>' +
      (part
        .map(
          (r) =>
            '<div class="pairline"><span>' +
            e(owner(r) || metric) +
            '</span><b>' +
            fmt(r.amt ?? r.pnl) +
            '</b></div>',
        )
        .join('') || '<p>No entries for this date and filter.</p>') +
      '<button class="outline" id="openDay">Open daily ledger ↗</button></div>',
  );
  $('#openDay').onclick = () => window.dispatchEvent(new CustomEvent('datepicked', { detail: date }));
}
export function cashSheet(range) {
  const [from, to] = range || [];
  const within = (r) => (!from || r.date >= from) && (!to || r.date <= to);
  const flows = [
    ['Payout', db.payouts.filter(received), 1],
    ['Trading cost', db.money, -1],
    ['Withdrawal', db.personal, -1],
  ];
  const [p, c, w] = flows.map(([, rows]) => total(rows.filter(within)));
  const net = total([{ amt: p }, { amt: -c }, { amt: -w }]);
  const before = total([{ amt: p }, { amt: -c }]);
  const low = Math.min(0, before, net),
    high = Math.max(0, p, before, net);
  const mark = (n) => ratio(n - low, high - low || 1);
  const events = flows.flatMap(([name, rows, sign]) =>
    rows.filter(within).map((r) => [r.date, name, owner(r), fmt(sign * r.amt)]),
  );
  for (const a of db.accts)
    for (const [date, label] of [
      [a.date, 'Opened'],
      [a.passedDate, 'Passed'],
      [a.blownDate, 'Closed'],
    ]) {
      if (date && within({ date })) events.push([date, label, a.name || a.firm, '']);
    }
  events.sort((a, b) => b[0].localeCompare(a[0]));
  modal(
    'True net profit',
    '<div class="flowSheet"><small>' +
      e(from || 'First record') +
      ' — ' +
      e(to || 'Latest record') +
      '</small><h3>' +
      fmt(net) +
      '</h3>' +
      [
        ['Payouts received', 0, p],
        ['Trading costs', p, before],
        ['Before withdrawals', 0, before],
        ['Withdrawals', before, net],
        ['Cash retained', 0, net],
      ]
        .map(
          ([name, a, b], i) =>
            '<div class="flowLine"><span>' +
            name +
            '</span><b>' +
            fmt(Math.round((b - a) * 100) / 100) +
            '</b><div style="--base:' +
            mark(0) +
            '%"><i style="--at:' +
            Math.min(mark(a), mark(b)) +
            '%;--len:' +
            Math.abs(mark(a) - mark(b)) +
            '%;--tone:' +
            (b < a ? '#d68e83' : i === 4 ? '#79ceb0' : '#dbc19b') +
            '"></i></div></div>',
        )
        .join('') +
      '<p>Received payouts less trading costs and withdrawals. Options are tracked separately.</p><h3>Activity timeline</h3><div class="eventStrip" tabindex="0">' +
      (events
        .map(
          ([date, name, label, v]) =>
            '<button data-day="' +
            e(date) +
            '"><small>' +
            e(date) +
            '</small><strong>' +
            e(name) +
            '</strong>' +
            e(label) +
            '<b>' +
            e(v) +
            '</b></button>',
        )
        .join('') || 'No activity in this range.') +
      '</div></div>',
  );
  $('.eventStrip').onclick = (ev) => {
    const d = ev.target.closest('[data-day]');
    if (d) window.dispatchEvent(new CustomEvent('datepicked', { detail: d.dataset.day }));
  };
}
export function fuel(el, value) {
  el.classList.toggle('riskLow', value < 20);
  const bar = el.querySelector('.fuel');
  if (bar) bar.title = 'Estimated drawdown remaining · ' + value.toFixed(1) + '%';
  el.style.setProperty('--buffer', Math.max(0, Math.min(100, value)) + '%');
}
function fingerprint(a) {
  const rows = db.pnl
    .filter((r) => String(r.acct) === String(a.id))
    .sort((a, b) => a.date.localeCompare(b.date));
  const points = series(rows, 0);
  if (!rows.length) return '';
  const values = [0, ...points.map((p) => p.value)],
    low = Math.min(...values),
    hi = Math.max(...values);
  return (
    '<svg class="finger" role="img" aria-label="Recorded P&amp;L across phases, including evaluations" viewBox="0 0 96 24"><title>Recorded P&amp;L across phases, including evaluations</title><polyline points="' +
    values
      .map((n, i) => (i * 94) / (values.length - 1) + 1 + ',' + (22 - (20 * (n - low)) / (hi - low || 1)))
      .join(' ') +
    '"/></svg>'
  );
}
export function decorateAccounts() {
  const main = $('#main');
  const decorate = () => {
    for (const el of main.querySelectorAll(
      '[data-card]:not(.engraved),.gauge:not(.engraved),.row.acct:not(.engraved)',
    )) {
      el.classList.add('engraved');
      const i =
        el.dataset.card ??
        (el.matches('.acct') ? el : el.querySelector('[data-do^="detail"]'))?.dataset.do.split(':')[1];
      const a = db.accts[i];
      if (!a) continue;
      const dd = Math.abs(a.dd || 0),
        r = risk(a);
      const pct = active(a) && dd ? ratio(r.headroom, dd) : null;
      if (pct != null) fuel(el, pct);
      const bar =
        pct == null
          ? ''
          : '<div class="fuel" title="Estimated drawdown remaining · ' + pct.toFixed(1) + '%"><i></i></div>';
      if (el.matches('.gauge')) {
        el.querySelector('input').insertAdjacentHTML('beforebegin', bar);
        continue;
      }
      if (el.matches('.acct')) {
        el.children[3]?.insertAdjacentHTML('beforeend', bar);
        el.querySelector('.pair')?.insertAdjacentHTML('beforeend', fingerprint(a));
        continue;
      }
      el.insertAdjacentHTML(
        'beforeend',
        '<div class="cardFoot">' +
          fingerprint(a) +
          bar +
          '<button class="turnCard" aria-pressed="false">Flip ↻</button></div><div hidden class="cardBack">' +
          e(a.type || a.firm) +
          ' · ' +
          e(a.size) +
          '<br>Opened ' +
          e(a.date || '—') +
          '<br>' +
          (active(a)
            ? 'P&L ' + fmt(r.value) + ' · Cushion ' + (dd ? fmt(r.headroom) : '—')
            : 'Closed ' + e(a.blownDate || '—') + ' · ' + e(a.reason || 'No cause')) +
          '<br>Target ' +
          (a.target ? fmt(a.target) : '—') +
          ' · Limit ' +
          (dd ? fmt(dd) : '—') +
          '</div>',
      );
      el.querySelector('.turnCard').onclick = (ev) => {
        const back = el.querySelector('.cardBack');
        back.hidden = !back.hidden;
        el.classList.toggle('backFace', !back.hidden);
        ev.target.setAttribute('aria-pressed', !back.hidden);
        ev.target.textContent = back.hidden ? 'Flip ↻' : 'Back ↻';
        if (motion())
          el.animate([{ transform: 'perspective(700px) rotateY(62deg)' }, { transform: 'none' }], 330);
      };
    }
  };
  new MutationObserver((records) => {
    if (
      records.some((r) =>
        [...r.addedNodes].some(
          (n) => n.nodeType === 1 && n.matches('article,.acct,.compact,#book,#rows,#list,section'),
        ),
      )
    )
      decorate();
  }).observe(main, { childList: true, subtree: true });
  decorate();
}
export function dial(clock) {
  const [h, m, s] = clock.split(':').map(Number);
  return (
    '<i class="timepiece" aria-hidden="true">' +
    [(h % 12) * 30 + m / 2, m * 6 + s / 10, s * 6]
      .map((deg) => '<i style="transform:rotate(' + deg + 'deg)"></i>')
      .join('') +
    '</i>'
  );
}
export function accountPath(i) {
  const a = db.accts[i],
    root = $('#editor .tradecard');
  if (!root || !a) return;
  const last = active(a) ? a.stage : a.closedFrom;
  const stagesDone = [
    'Opened',
    ...(last === 'eval' || a.s2 || a.passedDate ? ['eval'] : []),
    ...(a.s2 ? ['Step two'] : []),
    ...(a.passedDate || a.passed ? ['Passed'] : []),
    ...(last === 'funded' || last === 'live' ? [last] : []),
    ...(!active(a) ? ['failed'] : []),
  ];
  root.querySelector('.path').innerHTML = stagesDone
    .map((s) => '<span>' + e(stages[s] || s) + '</span>')
    .join('');
  const face = root.querySelector('.flipFace');
  const update = () => {
    if (face.querySelector('strong') && !face.querySelector('.finger'))
      face.insertAdjacentHTML('beforeend', fingerprint(a));
  };
  update();
  face.addEventListener('click', update);
}
function menu() {
  let box;
  function hide() {
    box?.remove();
    box = null;
  }
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!box?.contains(ev.target)) hide();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape' && box) {
        ev.stopPropagation();
        hide();
      }
    },
    true,
  );
  addEventListener(
    'scroll',
    (ev) => {
      if (!box?.contains(ev.target)) hide();
    },
    true,
  );
  addEventListener('resize', hide);
  document.addEventListener('contextmenu', (ev) => {
    hide();
    if (ev.target.closest('input,textarea,select,#deskFilm') || document.body.classList.contains('masked'))
      return;
    const el = ev.target.closest('[data-card],.row.acct,.gauge,.txn,.fc [data-date],svg.trend,.ranks');
    if (!el || el.closest('.plotView')) return;
    const actions = [];
    const add = (label, target) => {
      if (target) actions.push([label, () => target.click()]);
    };
    if (el.matches('.trend,.ranks')) {
      add('Expand chart', el.parentElement.querySelector('.zoomPlot'));
      add('Reset dates', el.closest('.focus,.mini>div')?.querySelector('[data-reset]'));
    } else if (el.matches('.txn')) add('Edit transaction', el);
    else if (el.dataset.date) {
      add('Day details', el);
      actions.push([
        'Open daily ledger',
        () => window.dispatchEvent(new CustomEvent('datepicked', { detail: el.dataset.date })),
      ]);
    } else {
      add('Account details', el.matches('.acct') ? el : el.querySelector('[data-do^="detail:"]'));
      add('Flip card', el.querySelector('.turnCard,[data-turn]'));
      add('Edit account', el.querySelector('[data-do^="edit:"]'));
    }
    if (!actions.length) return;
    ev.preventDefault();
    box = document.createElement('div');
    box.className = 'deskMenu';
    for (const [label, fn] of actions) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = () => {
        hide();
        fn();
      };
      box.append(button);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    cancel.onclick = hide;
    box.append(cancel);
    (el.closest('dialog') || document.body).append(box);
    box.style.left = Math.max(3, Math.min(innerWidth - box.offsetWidth - 8, ev.clientX)) + 'px';
    box.style.top = Math.max(3, Math.min(innerHeight - box.offsetHeight - 8, ev.clientY)) + 'px';
    box.firstChild.focus({ preventScroll: true });
  });
}
export function ambiance() {
  const h = new Date().getHours(),
    net = financialSummary().retainedCash;
  document.body.style.setProperty(
    '--daywash',
    h < 6 || h >= 20 ? '125,148,194' : h < 16 ? '220,204,176' : '222,164,112',
  );
  document.body.style.setProperty(
    '--netwash',
    net === 0 ? '160,162,175' : net > 0 ? '55,174,142' : '196,86,100',
  );
}
export function initTerminal() {
  ambiance();
  setInterval(ambiance, 60000);
  decorateAccounts();
  menu();
  let hover, raf;
  document.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse' || !motion() || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const host = ev.target.closest(
        '#main :is(.mini>div,.gauge,[data-card],.stat,.deskChapter),#editor .flipFace',
      );
      if (hover !== host) hover?.classList.remove('lit');
      hover = host;
      if (!host) return;
      const r = host.getBoundingClientRect();
      host.style.setProperty('--mx', ev.clientX - r.left + 'px');
      host.style.setProperty('--my', ev.clientY - r.top + 'px');
      host.classList.add('lit');
    });
  });
  const focus = (on) => {
    document.body.classList.toggle('deepFocus', on);
    $('#sidebar').inert = on || document.body.classList.contains('collapsed') || innerWidth <= 810;
    document.querySelectorAll('.focusDesk').forEach((b) => {
      b.textContent = on ? 'Exit focus' : 'Focus';
      b.setAttribute('aria-pressed', on);
    });
  };
  document.addEventListener('click', (ev) => {
    if (ev.target.closest('.focusDesk')) focus(!document.body.classList.contains('deepFocus'));
    else if (
      ev.target.closest('[data-do]') &&
      document.body.classList.contains('deepFocus') &&
      !ev.target.closest('dialog')
    )
      focus(false);
  });
  document.addEventListener('keydown', (ev) => {
    if (
      ev.key === 'Escape' &&
      document.body.classList.contains('deepFocus') &&
      !document.querySelector('dialog[open]')
    )
      focus(false);
  });
  new MutationObserver(() => {
    if (document.body.classList.contains('deepFocus') && !$('.focusDesk')) focus(false);
  }).observe($('#main'), { childList: true });
  document.addEventListener('change', (ev) => {
    if (!ev.target.closest('#entry')) return;
    const form = $('#entry');
    const { acct } = form.elements;
    if (acct && ev.target === acct) {
      form.querySelector('.entryContext')?.remove();
      const a = db.accts.find((r) => String(r.id) === acct.value);
      if (a && active(a) && !document.body.classList.contains('masked')) {
        const summary = document.createElement('div');
        summary.className = 'entryContext';
        const r = risk(a);
        summary.textContent =
          stages[a.stage] + ' · Balance ' + fmt(r.balance) + (a.dd ? ' · Cushion ' + fmt(r.headroom) : '');
        acct.closest('label').after(summary);
      }
    }
    if (!motion()) return;
    for (const el of form.querySelectorAll('.fields label'))
      if (
        el !== ev.target.closest('label') &&
        el.querySelector(
          '[name=type],[name=firm],[name=size],[name=target],[name=dd],[name=splitPercent],[name=acct]',
        )
      )
        el.animate(
          [
            { opacity: 0.65, translate: '0 4px' },
            { opacity: 1, translate: '0' },
          ],
          260,
        );
  });
}
