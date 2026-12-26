import { inspectChart } from './chart-tools.js?v=1';
import { muted } from './ui.js';
import { db, paid } from './model.js?v=prop2';
const layoutKey = 'pd.dashboard.layout';
const charts =
  '.trend,.ranks,.candles,.ibars,.marketFrame,.heatmap,.rollChart,.allocChart,.reportLine,.candlebook,.yearmap,.falls,.treemap,.plates';
function expand(plot) {
  const d = document.createElement('dialog');
  d.className = 'plotView';
  const close = document.createElement('button');
  close.textContent = 'Close ×';
  close.onclick = () => d.close();
  const heading = document.createElement('h2');
  heading.textContent =
    plot.title ||
    plot.closest('.mini>div')?.querySelector('[data-do]')?.textContent ||
    plot.closest('.leaf')?.querySelector('h2')?.textContent ||
    plot.parentElement.querySelector('h3')?.textContent ||
    'Chart';
  const copy = plot.cloneNode(true);
  copy.removeAttribute('id');
  if (copy.matches('.treemap,.falls,.yearmap,.candlebook,.plates'))
    heading.textContent = plot.closest('details')?.querySelector('summary')?.textContent || 'Report';
  if (copy.matches('.reportLine'))
    heading.textContent =
      plot.previousElementSibling?.previousElementSibling?.textContent || 'Account history';
  copy.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => d.close()));
  copy.querySelectorAll('.guide').forEach((el) => el.remove());
  copy.classList.remove('reshaping');
  d.append(close, heading, copy);
  document.body.append(d);
  d.onclose = () => d.remove();
  d.showModal();
  if (plot.matches('.trend')) inspectChart(d, plot, copy);
  close.focus();
}
function arrange(grid) {
  const cards = [...grid.children];
  cards.forEach((c, i) => {
    if (localStorage.getItem('pd.mini' + i) === 'off') c.style.display = 'none';
  });
  const visible = cards.filter((c) => !c.style.display).length;
  grid.style.setProperty('--visible', visible);
  if (!visible) grid.style.display = 'none';
  let order = [];
  try {
    order = JSON.parse(localStorage.getItem(layoutKey) || '[]');
  } catch {}
  const defaults = cards.map((_, i) => i);
  if (Array.isArray(order) && order.length === 4 && cards.length === 5) order.push(4);
  if (!Array.isArray(order) || order.slice().sort().join() !== defaults.join()) order = defaults;
  const paint = () => order.forEach((i) => grid.append(cards[i]));
  paint();
  function swap(i, j) {
    const a = order.indexOf(i),
      b = order.indexOf(j);
    if (a < 0 || b < 0) return;
    [order[a], order[b]] = [order[b], order[a]];
    const boxes = cards.map((c) => c.getBoundingClientRect());
    paint();
    if (!muted() && !document.body.classList.contains('still'))
      cards.forEach((c, n) => {
        const b = c.getBoundingClientRect();
        c.animate(
          [{ translate: boxes[n].x - b.x + 'px ' + (boxes[n].y - b.y) + 'px' }, { translate: '0 0' }],
          { duration: 340, easing: 'ease-out' },
        );
      });
    localStorage.setItem(layoutKey, JSON.stringify(order));
  }
  let dragged;
  cards.forEach((c, i) => {
    const grip = document.createElement('button');
    grip.className = 'grip';
    grip.textContent = '⠿';
    grip.title = 'Drag to swap or click to move right';
    grip.setAttribute(
      'aria-label',
      'Move ' + c.querySelector('button').textContent + ' one position forward',
    );
    grip.onclick = () => {
      const active = order.filter((id) => cards[id].style.display !== 'none');
      if (active.length > 1) swap(i, active[(active.indexOf(i) + 1) % active.length]);
      grip.focus();
    };
    c.prepend(grip);
    c.draggable = true;
    c.ondragstart = (ev) => {
      dragged = i;
      ev.dataTransfer.setData('text/plain', String(i));
    };
    c.ondragend = () => (dragged = undefined);
    c.ondragover = (ev) => {
      if (dragged != null) ev.preventDefault();
    };
    c.ondrop = (ev) => {
      ev.preventDefault();
      swap(dragged, i);
      dragged = undefined;
    };
  });
}
function animate(el) {
  const final = el.textContent;
  if (!/^-?\$[\d,]+\.\d\d$/.test(final) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.innerHTML = final.replace(/(\$|\.\d\d$)/g, '<em>$1</em>');
  if (document.body.classList.contains('still')) return;
  const parts = [...el.childNodes];
  for (const piece of parts) {
    if (piece.nodeType !== 3) continue;
    const digits = document.createDocumentFragment();
    for (const ch of piece.textContent) {
      if (!/\d/.test(ch)) {
        digits.append(ch);
        continue;
      }
      const cell = document.createElement('span');
      cell.className = 'wheelDigit';
      cell.textContent = ch;
      cell.dataset.prior = String((+ch + 9) % 10);
      digits.append(cell);
    }
    piece.replaceWith(digits);
  }
  el.querySelectorAll('.wheelDigit').forEach((d, i) => (d.style.animationDelay = i * 27 + 'ms'));
}
function countdown() {
  const cards = db.debts.filter((a) => a.cardBalance === true && a.total > paid(a));
  if (!cards.length) return;
  const panel = document.createElement('section');
  panel.className = 'payclock';
  panel.innerHTML =
    '<h3>Debt-free countdown</h3><p>Monthly payments start next month. Interest accrues monthly at your entered APR. No new spending or fees. Adjust payments to preview only.</p>' +
    cards
      .map(
        (a, i) =>
          `<label><span></span><input type="number" min="0" step=".01" aria-label="Monthly payment in dollars" value="${Number(a.minPay) || 0}"><output></output></label>`,
      )
      .join('') +
    '<strong></strong>';
  const labels = [...panel.querySelectorAll('label')];
  labels.forEach(
    (l, i) => (l.firstChild.textContent = cards[i].name + ' · ' + Number(cards[i].rate || 0) + '% APR'),
  );
  const date = (m) =>
    new Date(new Date().getFullYear(), new Date().getMonth() + m, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  panel.oninput = () => {
    let longest = 0;
    labels.forEach((l, i) => {
      const a = cards[i],
        payment = Math.round(l.querySelector('input').valueAsNumber * 100),
        rate = Number(a.rate || 0) / 1200;
      let left = Math.round((a.total - paid(a)) * 100),
        months = 0;
      while (left > 0 && months < 1200 && payment > Math.round(left * rate)) {
        left += Math.round(left * rate) - payment;
        months++;
      }
      l.querySelector('output').textContent =
        left > 0
          ? months === 1200
            ? 'Over 100 years'
            : 'Increase payment to cover interest'
          : months + ' mo · ' + date(months);
      longest = left > 0 ? Infinity : Math.max(longest, months);
    });
    panel.querySelector('strong').textContent = isFinite(longest)
      ? 'All cards paid by ' + date(longest)
      : 'Adjust payments for a complete estimate.';
  };
  panel.oninput();
  document.querySelector('#main').append(panel);
}
const seen = new WeakSet();
function update() {
  const main = document.querySelector('#main');
  function each(selector, fn) {
    main.querySelectorAll(selector).forEach((el) => {
      if (!seen.has(el)) {
        seen.add(el);
        fn(el);
      }
    });
  }
  each('.mini', arrange);
  each(charts, (plot) => {
    const btn = document.createElement('button');
    btn.textContent = '⛶';
    btn.title = 'Expand chart';
    btn.setAttribute('aria-label', btn.title);
    btn.className = 'zoomPlot';
    btn.onclick = () => expand(plot);
    if (plot.matches('.marketFrame')) {
      btn.classList.add('marketZoom');
      btn.textContent = '⛶ Expand ' + plot.title;
      plot.before(btn);
      return;
    }
    if (plot.matches('.reportLine,.candlebook,.yearmap,.falls,.treemap,.plates')) {
      btn.classList.add('reportZoom');
      plot.before(btn);
      return;
    }
    if (plot.parentElement.matches('.focus')) {
      const host = plot.parentElement;
      const bar = host.querySelector(':scope > .quick') || host.querySelector(':scope > .period');
      if (bar) {
        btn.classList.add('inlineExpand');
        bar.append(btn);
        return;
      }
      const tools = document.createElement('div');
      tools.className = 'plotActions';
      btn.classList.add('inlineExpand');
      tools.append(btn);
      plot.before(tools);
      return;
    }
    plot.parentElement.classList.add('plotHost');
    plot.before(btn);
  });
  each('.big strong,.mini strong,#intel h3,.goalNumber', animate);
  if (document.body.dataset.page === 'vault') each('h1', countdown);
}
new MutationObserver((records) => {
  if (records.some((r) => [...r.addedNodes].some((x) => x.nodeType === 1))) update();
}).observe(document.querySelector('#main'), { childList: true, subtree: true });
let tip, hot, guide, horizontal;
function hideTip() {
  guide?.remove();
  horizontal?.remove();
  hot?.classList.remove('hot');
  tip?.remove();
  hot = null;
}
document.addEventListener('pointermove', (ev) => {
  const chart = ev.target.closest('svg.trend');
  if (!chart) {
    hideTip();
    return;
  }
  const rect = chart.getBoundingClientRect(),
    x = ((ev.clientX - rect.left) * 600) / rect.width;
  const pt =
    ev.target.closest('g[data-tip]') ||
    [...chart.querySelectorAll('g[data-tip]')].reduce(
      (a, g) =>
        Math.abs(g.lastElementChild.cx.baseVal.value - x) <
        Math.abs((a?.lastElementChild.cx.baseVal.value ?? 1e5) - x)
          ? g
          : a,
      null,
    );
  if (!pt) return hideTip();
  if (pt !== hot || !tip?.isConnected) {
    hideTip();
    hot = pt;
    pt.classList.add('hot');
    guide = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const [k, v] of Object.entries({
      class: 'guide',
      x1: pt.lastElementChild.cx.baseVal.value,
      x2: pt.lastElementChild.cx.baseVal.value,
      y1: 8,
      y2: 280,
    }))
      guide.setAttribute(k, v);
    horizontal = guide.cloneNode();
    horizontal.setAttribute('x1', 10);
    horizontal.setAttribute('x2', 590);
    for (const y of ['y1', 'y2']) horizontal.setAttribute(y, pt.lastElementChild.cy.baseVal.value);
    chart.append(guide, horizontal);
    tip = document.createElement('div');
    tip.className = 'chartHint';
    tip.textContent = pt.dataset.tip.split(' · ').join('\n');
    (chart.closest('dialog') || document.body).append(tip);
  }
  tip.style.left = Math.max(4, Math.min(innerWidth - tip.offsetWidth - 5, ev.clientX + 10)) + 'px';
  tip.style.top =
    Math.max(4, Math.min(innerHeight - tip.offsetHeight - 4, ev.clientY - tip.offsetHeight - 10)) + 'px';
});
for (const evt of ['click', 'wheel', 'contextmenu', 'keydown']) document.addEventListener(evt, hideTip, true);
// A morph moves SVG children under a stationary cursor. Only leaving
// the chart itself should dismiss its crosshair.
document.addEventListener(
  'pointerleave',
  (ev) => {
    if (ev.target === document || ev.target === hot?.ownerSVGElement) hideTip();
  },
  true,
);
