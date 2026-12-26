import { db, fmt, received } from './model.js?v=prop2';
import { e, muted } from './ui.js';
const source = new WeakMap(),
  bound = new WeakMap(),
  motion = () => !muted() && !document.body.classList.contains('still');
let pending = [],
  previous = new Map();
export function remember(selection, all, a, b) {
  source.set(selection, { all, a, b });
  return selection;
}
export function track(rows, series, masked) {
  if (masked) return '';
  return 'data-series="' + (pending.push({ ...source.get(rows), series }) - 1) + '"';
}
const NS = 'http://www.w3.org/2000/svg';
function shape(svg, tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  svg.append(el);
  return el;
}
const xy = (line) => Array.from(line.points, (p) => [p.x, p.y]);
function sample(points, t) {
  const f = t * (points.length - 1),
    i = Math.floor(f);
  return points[i].map((n, k) => n + ((points[i + 1]?.[k] ?? n) - n) * (f - i));
}
export function linkCharts(deck, page) {
  const next = new Map();
  for (const svg of deck.querySelectorAll('.trend[data-series]')) {
    const data = pending[svg.dataset.series];
    if (!data) continue;
    bound.set(svg, data);
    const card = svg.closest('.mini>div'),
      key =
        page +
        '-' +
        svg.closest('.leaf').querySelector('h2').textContent +
        '-' +
        (card?.querySelector('[data-do]')?.dataset.do || 'main');
    const path = svg.querySelector('polyline'),
      points = xy(path),
      old = previous.get(key);
    next.set(key, points);
    path.style.animation = 'none';
    const last = points.at(-1);
    shape(svg, 'circle', { class: 'beacon', cx: last[0], cy: last[1], r: card ? 6 : 5 });
    if (!card) ribbon(svg, data.series, points);
    if (!old || !motion() || String(old) === String(points)) continue;
    const count = Math.min(320, Math.max(old.length, points.length));
    const frames = Array.from({ length: count }, (_, i) => [
      sample(old, i / (count - 1)),
      sample(points, i / (count - 1)),
    ]);
    const area = svg.querySelector('polygon'),
      start = performance.now();
    function tween(now) {
      if (!svg.isConnected) return;
      const t = 1 - (1 - Math.min(1, (now - start) / 460)) ** 3;
      const line = t >= 1 ? points : frames.map(([a, b]) => a.map((v, i) => v + (b[i] - v) * t));
      path.setAttribute('points', line.join(' '));
      area.setAttribute('points', line.join(' ') + ' 590,214 10,214');
      if (t < 1) requestAnimationFrame(tween);
      else svg.classList.remove('reshaping');
    }
    svg.classList.add('reshaping');
    tween(start);
  }
  previous = next;
  pending = [];
}
function ribbon(svg, series, points, complete = true) {
  const width = 580 / series.length;
  series.forEach(([, n], i) => {
    const xx = points[i + 1][0],
      left = (points[i][0] + xx) / 2,
      right = i + 2 < points.length ? (xx + points[i + 2][0]) / 2 : complete ? 590 : xx;
    shape(svg, 'rect', {
      x: left,
      y: 281,
      width: Math.max(0.35, right - left - Math.min(0.8, width / 4)),
      height: 3,
      opacity: 0.7,
      fill: n === 0 ? '#888' : n > 0 ? '#62c9a6' : '#ce8086',
    });
  });
}
const daily = (rows) => {
  const m = new Map();
  for (const r of rows) m.set(r.date, (m.get(r.date) || 0) + Math.round(100 * (r.amt ?? r.pnl ?? 0)));
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([d, n]) => [d, n / 100]);
};
function events() {
  const out = new Map();
  function add(date, n) {
    if (!date) return;
    const a = out.get(date) || [];
    a.push(n);
    out.set(date, a);
  }
  for (const a of db.accts) {
    add(a.passedDate, (a.name || a.firm) + ' passed');
    add(a.blownDate, (a.name || a.firm) + ' closed');
  }
  for (const x of db.payouts.filter(received)) add(x.date, 'Payout ' + fmt(x.amt));
  for (const x of db.money) add(x.date, 'Cost ' + fmt(x.amt));
  return out;
}
export function inspectChart(dialog, plot, copy) {
  const data = bound.get(plot);
  if (!data) return;
  if (!data.all.length) return;
  const { all, series } = data,
    history = daily(all),
    dates = history.map(([d]) => d);
  if (!dates.length) return;
  const toolbar = document.createElement('section');
  toolbar.className = 'lab';
  toolbar.innerHTML =
    '<div><button class="play">Replay</button><input type="range" min="1" aria-label="History position"><button class="compare">Compare</button><button class="marks">Desk events</button></div><div class="ranges" hidden></div><output></output>';
  copy.before(toolbar);
  const q = (s) => toolbar.querySelector(s),
    slider = q('input'),
    output = q('output'),
    ranges = q('.ranges');
  const first = dates[0];
  const a = data.a || series[0][0],
    b = data.b || series.at(-1)[0],
    prev = new Date(Date.parse(a) - 86400000).toISOString().slice(0, 10);
  const prior =
    prev >= first
      ? [
          new Date(Math.max(Date.parse(first), Date.parse(prev) - (Date.parse(b) - Date.parse(a))))
            .toISOString()
            .slice(0, 10),
          prev,
        ]
      : [first, dates[Math.floor((dates.length - 1) / 2)]];
  ranges.innerHTML = [a, b, ...prior]
    .map(
      (d, i) =>
        '<label>' +
        ['A from', 'A to', 'B from', 'B to'][i] +
        '<input type="date" value="' +
        e(d) +
        '"></label>',
    )
    .join('');
  let A = series,
    B = [],
    playing = false,
    markers = false,
    raf,
    start;
  const milestones = events();
  copy.setAttribute(
    'aria-label',
    'Cumulative results by elapsed period. A in ivory, B in blue. Gold points show desk events.',
  );
  function pause() {
    cancelAnimationFrame(raf);
    playing = false;
    q('.play').textContent = 'Replay';
  }
  dialog.addEventListener('close', pause);
  function select() {
    pause();
    const [w, x, y, z] = Array.from(ranges.querySelectorAll('input'), (el) => el.value);
    A = ranges.hidden ? series : history.filter(([d]) => d >= w && d <= x);
    B = ranges.hidden ? [] : history.filter(([d]) => d >= y && d <= z);
    slider.max = Math.max(1, A.length);
    slider.value = slider.max;
    slider.disabled = q('.play').disabled = !A.length;
    render();
  }
  function render() {
    dialog.querySelector('.chartHint')?.remove();
    copy.replaceChildren();
    if (!A.length) {
      output.textContent = 'No entries in A. Adjust the dates.';
      return;
    }
    const running = (rows) => {
      let n = 0;
      return rows.map(([d, v]) => [d, v, (n += Math.round(v * 100)) / 100]);
    };
    const main = running(A),
      second = running(B),
      values = [0, ...main.concat(second).map((x) => x[2])],
      lo = Math.min(...values),
      hi = Math.max(...values);
    const y = (v) => 12 + (202 * (hi - v)) / (hi - lo || 1);
    const limit = +slider.value;
    const shown = main.slice(0, limit),
      other = second.slice(0, Math.ceil((limit / main.length) * second.length));
    const end = shown.at(-1);
    output.textContent =
      'A   ' +
      end[0] +
      '   ' +
      fmt(end[2]) +
      (ranges.hidden
        ? ''
        : other.length
          ? '     /     B   ' +
            other.at(-1)[0] +
            '   ' +
            fmt(other.at(-1)[2]) +
            '   ·   Δ ' +
            fmt(end[2] - other.at(-1)[2])
          : '    /    No entries in B');
    shape(copy, 'line', { x1: 10, x2: 590, y1: y(0), y2: y(0), stroke: 'currentColor', opacity: 0.24 });
    function trace(rows, full, color, primary) {
      if (!rows.length) return;
      const span = Date.parse(full.at(-1)[0]) - Date.parse(full[0][0]) + 86400000;
      const px = (d) => 10 + (580 * (Date.parse(d) - Date.parse(full[0][0]) + 86400000)) / span;
      const pts = [[10, y(0)], ...rows.map(([d, , v]) => [px(d), y(v)])];
      if (primary) {
        shape(copy, 'polygon', {
          points: pts.join(' ') + ' ' + pts.at(-1)[0] + ',214 10,214',
          fill: color,
          opacity: 0.055,
        });
        const peak = Math.max(1, ...full.map((r) => Math.abs(r[1])));
        rows.forEach(([, v], i) => {
          const h = (Math.abs(v) * 47) / peak;
          shape(copy, 'rect', {
            x: pts[i + 1][0] - 1,
            y: 277 - h,
            height: h,
            width: Math.max(1, Math.min(4, 400 / full.length)),
            fill: v < 0 ? '#cf8585' : color,
            opacity: 0.45,
          });
        });
        ribbon(copy, rows, pts, rows.length === full.length);
      }
      shape(copy, 'polyline', {
        points: pts.join(' '),
        stroke: color,
        'stroke-width': 2.3,
        fill: 'none',
        'vector-effect': 'non-scaling-stroke',
      });
      rows.forEach(([d, v, n], i) => {
        const [x, cy] = pts[i + 1];
        const g = shape(copy, 'g', {
          'data-tip': (primary ? 'A' : 'B') + '  ' + d + ' · ' + fmt(v) + ' · Running ' + fmt(n),
        });
        shape(g, 'circle', { cx: x, cy, r: i === rows.length - 1 ? 4 : 1.8, fill: color });
      });
      if (markers && primary) {
        for (const [d, labels] of milestones) {
          if (d < rows[0][0] || d > rows.at(-1)[0]) continue;
          const x = px(d),
            g = shape(copy, 'g', { 'data-tip': d + ' · ' + labels.join(' · ') });
          shape(g, 'line', { x1: x, x2: x, y1: 12, y2: 224, stroke: '#d6b487', opacity: 0.24 });
          shape(g, 'circle', { cx: x, cy: 224, r: 3, fill: '#e6c284' });
        }
      }
    }
    trace(shown, main, 'currentColor', true);
    trace(other, second, '#84b8cb', false);
  }
  slider.oninput = () => {
    pause();
    render();
  };
  q('.compare').onclick = (ev) => {
    ranges.hidden = !ranges.hidden;
    ev.target.setAttribute('aria-pressed', !ranges.hidden);
    select();
  };
  ranges.onchange = select;
  q('.marks').onclick = (ev) => {
    markers = !markers;
    ev.target.setAttribute('aria-pressed', markers);
    render();
  };
  q('.play').onclick = () => {
    if (playing) return pause();
    if (+slider.value >= A.length) slider.value = 1;
    playing = true;
    q('.play').textContent = 'Pause';
    start = performance.now();
    const base = +slider.value;
    let last = 0;
    function frame(now) {
      if (now - last < 55) {
        raf = requestAnimationFrame(frame);
        return;
      }
      last = now;
      const v = Math.min(A.length, base + Math.floor(((now - start) * A.length) / 6500));
      if (v !== +slider.value) {
        slider.value = v;
        render();
      }
      if (v === A.length) return pause();
      raf = requestAnimationFrame(frame);
    }
    render();
    frame(start);
  };
  select();
}
