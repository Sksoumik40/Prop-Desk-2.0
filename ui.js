export const $ = (q) => document.querySelector(q);
export const all = (q) => Array.from(document.querySelectorAll(q));
export const e = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const icon = (name, n = 18) =>
  `<svg width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="art/icons.svg#${name}"/></svg>`;
export const btn = (action, text, symbol, cls = '') =>
  `<button class="${cls}" data-do="${e(action)}">${symbol ? icon(symbol) : ''}${e(text)}</button>`;
export const tool = (action, name, label) =>
  `<button data-do="${e(action)}" class="tool" title="${e(label)}" aria-label="${e(label)}">${icon(name, 20)}</button>`;
export const date = (s, year = false) =>
  s
    ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(year ? { year: 'numeric' } : {}),
      })
    : 'Undated';
export const muted = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function modal(title, content) {
  const el = $('#editor');
  el.innerHTML = `<div class="modalhead"><h2>${e(title)}</h2>${tool('close', 'x', 'Close')}</div>${content}<p role="alert" id="problem"></p>`;
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
export const close = () => $('#editor').close();
let timer;
export function notify(t) {
  const a = $('#toast');
  a.textContent = t;
  a.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => a.classList.remove('on'), 3700);
}
export function fail(err) {
  if ($('#editor').open) $('#problem').textContent = err.message || err;
  else notify(err.message || err);
}
