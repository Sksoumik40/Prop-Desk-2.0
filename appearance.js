import { db, fmt, total, received, day, active, risk, cash, combined, series, demo } from './model.js?v=prop2';
import { e, btn, modal, muted } from './ui.js';
const $ = (s) => document.querySelector(s);
const themes = ['Carbon', 'Emerald', 'Sapphire', 'Bordeaux', 'Titanium', 'Ivory', 'Automatic'];
const colors = ['#f3ebdd', '#e3bb63', '#9ccbb6', '#94b4e7', '#e39b91', '#bea0ce', '#aec4c7'];
const read = (k, d = '') => localStorage.getItem('pd.' + k) ?? d;
const put = (k, v) => localStorage.setItem('pd.' + k, v);
let fx;
const power = () => (muted() ? 0 : Number(read('power', '1')));
function style() {
  const t = read('theme', 'Carbon');
  document.body.dataset.theme =
    t === 'Automatic' ? (matchMedia('(prefers-color-scheme:light)').matches ? 'Ivory' : 'Carbon') : t;
  document.body.style.setProperty(
    '--gold',
    read('accent') || (document.body.dataset.theme === 'Ivory' ? '#715622' : 'var(--ink)'),
  );
  document.body.classList.toggle('still', !power());
  fx?.postMessage({ power: power() });
}
function effect() {
  const canvas = document.createElement('canvas');
  canvas.id = 'dust';
  canvas.ariaHidden = 'true';
  if (!canvas.transferControlToOffscreen) return;
  document.body.append(canvas);
  fx = new Worker('./sparkle.js?v=terminal1');
  const off = canvas.transferControlToOffscreen();
  fx.postMessage({ canvas: off }, [off]);
  const size = () => fx.postMessage({ w: innerWidth, h: innerHeight });
  size();
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => fx.postMessage({ power: document.hidden ? 0 : power() }));
}
function award(event, title, receipt) {
  document.querySelectorAll(".award,.welcome").forEach(n=>n.remove());
  if (!power() || read(event) === 'off') return;
  if (event !== 'failure') fx?.postMessage({ event });
  const el = document.createElement('div');
  el.className = 'award ' + event;
  el.textContent = document.body.classList.contains('masked') ? 'Saved' : title;
  if(receipt && !document.body.classList.contains('masked')){
    el.classList.add('receipt')
    const terms=receipt.requestedAmount ? fmt(receipt.requestedAmount)+' × '+receipt.splitPercent+'%':'Received'
    el.innerHTML='<small>PAYMENT RECEIVED</small><b>'+fmt(receipt.amt)+'</b><span>'+e(terms)+' · '+e(receipt.date)+'</span>'
  }
  document.body.append(el)
  setTimeout(()=>el.remove(),receipt?3650:2450);
}
export function celebrate(old) {
  const paid = (d) => total(d.payouts.filter(received));
  const pass = db.accts.find((a) => a.passed && !old.accts.find((x) => x.id === a.id)?.passed && active(a));
  const failed = db.accts.find((a) => !active(a) && old.accts.some((x) => x.id === a.id && active(x)));
  const payout = db.payouts.find((x) => received(x) && !old.payouts.some((y) => x.id === y.id && received(y)));
  const hit = [100000, 50000, 25000, 10000, 5000, 1000].find(
    (v) => (paid(old) < v && paid(db) >= v) || (total(cash(old)) < v && total(cash(db)) >= v),
  );
  if (failed) {
    award('failure', '◇ Account closed');
    if (!failed.reason)
      modal(
        'Closure reason',
        `<p>${e(failed.name)} · Saved in the archive.</p><div class="choices">${['Trailing drawdown', 'Daily loss limit', 'Rule violation', 'Expired', 'Other'].map((s, i) => btn('cause:' + db.accts.indexOf(failed) + ':' + i, s, 'arrow-right')).join('')}${btn('close', 'Skip', 'x')}</div>`,
      );
  } else if (pass) award('pass', '✦ Evaluation passed');
  else if(payout)award('payout','Payout received',payout)
  else if(hit)award('payout','✦ '+fmt(hit)+' milestone');
  else if (combined().some((x) => !old.pnl.some((y) => y.id === x.id))) {
    const best = (rows) =>
      Math.max(
        0,
        ...Object.values(
          rows.reduce((a, x) => {
            if (['live', 'funded'].includes(x.phase)) a[x.date] = (a[x.date] || 0) + Number(x.pnl ?? x.amt);
            return a;
          }, {}),
        ),
      );
    if (best(db.pnl) > best(old.pnl)) award('payout', '✦ Personal best · Trading day');
  }
  document.body.classList.add('savedEntry');
  setTimeout(() => document.body.classList.remove('savedEntry'), 800);
}
export function rail() {
  const p = db.pnl.filter((x) => x.phase === 'live' || x.phase === 'funded');
  const curve = series(p, 30),
    lo = Math.min(...curve.map((x) => x.value)),
    hi = Math.max(...curve.map((x) => x.value));
  const profile = document.createElement('div');
  profile.id = 'profile';
  const latest = combined().filter((x) => x.date === day());
  const good = total(latest) >= 0;
  const watch = db.accts.filter((a) => active(a) && a.dd).sort((a, b) => risk(a).headroom - risk(b).headroom)[0];
  document.body.dataset.risk = watch && risk(watch).headroom < watch.dd * 0.2 ? 'danger' : good ? 'up' : 'down';
  profile.innerHTML = `${e(read('name', 'My desk'))} · ${day().slice(5)} <svg viewBox="0 0 86 20" width="62"><polyline fill="none" stroke="currentColor" points="${curve.map((x, i) => [(i * 85) / (curve.length - 1 || 1), 18 - (16 * (x.value - lo)) / (hi - lo || 1)]).join(' ')}"/></svg>`;
  $('#clocks').after(profile);

  for (const [id, stage] of Object.entries({
    evals: 'eval',
    funded: 'funded',
    live: 'live',
    payouts: 'pending',
    accounts: 'all',
  })) {
    const count =
      stage === 'pending'
        ? db.payouts.filter((x) => !received(x)).length
        : db.accts.filter((a) => (stage === 'all' ? active(a) : a.stage === stage)).length;
    $('#primary [data-do="' + id + '"]').insertAdjacentHTML(
      'beforeend',
      '<small class="navCount">' + count + '</small>',
    );
  }
}
export function briefing() {
  const rows = db.accts.filter((a) => active(a) && a.dd).sort((a, b) => risk(a).headroom - risk(b).headroom);
  const p = db.payouts.filter(received),
    m = day().slice(0, 7),
    got = total(p.filter((x) => x.date.startsWith(m))),
    goal = db.settings.goal;
  const key = 'lastVisit' + (demo ? 'Demo' : '');
  const net = total(cash(db)),
    last = read(key);
  modal(
    'Daily briefing',
    `<p>${day()} · ${db.accts.filter(active).length} active accounts</p><h3>${last ? 'Change since last briefing · ' + fmt(net - Number(last)) : 'Retained · ' + fmt(net)}</h3><p>${rows.length ? 'Lowest cushion · ' + e(rows[0].name) + ' · ' + fmt(risk(rows[0]).headroom) : 'No active limits'}</p>
 <div class="goalRing" style="--fill:${goal ? Math.max(0, Math.min(100, (got * 100) / goal)) : 0}%"><b>${goal ? Math.round((got * 100) / goal) + '%' : '—'}</b></div>
 <p>${fmt(got)} received this month · ${goal ? fmt(goal) + ' goal' : 'Set a payout goal in Performance'}</p>
 <h3>Recent activity</h3>${[...cash(db), ...combined()]
   .sort((a, b) => b.date.localeCompare(a.date))
   .slice(0, 5)
   .map((x) => '<p>' + e(x.date) + ' · ' + e(x.firm || x.cat || x.phase || (db.optx.includes(x) ? 'Options' : 'Cash')) + ' · ' + fmt(x.amt) + '</p>')
   .join('')}
 <div class="inline">${btn('close', 'Open desk', 'arrow-right', 'gold')}</div>`,
  );
  put(key, net);
}
export function setup() {
  try {
    effect();
  } catch {}
  style();
  matchMedia('(prefers-color-scheme:light)').addEventListener('change', style);
  document.addEventListener(
    'toggle',
    (ev) => {
      if (ev.target.matches?.('details.deskChapter'))
        put('fold.' + ev.target.querySelector('summary')?.textContent, ev.target.open ? 'yes' : 'no');
    },
    true,
  );
  const first = read('intro') !== day();
  if (!demo && first && read('brief') === 'on')
    setTimeout(() => {
      if (!$('#editor').open && document.body.dataset.page === 'home') briefing();
    }, 1900);
  if (!demo && first) put('intro', day());
  if (!demo && read('welcome') !== 'off' && first && power()) {
    const el = document.createElement('button');
    el.className = 'welcome';
    el.innerHTML='<i aria-hidden="true">✧</i><strong>Prop Desk</strong><span>Welcome back, '+e(read('name','Soumik'))+'</span><small>Skip ↗</small>'
    el.setAttribute('aria-label','Skip welcome')
    document.addEventListener('pointerdown',()=>el.remove(),{once:true,capture:true})
    document.addEventListener('keydown',()=>el.remove(),{once:true})
    document.body.append(el);
    el.onclick = () => el.remove();
    setTimeout(() => el.remove(), muted() ? 0 : 1750);
  }
}
export function preferences(root) {
  root.innerHTML = `<div class="suite"><small>DESK PREFERENCES · THIS DEVICE</small><h1>Settings</h1>
 <section class="deskChapter"><h3>Appearance</h3><div class="inline">${themes.map((t) => '<button class="outline" data-theme-choice="' + t + '">' + t + '</button>').join('')}</div><p>Accent</p><div class="inline">${colors.map((c) => '<button class="swatch" aria-label="' + c + '" style="background:' + c + '" data-shade="' + c + '"></button>').join('')}<input type="color" aria-label="Custom accent" value="${e(read('accent', colors[0]))}"></div>
 <label>Profile name<input id="yourName" value="${e(read('name', 'Soumik'))}" maxlength="28"></label>
 <label>Motion intensity<input id="power" type="range" min="0" max="1.6" step=".2" value="${power()}"></label>
 ${Object.entries({
   welcome: 'Daily greeting',
   brief: 'Show morning briefing after greeting',
   payout: 'Gold payout and milestone celebrations',
   pass: 'Emerald pass celebration',
   failure: 'Crimson closure effect',
 })
   .map(
     ([k, v]) =>
       '<label><input type="checkbox" data-fx="' +
       k +
       '" ' +
       (read(k, k === 'brief' ? 'off' : 'on') === 'on' ? 'checked' : '') +
       '> ' +
       v +
       '</label>',
   )
   .join('')}</section>
 <section class="deskChapter"><h3>Dashboard</h3>${['Payouts', 'Trading costs', 'Withdrawals', 'Before withdrawals', 'Options P&L'].map((x, i) => '<label><input type="checkbox" data-mini="' + i + '" ' + (read('mini' + i) !== 'off' ? 'checked' : '') + '> ' + x + '</label>').join('')}<button id="resetLayout" class="outline">Reset layout</button></section>
 <section class="deskChapter"><h3>Firm emblems</h3><p>Choose a local image to replace a firm’s initials on this browser.</p><select id="brandList">${[...new Set(db.accts.map((a) => a.firm).filter(Boolean))].map((x) => '<option>' + e(x) + '</option>').join('')}</select><input id="emblem" type="file" accept="image/png,image/jpeg,image/webp"><button class="outline" id="resetLogo">Restore initials</button><p id="logoNote"></p></section>
 <section class="deskChapter"><h3>App & recovery</h3><p>Install from the browser menu or use Add to Dock on Safari. Data stays tied to this origin. Download a backup before switching browsers.</p>${btn('data', 'Backup and recovery', 'database', 'outline')}</section></div>`;
  root.querySelectorAll('[data-theme-choice]').forEach(
    (b) =>
      (b.onclick = () => {
        put('theme', b.dataset.themeChoice);
        localStorage.removeItem('pd.accent');
        style();
      }),
  );
  root.querySelectorAll('[data-shade]').forEach(
    (b) =>
      (b.onclick = () => {
        put('accent', b.dataset.shade);
        style();
      }),
  );
  root.querySelector('[type=color]').oninput = (ev) => {
    put('accent', ev.target.value);
    style();
  };
  $('#yourName').onchange = (ev) => put('name', ev.target.value.trim() || 'My desk');
  $('#power').oninput = (ev) => {
    put('power', ev.target.value);
    style();
  };
  root
    .querySelectorAll('[data-mini],[data-fx]')
    .forEach(
      (el) => (el.onchange = () => put(el.dataset.fx || 'mini' + el.dataset.mini, el.checked ? 'on' : 'off')),
    );
  $('#resetLayout').onclick = () => {
    for (const key of ['dashboard.layout', 'flip', 'mini0', 'mini1', 'mini2', 'mini3', 'mini4'])
      localStorage.removeItem('pd.' + key);
    preferences(root);
  };
  $('#resetLogo').onclick = () => {
    localStorage.removeItem('pd.logo.' + $('#brandList').value);
    $('#logoNote').textContent = 'Initials restored';
  };
  $('#emblem').onchange = async (ev) => {
    const file = ev.target.files[0],
      firm = $('#brandList').value;
    if (!file || !firm) return;
    try {
      const x = await createImageBitmap(file),
        c = document.createElement('canvas');
      c.width = c.height = 88;
      c.getContext('2d').drawImage(x, 0, 0, 88, 88);
      put('logo.' + firm, c.toDataURL('image/webp'));
      $('#logoNote').textContent = 'Emblem saved';
    } catch {
      $('#logoNote').textContent = 'Cannot save this image';
    }
  };
}
