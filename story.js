import { db, demo, fmt, cash, day, today, total, received, active, stages, series, risk } from './model.js';
import { $, all, e, icon, btn, date, tool, muted } from './ui.js';
import { atmosphere, morph } from './atmosphere.js';
const gold = '#e6c688',
  mint = '#63d5ab';
let hidden = false,
  range = 90,
  metric = 'net';
const label = ['Overview', 'Performance', 'Accounts', 'Cash flow'];
const money = (n) => (hidden ? '••••••' : fmt(n));
const streams = () => ({
  net: cash(db),
  pnl: [...db.pnl, ...db.journal],
  optx: db.optx,
  payouts: db.payouts.filter(received),
  money: db.money,
  personal: db.personal,
});
const names = {
  net: 'True net profit',
  pnl: 'Trading P&L',
  optx: 'Options P&L',
  payouts: 'Received payouts',
  money: 'Trading costs',
  personal: 'Withdrawals',
};
const coords = (rows, w, h, pad = 0) => {
  const vals = rows.map((x) => x.value),
    hi = Math.max(...vals),
    lo = Math.min(...vals);
  return vals.map((v, i) => [
    (i * w) / Math.max(1, rows.length - 1),
    hi === lo ? h / 2 : h - pad - ((h - 2 * pad) * (v - lo)) / (hi - lo),
  ]);
};
function spark(k, c) {
  const rows = streams()
    [k].slice()
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(-30);
  const max = Math.max(...rows.map((x) => Math.abs(Number(x.amt ?? x.pnl ?? 0))), 1);
  const vals = rows.map((x) => ({ value: Number(x.amt ?? x.pnl ?? 0) / max }));
  if (hidden) return `<svg class="spark" viewBox="0 0 160 42" aria-hidden="true"><path d="M0 21H160" stroke="${c}" stroke-dasharray="3 6" opacity=".4"/></svg>`;
  if (vals.length < 2) vals.unshift({ value: 0 }, { value: 0 });
  const path = coords(vals, 160, 42, 4)
    .map((p) => p.join(','))
    .join(' ');
  return `<svg class="spark" viewBox="0 0 160 42" preserveAspectRatio="none"><defs><linearGradient id="f${k}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".24"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><polygon fill="url(#f${k})" points="0,42 ${path} 160,42"/><polyline points="${path}" fill="none" stroke="${c}" stroke-width="1.25" vector-effect="non-scaling-stroke" stroke-linejoin="round" /></svg>`;
}
const metrics = [
  ['payouts', 'Payouts', mint, 'arrow-down-left'],
  ['money', 'Trading costs', '#ddac75', 'credit-card'],
  ['personal', 'Withdrawals', '#90bcd6', 'arrow-up-right'],
  ['optx', 'Options P&L', '#c0a4e6', 'chart-candlestick'],
];
function overview() {
  const rows = cash(db),
    net = total(rows),
    delta = total(rows.filter((x) => x.date >= day(29) && x.date <= today));
  return `<div class="headline">
 <div class="kicker"><i></i>True net profit ${tool('privacy', hidden ? 'eye-off' : 'eye', 'Toggle overview amounts')}</div>
 <h1 class="number">${hidden ? '••••••' : fmt(net).replace(/(\.\d+)$/, '<span>$1</span>')}</h1>
 <div class="delta"><strong class="${delta < 0 ? 'red' : 'green'}">${icon(delta < 0 ? 'arrow-down-right' : 'arrow-up-right', 19)} ${delta > 0 && !hidden ? '+' : ''}${money(delta)}</strong> over the last 30 days</div>
 <button class="outline dive" data-do="chapter:1">Explore performance ${icon('arrow-down', 16)}</button>
 </div>
 <div class="figures">${metrics.map(([k, name, c, i]) => `<button data-do="metric:${k}" style="--c:${c}"><span>${icon(i, 17)} ${name}</span><b>${money(total(streams()[k]))}</b>${spark(k, c)}</button>`).join('')}</div>`;
}
// Decorative, sculptural candles: not a representation of market prices.
const candles = [
  [7, 77, 38, 0], [17, 66, 54, 1], [28, 72, 45, 0],
  [39, 53, 68, 0], [50, 61, 50, 1], [61, 40, 82, 0],
  [72, 47, 60, 1], [83, 28, 72, 0], [94, 19, 48, 0],
];
function sculpture() {
  return candles.map(([x,y,h,bear],i) => {
    const id = `metal${i}`;
    const palette = bear ? ['#332a20','#d0a76c','#69513a','#f4d9a2'] : ['#092c25','#75bfa1','#174d3e','#d3e9cc'];
    const top = 38 + (i % 3) * 9, bottom = 151 - (i % 2) * 13;
    return `<div class="barObject" style="left:${x}%;top:${y}%;height:${h}%;aspect-ratio:48/200;--delay:${i*65}ms">
      <svg viewBox="0 0 48 200" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(7px 14px 12px #0009)" aria-hidden="true">
        <defs><linearGradient id="${id}"><stop stop-color="${palette[0]}"/><stop offset=".18" stop-color="${palette[1]}"/><stop offset=".36" stop-color="${palette[2]}"/><stop offset=".79" stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs>
        <path d="M24 5V195" stroke="${palette[1]}" stroke-width="1.4"/>
        <path d="M24 5V${top} M24 ${bottom}V195" stroke="${palette[3]}" stroke-width=".45"/>
        <rect x="8" y="${top}" width="32" height="${bottom-top}" rx="2" fill="url(#${id})" stroke="${palette[1]}" stroke-width=".65"/>
        <path d="M8 ${top+5}L14 ${top}H40L34 ${top+5}Z" fill="${palette[3]}" opacity=".75"/>
        <path d="M12 ${top+7}V${bottom-5}" stroke="${palette[3]}" opacity=".65" stroke-width=".8"/>
        <path d="M34 ${top+5}V${bottom-4}" stroke="${palette[0]}" opacity=".9" stroke-width="2"/>
        <path d="M9 ${bottom-2}H39" stroke="${palette[1]}" opacity=".7"/>
      </svg>${[3,5,7].includes(i)?'<i></i>':''}</div>`;
  }).join('');
}
function chart() {
  let points = series(streams()[metric], range),
    xy = coords(points, 1000, 300, 15),
    path = xy.map((p) => hidden ? `${p[0]},150` : p.join(',')).join(' ');
  const change = points.at(-1).value - points[0].value;
  return `<div class="chartIntro"><div><div class="kicker"><i></i>Performance</div>
 <h2>${money(points.at(-1).value)}</h2>
 <span class="${change < 0 ? 'red' : 'green'}">${change >= 0 && !hidden ? '+' : ''}${money(change)}</span> <span class="sub">in this period</span></div>
 <div class="chartSelect"><select aria-label="Performance metric" id="metric">${Object.entries(names)
   .map(([k, n]) => `<option ${k === metric ? 'selected' : ''} value="${k}">${n}</option>`)
   .join('')}</select>
 <div class="pills">${[7, 30, 90, 365, 0].map((n) => btn('range:' + n, n === 365 ? '1Y' : n ? n + 'D' : 'All', '', range === n ? 'selected' : '')).join('')}</div></div></div>
 <div id="curve"><svg viewBox="0 0 1000 300" preserveAspectRatio="none">
 <defs><linearGradient id="shadeCurve" x2="0" y2="1"><stop stop-color="#bca36c" stop-opacity=".36"/><stop offset="1" stop-color="#bca36c" stop-opacity="0"/></linearGradient></defs>
 <polygon fill="url(#shadeCurve)" points="0,300 ${path} 1000,300"/><polyline fill="none" stroke="${gold}" stroke-width="2.5" vector-effect="non-scaling-stroke" pathLength="1" stroke-linejoin="round" points="${path}"/></svg>
 <div class="axis">${[0, 1, 2, 3, 4].map((i) => '<span>' + date(points[Math.round(((points.length - 1) * i) / 4)].date) + '</span>').join('')}</div>
 <div id="cursor"><i></i><output></output></div></div>
 <div class="chartFoot">${btn('ledger', 'Activity ledger', 'book-open')}<span>${points.length - 1} points · Select a date to see entries</span></div>`;
}
function bindChart() {
  const pts = series(streams()[metric], range),
    xy = coords(pts, 1000, 300, 15);
  $('#metric').onchange = (ev) => changeMetric(ev.target.value);
  const curve = $('#curve');
  const track = (ev) => {
    let rect = curve.getBoundingClientRect();
    let index = Math.round(
      Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)) * (pts.length - 1),
    );
    const p = pts[index],
      cursor = $('#cursor');
    cursor.style.left = xy[index][0] / 10 + '%';
    cursor.style.setProperty('--y', (hidden ? 150 : xy[index][1]) / 3 + '%');
    cursor.classList.toggle('flip', index > pts.length / 2);
    cursor.querySelector('output').textContent = date(p.date, true) + ' · ' + money(p.value);
    return p.date;
  };
  curve.onpointermove = track;
  curve.onclick = (ev) => window.dispatchEvent(new CustomEvent('datepicked', { detail: track(ev) }));
}
function changeMetric(k) {
  if (!Object.hasOwn(names, k)) return;
  metric = k;
  $('#performance').innerHTML = chart();
  bindChart();
}
function orbit() {
  let open = db.accts.filter(active);
  const groups = ['eval', 'funded', 'live'];
  return `<div class="orbInfo"><div class="kicker"><i></i>Account mix</div><h2>${open.length} active</h2>
 ${groups.map((k, i) => `<button data-do="phase:${k}"><i style="background:${[gold, mint, '#9cbcd7'][i]}"></i>${stages[k]}<b>${open.filter((x) => x.stage === k).length}</b>${icon('arrow-up-right')}</button>`).join('')}
 ${btn('accounts', 'All accounts', 'layers', 'outline')}</div>
 <div id="orrery"><div class="core">${icon('chart-candlestick', 45)}</div>${groups
   .map((k, i) => {
     let list = open.filter((x) => x.stage === k);
     return `<div class="orbit" style="--d:${46 + i * 25}%;--tone:${[gold, mint, '#9cbcd7'][i]};--period:${43 + i * 19}s">${list.map((a, j) => `<button data-do="detail:${db.accts.indexOf(a)}" title="${e(a.name)}" aria-label="${e(a.name)}" style="--a:${(j * 360) / list.length + 62 * i}deg"></button>`).join('')}</div>`;
   })
   .join('')}</div>`;
}
function flow() {
  let pay = total(streams().payouts),
    fees = total(db.money),
    wd = total(db.personal),
    net = total(cash(db));
  const max = Math.max(Math.abs(net), pay, fees, wd, 1);
  return `<div class="flowIntro"><div class="kicker"><i></i>Cash flow</div><h2>Where it <em>goes.</em></h2><p>Received payouts, less trading costs and personal withdrawals. Options stay separate.</p>${btn('analytics', 'Explore analytics', 'chart-no-axes-combined', 'outline')}</div>
 <div class="river">${[
   ['Received payouts', pay, 'payouts'],
   ['Trading costs', -fees, 'money'],
   ['Withdrawals', -wd, 'personal'],
   ['True net profit', net, 'net'],
 ]
   .map(
     ([name, v, k]) =>
       `<button data-do="metric:${k}"><span>${name}</span><b>${money(v)}</b><div><i style="width:${hidden ? 0 : (Math.abs(v) / max) * 100}%;--color:${v < 0 ? '#c38774' : k === 'net' ? mint : gold}"></i></div></button>`,
   )
   .join('')}</div>`;
}

