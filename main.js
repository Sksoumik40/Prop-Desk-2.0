import {dial,accountPath,initTerminal,ambiance} from './terminal.js?v=1';
import './enhance.js?v=terminal1';
import { reports, review } from './reports.js?v=prop2';
import { preferences, briefing, rail, setup, celebrate } from './appearance.js?v=terminal1';
import { markets } from './market.js?v=prop2';
import { lookupPlan } from './plans.js?v=prop2';
import { snapshots } from './model.js?v=prop2';
import { extras } from './intelligence.js?v=prop2';
import './controls.js?v=prop2';
import { risk } from './model.js?v=prop2';
import { mount } from './folio.js?v=terminal1';
import { demo, db, types, keys, day, fmt, count, save, undo } from './model.js?v=prop2';
import { $, e, icon, btn, tool, modal, close, notify, fail } from './ui.js';

let page = 'home',
  cleanup = () => {};
const groups = [
  [
    'Track',
    [
      ['home', 'Dashboard', 'layout-dashboard'],
      ['accounts', 'Accounts', 'layers'],
      ['board', 'Board', 'columns-3'],
      ['evals', 'Evals', 'target'],
      ['funded', 'Funded', 'shield-check'],
      ['live', 'Live', 'activity'],
      ['options', 'Options', 'chart-candlestick'],
    ],
  ],
  [
    'Money',
    [
      ['money', 'Money Spent', 'credit-card'],
      ['payouts', 'Payouts', 'banknote'],
      ['withdrawals', 'Withdrawals', 'wallet'],
      ['vault', 'Payoff Vault', 'landmark'],
    ],
  ],
  [
    'Insights',
    [
      ['performance', 'Performance', 'chart-no-axes-combined'],
      ['coach', 'Trading Coach', 'brain'],
      ['market', 'Market', 'globe'],
      ['reports', 'Reports', 'book-open'],
      ['settings', 'Settings', 'settings'],
    ],
  ],
];
const pages = Object.fromEntries(groups.flatMap(([, items]) => items.map(([id, label]) => [id, label])));
Object.assign(pages, { ledger: 'Activity ledger', analytics: 'Performance' });
const mobile = matchMedia('(max-width: 810px)');
function mobileNav(open = false) {
  open = Boolean(open && mobile.matches);
  document.body.classList.toggle('nav-open', open);
  $('#nav-backdrop').hidden = !open;
  $('#mobile-menu').setAttribute('aria-expanded', String(open));
  $('#mobile-menu').setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  $('#mobile-bar').hidden = !mobile.matches;
  $('#sidebar').inert = mobile.matches && !open;
}
function nav() {
  const activePage = page === 'analytics' ? 'performance' : page;
  const oldScroll = $('#head').scrollTop;
  $('#head').innerHTML =
    `<div class="branding"><button data-do="collapse" aria-label="Hide sidebar">${icon('menu', 21)}</button><button class="logo" data-do="home">Prop Desk</button></div><div id="clocks"></div>
  <nav id="primary" aria-label="Desk sections">${groups.map(([label, items]) => `<div class="nav-group"><div class="nav-label">${label}</div>${items.map(([id, name, symbol]) => btn(id, name, symbol, activePage === id ? 'current' : '')).join('')}</div>`).join('')}</nav>
  <div class="commands">${btn('add', 'Add entry', 'plus', 'gold')}${btn('ledger', 'Activity ledger', 'book-open', page === 'ledger' ? 'current' : '')}${btn('find', 'Search desk', 'search')}${btn('data', 'Backups & cloud sync', 'database')}${btn('privacy', 'Privacy', 'lock-keyhole')}</div>`;
  $('#primary .current')?.setAttribute('aria-current', 'page');
  tick();
  rail();
  $('#head').scrollTop = oldScroll;
  const privacy = $('#head [data-do="privacy"]');
  privacy.hidden = page !== 'home';
  if (page !== 'home') privacy.style.display = 'none';
}
function go(p, options = {}) {
  if (!Object.hasOwn(pages, p)) return;
  close();
  mobileNav(false);
  cleanup();
  scrollTo(0, 0);
  page = p;
  nav();
  document.title = 'Prop Desk · ' + pages[p];
  document.body.dataset.page = p;
  const extra = { reports, settings: preferences };
  if (Object.hasOwn(extra, p)) {
    extra[p]($('#main'));
    extras(p);
    for (const d of document.querySelectorAll('details.deskChapter')) {
      const state = localStorage.getItem('pd.fold.' + d.querySelector('summary')?.textContent);
      if (state) d.open = state === 'yes';
    }
    cleanup = () => {};
    return;
  }
  if (p === 'market') {
    markets($('#main'));
    cleanup = () => {};
    return;
  }
  if (!options.manage && !['board', 'ledger', 'market', 'vault', 'coach'].includes(p))
    cleanup = mount(p, pages[p]);
  else {
    workspace(p, options);
    if (p === 'coach') {
      review($('#main'));
      extras(p);
    }
    cleanup = () => {};
    if (!['board', 'ledger', 'market', 'vault', 'coach'].includes(p))
      $('#main').insertAdjacentHTML('afterbegin', btn(p, 'Back to story', 'arrow-left', 'outline'));
  }
}
function act(b) {
  const [a, k, index] = b.dataset.do.split(':');
  if (Object.hasOwn(pages, a)) return go(a);
  if (a === 'brief') return briefing();
  if (a === 'snapshot') return inspect(snapshots()[k].data);
  if (a === 'cause') {
    const next = structuredClone(db),
      row = next.accts[k];
    if (row?.stage !== 'failed') return;
    row.reason = ['Trailing drawdown', 'Daily loss limit', 'Rule violation', 'Expired', 'Other'][index];
    if (index === '4') return editor('accts', k, undefined, done);
    return done(next);
  }
  if (a === 'stepTwo') {
    const next = structuredClone(db),
      row = next.accts[k];
    if (!row || row.s2 || row.stage !== 'eval' || row.type !== 'LucidMaxx') return;
    row.s2 = day();
    const terms = lookupPlan(row);
    if (!terms) return editor('accts', k, undefined, done);
    if (
      !confirm(
        'Begin pre-live with target ' +
          fmt(terms[0]) +
          ' and drawdown ' +
          fmt(terms[1]) +
          '? Earlier entries stay in history.',
      )
    )
      return;
    row.target = terms[0];
    row.dd = terms[1];
    delete row.bufferOffset;
    row.previousPhaseEntries = next.pnl
      .filter((x) => String(x.acct) === String(row.id) && x.phase === 'eval')
      .map((x) => x.id);
    row.history = [...(row.history || []), { date: day(), text: 'Pre-live started' }];
    return done(next);
  }
  if (a === 'buffer' || a === 'auto') {
    const next = structuredClone(db),
      r = next.accts[k];
    if (!r || r.stage !== 'eval') return;
    delete r.bufferOffset;
    if (a === 'buffer')
      r.bufferOffset = Number(document.querySelector('[data-buffer="' + k + '"]').value) - risk(r).headroom;
    return done(next);
  }
  if (a === 'failAccount' && page === 'board') {
    const next = structuredClone(db),
      row = next.accts[k];
    if (!row || row.stage === 'failed') return;
    row.closedFrom = row.stage;
    row.passed = row.stage !== 'eval';
    row.stage = 'failed';
    row.closedAt = Date.now();
    row.blownDate = day();
    row.history = [...(row.history || []), { date: day(), text: 'Closed from ' + row.closedFrom }];
    return done(next);
  }
  if (a === 'promote') {
    const next = structuredClone(db),
      row = next.accts[k];
    if (page !== 'board' || !row || !['eval', 'funded'].includes(row.stage)) return;
    const stage = row.stage === 'eval' ? 'funded' : 'live';
    row.stage = stage;
    row.passed = true;
    row.passedDate ||= day();
    row.blownDate = '';
    delete row.bufferOffset;
    row.previousPayouts = next.payouts
      .filter((x) => String(x.acct) === String(row.id) && x.debitStage === stage)
      .map((x) => x.id);
    row.previousPhaseEntries = next.pnl
      .filter((x) => String(x.acct) === String(row.id) && x.phase === stage)
      .map((x) => x.id);
    row.history = [...(row.history || []), { date: day(), text: 'Moved to ' + stage + ' · starting P&L $0' }];
    return done(next);
  }
  if (a === 'manage') return go(page, { manage: true });
  if (a === 'collapse') {
    if (mobile.matches) return mobileNav(false);
    const hide = document.body.classList.toggle('collapsed');
    $('#sidebar').inert = hide;
    return;
  }
  if (a === 'close') return close();
  if (a === 'menu')
    return modal(
      'Your desk',
      `<div class="choices">${Object.entries(pages)
        .map(([p, n]) => btn(p, n, 'arrow-up-right'))
        .join('')}${btn('data', 'Backups & sync', 'database')}${btn('find', 'Search', 'search')}</div>`,
    );
  return handle(a, k, index, b);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-do]');
  if (!b) return;
  try {
    Promise.resolve(act(b)).catch(fail);
  } catch (err) {
    fail(err);
  }
});
$('#editor').onclick = (ev) => {
  if (ev.target === $('#editor') && ev.clientX < ev.target.getBoundingClientRect().left) close();
};
history.scrollRestoration = 'manual';
import { workspace, find, detail, debt, month } from './views.js?v=terminal1';
import { editor, picker, special } from './forms.js?v=prop2';
import {
  apply,
  center,
  download,
  inspect,
  connection,
  changed,
  reviewSync,
  disconnect,
  reconnect,
} from './data.js?v=prop2';
import { prior } from './model.js?v=prop2';
function refresh() {
  const y = scrollY;
  const options = ['ledger', 'options', 'money', 'payouts', 'withdrawals', 'vault'].includes(page)
    ? { category: $('#category')?.value, date: $('#onDate')?.value }
    : ['accounts', 'evals', 'funded', 'live'].includes(page)
      ? { phase: $('#phase')?.value }
      : {};
  options.manage = !document.body.classList.contains('reading');
  go(page, options);
  scrollTo(0, y);
}
function done(next) {
  try {
    const old = db;
    save(next);
    changed();
    refresh();
    notify(demo ? '✓ Saved in demo mode' : '✓ Saved in this browser');
    const toast=$('#toast')
    const mark=document.createElement('i')
    mark.className='saveMark'
    mark.setAttribute('aria-hidden','true')
    mark.textContent='✓'
    toast.firstChild.textContent=toast.firstChild.textContent.replace(/^✓ /,'')
    toast.prepend(mark)
    for(const a of toast.getAnimations({subtree:true}))if(a.animationName==='growFlow')a.currentTime=0
    const saved=db
    const undoButton=document.createElement('button')
    undoButton.textContent='Undo'
    undoButton.onclick=()=>{
      if(db!==saved)return notify('The desk has changed since this save.')
      try{handle('undo')}catch(error){fail(error)}
    }
    $('#toast').append(undoButton)
    ambiance()
    celebrate(old);
  } catch (err) {
    fail(err);
  }
}
function handle(a, k, i, b) {
  switch (a) {
    case 'find':
      return find();
    case 'phase':
      return go({ eval: 'evals', funded: 'funded', live: 'live' }[k] || 'accounts', { phase: k });
    case 'goal':
    case 'pay':
      return special(a, k, i, done);
    case 'detail':
      detail(k); return accountPath(k);
    case 'debt':
      return debt(k);
    case 'month':
      return month(k);
    case 'add':
      return picker();
    case 'new':
      return editor(k, undefined, i, done);
    case 'edit':
      return editor(k, i, undefined, done);
    case 'liabilities':
      return go('vault');
    case 'data':
      return center();
    case 'export':
      return download();
    case 'import':
      return $('#file').click();
    case 'prior':
      return inspect(prior());
    case 'replace':
    case 'apply':
      if (apply(a === 'replace')) {
        go('home');
        notify(count(db) + ' records loaded');
      }
      return;
    case 'redo':
    case 'undo':
      undo(a === 'redo');
      document.querySelectorAll('.award').forEach(el=>el.remove());
      ambiance();
      changed();
      refresh();
      notify(a === 'redo' ? 'Change restored' : 'Last change undone');
      return;
    case 'personal':
      return location.assign(location.pathname);
    case 'demo':
      return location.assign('?demo=1');
    case 'sync':
      return connection();
    case 'syncNow':
      return reviewSync();
    case 'disconnect':
      return disconnect();
  }
}
window.addEventListener('datepicked', (ev) => go('ledger', { date: ev.detail, category: page === 'options' ? 'optx' : 'all', excludeOptions: page === 'home' }));
window.addEventListener('cloudchange', () => {
  if (!$('#editor').open) refresh();
  else notify('Cloud changes received. Reopen this view before editing.');
});
window.addEventListener('keydown', (ev) => {
  if (
    (ev.metaKey || ev.ctrlKey) &&
    ['z', 'y'].includes(ev.key.toLowerCase()) &&
    !ev.target.closest('input,textarea,[contenteditable]') &&
    !document.querySelector('dialog[open]')
  ) {
    ev.preventDefault();
    try {
      handle(ev.shiftKey || ev.key.toLowerCase() === 'y' ? 'redo' : 'undo');
    } catch (err) {
      fail(err);
    }
    return;
  }
  if ((ev.metaKey || ev.ctrlKey) && ev.key === 'k') {
    ev.preventDefault();
    find();
  }
  if (ev.key === 'Escape' && !document.querySelector('dialog[open]') && page !== 'home') go('home');
});

$('#mobile-menu').addEventListener('click', () => mobileNav(!document.body.classList.contains('nav-open')));
$('#nav-backdrop').addEventListener('click', () => mobileNav(false));
mobile.addEventListener('change', () => {
  document.body.classList.remove('collapsed');
  mobileNav(false);
});
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && document.body.classList.contains('nav-open')) {
    mobileNav(false);
    $('#mobile-menu').focus();
  }
});
const clocks = ['America/New_York', 'America/Chicago'].map(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }),
);
function tick() {
  const el = $('#clocks');
  if (el)
    el.innerHTML = clocks
      .map((c, i) => '<span>' + dial(c.format(new Date())) + ['Eastern', 'Central'][i] + '<b>' + c.format(new Date()) + '</b></span>')
      .join('');
}
setInterval(tick, 1000);
document.body.insertAdjacentHTML(
  'beforeend',
  '<button id="expandRail" data-do="collapse" aria-label="Show sidebar">' + icon('menu', 21) + '</button>',
);
go('home');
setup();
initTerminal();
Promise.resolve(reconnect()).catch(fail);
