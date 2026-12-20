import { pageArt } from './atmosphere.js';
import { demo, db, types, keys, day, fmt, count, save, undo } from './model.js';
import { $, e, icon, btn, tool, modal, close, notify, fail } from './ui.js';
import { mountStory, jump, storyAction } from './story.js';
let page = 'home',
  cleanup = () => {};
const pages = { home: 'Overview', accounts: 'Accounts', ledger: 'Ledger', analytics: 'Analytics' };
function nav() {
  $('#head').innerHTML =
    `<button class="logo" data-do="home"><img src="art/crest.svg" alt="">Prop Desk</button><nav id="primary">${Object.entries(
      pages,
    )
      .map(([p, n]) => btn(p, n, '', page === p ? 'current' : ''))
      .join('')}</nav>
 <div class="commands">${tool('data', 'database', 'Backups and Supabase')}${tool('find', 'search', 'Search desk')}${btn('add', 'Add entry', 'plus', 'gold')}${tool('menu', 'menu', 'Menu')}</div>`;
}
function go(p, options = {}) {
  close();
  cleanup();
  scrollTo(0, 0);
  page = p;
  nav();
  document.title = 'Prop Desk · ' + pages[p];
  document.body.dataset.page = p;
  if (p === 'home') cleanup = mountStory();
  else {
    workspace(p, options);
    cleanup = pageArt(p);
  }
}
function act(b) {
  const [a, k, index] = b.dataset.do.split(':');
  if (Object.hasOwn(pages, a)) return go(a);
  if (['chapter', 'range', 'privacy', 'metric'].includes(a)) return storyAction(a, k);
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
go('home');
import { workspace, find, detail, debt, month } from './views.js';
import { editor, picker, special } from './forms.js';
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
} from './data.js';
import { prior } from './model.js';
function refresh() {
  const y = scrollY;
  const options =
    page === 'ledger'
      ? { category: $('#category')?.value, date: $('#onDate')?.value }
      : page === 'accounts'
        ? { phase: $('#phase')?.value }
        : {};
  go(page, options);
  scrollTo(0, y);
}
function done(next) {
  try {
    save(next);
    changed();
    refresh();
    notify(demo ? 'Saved in demo mode' : 'Saved in this browser');
  } catch (err) {
    fail(err);
  }
}
function handle(a, k, i, b) {
  switch (a) {
    case 'find':
      return find();
    case 'phase':
      return go('accounts', { phase: k });
    case 'goal':
    case 'pay':
      return special(a, k, i, done);
    case 'detail':
      return detail(k);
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
      return go('ledger', { category: 'debts' });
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
    case 'undo':
      undo();
      changed();
      refresh();
      notify('Last change undone');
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
window.addEventListener('datepicked', (ev) => go('ledger', { date: ev.detail }));
window.addEventListener('cloudchange', () => {
  if (!$('#editor').open) refresh();
  else notify('Cloud changes received. Reopen this view before editing.');
});
window.addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key === 'k') {
    ev.preventDefault();
    find();
  }
  if (ev.key === 'Escape' && !$('#editor').open && page !== 'home') go('home');
});

reconnect();