export function jump(i, instant = false) {
  i = Math.max(0, Math.min(3, Number(i) || 0));
  const y = (i * ($('#story').offsetHeight - $('#stage').offsetHeight)) / 3;
  scrollTo({ top: y, behavior: instant || muted() ? 'instant' : 'smooth' });
}
export function storyAction(action, key) {
  if (action === 'chapter') jump(+key);
  if (action === 'range') {
    range = +key;
    changeMetric(metric);
  }
  if (action === 'metric') {
    changeMetric(key);
    jump(1);
  }
  if (action === 'privacy') {
    hidden = !hidden;
    $('#intro').innerHTML = overview();
    changeMetric(metric);
    $('#flow').innerHTML = flow();
  }
}
export function mountStory() {
  $('#main').innerHTML = `<div id="story"><div id="stage">
 <canvas id="night"></canvas><div id="vignette"></div><canvas id="threads"></canvas>
 <div id="sculpture" aria-hidden="true">${sculpture()}</div>
 <div class="chapter" id="intro">${overview()}</div>
 <div class="chapter" id="performance">${chart()}</div>
 <div class="chapter" id="accounts">${orbit()}</div>
 <div class="chapter" id="flow">${flow()}</div>
 <nav id="markers" aria-label="Story chapters">${label.map((name, i) => `<button data-do="chapter:${i}" title="${name}" aria-label="${name}"><i></i></button>`).join('')}</nav>
 <div id="stageFoot"><button class="mode" data-do="data"><i></i>${demo ? 'Demo mode' : 'My desk'} ${icon('chevron-down', 13)}</button>
 <button id="scrollCue" data-do="chapter:1"><i></i><span>Scroll to explore</span></button><div class="step"><b>01</b><span></span>04</div></div>
 </div></div>`;
  const cleanup = atmosphere($('#night'));
  bindChart();
  const sections = all('.chapter'),
    bars = all('.barObject'),
    markers = all('#markers button'),
    rocks = $('#sculpture'),
    stage = $('#stage'),
    story = $('#story');
  const sat = (x) => Math.max(0, Math.min(x, 1)),
    smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
  let frame,
    previous = -1,
    settle;
  const threads = $('#threads');
  function size() {
    threads.width = stage.clientWidth;
    threads.height = stage.clientHeight;
  }
  size();
  window.addEventListener('resize', size);
  function draw() {
    frame = 0;
    const t = 3 * sat(scrollY / Math.max(1, story.offsetHeight - stage.offsetHeight)),
      here = Math.round(t),
      reduce = muted();
    if (!reduce) morph(threads, t);
    else threads.getContext('2d').clearRect(0,0,threads.width,threads.height);
    const zoom = reduce ? 0 : sat(t / 0.83),
      amount = 1 + zoom * zoom * (3.2 + zoom ** 4 * 30);
    if (here !== previous) {
      sections.forEach((s, i) => (s.inert = i !== here));
      markers.forEach((b, i) => b.classList.toggle('here', i === here));
      $('.step b').textContent = '0' + (here + 1);
      $('#scrollCue').dataset.do = 'chapter:' + ((here + 1) % 4);
      $('#scrollCue span').textContent = here === 3 ? 'Back to top' : 'Scroll to explore';
      stage.dataset.scene = here;
      previous = here;
    }
    rocks.style.opacity = 1 - smooth((t - 0.5) / 0.28);
    rocks.style.visibility = t > 0.8 ? 'hidden' : 'visible';
    if (t < 0.82) {
      rocks.style.transform = `translate3d(${(stage.clientWidth < 720 ? -5 : -49) * smooth(zoom)}%,${zoom * 14}%,0) scale(${amount})`;
      bars.forEach(
        (el, i) =>
          (el.style.transform = `translate(-50%,-50%) translate3d(${(i - 5) * zoom * 17}%,${(5 - i) * zoom * 10}%,0)`),
      );
    }
    $('#night').style.opacity = 1 - 0.53 * smooth(t / 0.85);
    $('#vignette').style.opacity = smooth(t / 0.9);
    sections.forEach((s, i) => {
      const dist = t - i,
        alpha = i === 0 ? 1 - smooth(t / 0.43) : 1 - smooth((Math.abs(dist) - 0.22) / 0.36);
      s.style.opacity = alpha;
      s.style.visibility = alpha < 0.001 ? 'hidden' : 'visible';
      if (!reduce && alpha > 0)
        s.style.transform = `translate3d(0,${-dist * 12}%,0) scale(${1 + (dist > 0 ? 0.42 : 0.28) * dist})`;
    });
    $('#curve polyline').style.strokeDashoffset = 1 - smooth((t - 0.43) / 0.53);
    $('#orrery').style.transform = reduce
      ? 'none'
      : `rotate(${(t - 2) * 125}deg) scale(${0.5 + smooth((t - 1.4) / 0.59) * 0.5})`;
    $('.river').style.setProperty('--fill', smooth((t - 2.48) / 0.49));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
    clearTimeout(settle);
    settle = setTimeout(() => {
      const t = 3 * sat(scrollY / Math.max(1, story.offsetHeight - stage.offsetHeight));
      if (Math.abs(t - Math.round(t)) > 0.235 && !document.querySelector('dialog[open]')) jump(Math.round(t));
    }, 650);
  }
  function follow(ev) {
    if (muted() || ev.pointerType !== 'mouse' || scrollY > innerHeight * 0.22) return;
    rocks.style.translate =
      (ev.clientX / innerWidth - 0.5) * 12 + 'px ' + (ev.clientY / innerHeight - 0.5) * 8 + 'px';
  }
  stage.addEventListener('pointermove', follow);
  draw();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  return () => {
    cleanup();
    clearTimeout(settle);
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('resize', size);
    stage.removeEventListener('pointermove', follow);
  };
}
