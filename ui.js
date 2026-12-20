// Prop Desk — shared interface primitives.
export const $ = (q) => document.querySelector(q);
export const all = (q) => Array.from(document.querySelectorAll(q));
export const e = (s) => String(s ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Use the original local icon collection, with aliases for expanded navigation.
const aliases = {
  'layout-dashboard':'panels-top-left', 'columns-3':'layers',
  target:'goal', 'shield-check':'lock-keyhole', brain:'sparkle',
  globe:'activity', 'chart-line':'chart-no-axes-combined',
  'panel-left':'panels-top-left', 'external-link':'arrow-up-right'
};
export const icon = (name, n = 18) => {
  const id = aliases[name] || name;
  const size = Number.isFinite(Number(n)) ? Math.max(8, Math.min(128, Number(n))) : 18;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="art/icons.svg#${e(id)}"/></svg>`;
};
export const btn = (action, text, symbol, cls = '') =>
  `<button type="button" class="${e(cls)}" data-do="${e(action)}">${symbol ? icon(symbol) : ''}${e(text)}</button>`;
export const tool = (action, name, label) =>
  `<button type="button" data-do="${e(action)}" class="tool" title="${e(label)}" aria-label="${e(label)}">${icon(name,20)}</button>`;
export const date = (s, year = false) => {
  if (!s) return 'Undated';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + 'T12:00:00' : s);
  return Number.isNaN(d.getTime()) ? 'Undated' : d.toLocaleDateString('en-US', {
    month:'short', day:'numeric', ...(year ? {year:'numeric'} : {})
  });
};
export const muted = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let previousFocus = null;
const wired = new WeakSet();
export function modal(title, content) {
  const el = $('#editor');
  if (!el) throw new Error('Editor is unavailable.');
  if (!wired.has(el)) {
    wired.add(el);
    el.addEventListener('close', () => {
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
      previousFocus = null;
    });
  }
  if (!el.open) previousFocus = document.activeElement;
  el.setAttribute('aria-labelledby','editor-title');
  el.innerHTML = `<div class="modalhead"><h2 id="editor-title">${e(title)}</h2>${tool('close','x','Close')}</div>${content}<p role="alert" id="problem" aria-live="assertive"></p>`;
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
export const close = () => {
  const el = $('#editor');
  if (el?.open) el.close();
};
let timer;
export function notify(t) {
  const a = $('#toast');
  if (!a) return;
  a.setAttribute('role','status');
  a.setAttribute('aria-live','polite');
  a.textContent = String(t ?? '');
  a.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => a.classList.remove('on'), 3700);
}
export function fail(err) {
  const message = String(err?.message || err || 'Something went wrong.');
  const problem = $('#problem');
  if ($('#editor')?.open && problem) problem.textContent = message;
  else notify(message);
}
