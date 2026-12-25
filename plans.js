import { db, fmt } from './model.js?v=prop2';
import { e } from './ui.js';
import { presets, terms as tptTerms } from './tpt.js';
let catalog = { ...presets },
  checked = {};
async function load(url) {
  const { date, rows } = await (
    await fetch(url, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' })
  ).json();
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return;
  for (const [id, terms] of Object.entries(rows)) {
    if (
      !Array.isArray(terms) ||
      !terms.slice(0, 2).every((x) => Number.isInteger(x) && x > 0 && x < 50000) ||
      terms.length !== 3 ||
      id.split('|').length !== 3
    )
      continue;
    if (checked[id] > date) continue;
    catalog[id] = terms;
    checked[id] = date;
  }
}
load('./limits.json')
  .then(() => load('https://raw.githubusercontent.com/Sksoumik40/Prop-Desk-2.0/reference-data/limits.json'))
  .catch(() => {});
export const lookupPlan = (a) =>
  catalog[[a.firm, a.type === 'LucidMaxx' && a.s2 ? 'Pre Live' : a.type, a.size].join('|')];
export function planForm(f, k, old) {
  const c = f.elements;
  if (k === 'accts' && !old) {
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Evaluation preset');
    select.innerHTML = '<option value="">Choose plan or enter manually</option>';
    const plans = new Set([
      ...Object.keys(catalog).filter((x) => !x.includes('|Pre Live|')),
      ...db.accts.map((a) => [a.firm, a.type, a.size].join('|')),
      'MyFundedPerps|Elite|10K',
      'Vest Markets|1-Step|10K',
      'MyFundedPerps|Select|25K',
    ]);
    for (const id of plans)
      select.add(new Option(id.split('|').join(' · ') + (catalog[id] ? '' : ' · manual limits'), id));
    for (const size of [10, 25, 50])
      for (const pct of [5, 6, 7])
        for (const split of [70, 80, 90]) {
          const id = ['Tradeify', 'Miami V3', size + 'K', pct, split].join('|');
          select.add(
            new Option('Tradeify · Miami V3 · ' + size + 'K · ' + pct + '% target · ' + split + '% share', id),
          );
        }
    const hint = document.createElement('p');
    f.querySelector('.fields').before(select, hint);
    function fill() {
      const id = [c.firm.value, c.type.value, c.size.value].join('|'),
        terms = catalog[id];
      if (!terms) {
        hint.textContent = 'Custom or historical terms. Confirm the target and drawdown before saving.';
        return;
      }
      c.target.value = terms[0];
      c.dd.value = terms[1];
      c.cons.value = terms[2] ?? '';
      if (presets[id]) {
        hint.textContent = tptTerms({ type: c.type.value, size: c.size.value, stage: c.stage.value }, terms);
        return;
      }
      hint.textContent = 'Reference ' + checked[id] + ' · Check your agreement. Limits remain editable.';
    }
    c.stage.addEventListener('change', () => {
      if (c.firm.value === 'Take Profit Trader')
        hint.textContent = tptTerms(
          { type: c.type.value, size: c.size.value, stage: c.stage.value },
          catalog[[c.firm.value, c.type.value, c.size.value].join('|')],
        );
    });
    select.onchange = () => {
      if (!select.value) return;
      const [firm, type, size, pct, split] = select.value.split('|');
      c.firm.value = firm;
      c.type.value = type;
      c.size.value = size;
      c.ddRule.value = '';
      c.firm.dispatchEvent(new Event('change', { bubbles: true }));
      if (pct) {
        c.ddRule.value = 'static';
        c.dd.value = { 10: 500, 25: 1000, 50: 1500 }[parseInt(size)];
        c.target.value = parseInt(size) * 10 * Number(pct);
        c.cons.value = '';
        f.dataset.share = split;
        hint.textContent = 'Miami V3 · Static drawdown. Verify your daily loss limit and live fund terms.';
      } else {
        delete f.dataset.share;
        fill();
        if (!catalog[select.value]) {
          c.dd.value = '';
          c.target.value = '';
          c.cons.value = '';
        }
      }
    };
    for (const n of ['firm', 'type', 'size'])
      c[n].addEventListener('change', () => {
        delete f.dataset.share;
        fill();
      });
  }
  if (!old && ['pnl', 'payouts', 'money', 'personal'].includes(k)) {
    const last = db[k].at(-1);
    if (last) {
      const repeat = document.createElement('button');
      repeat.type = 'button';
      repeat.className = 'outline';
      repeat.textContent = 'Reuse last entry details';
      repeat.onclick = () => {
        for (const name of ['acct', 'cat', 'kind', 'firm', 'type', 'size', 'splitPercent'])
          if (c[name] && last[name] != null) c[name].value = last[name];
        c.acct?.dispatchEvent(new Event('change', { bubbles: true }));
        if (k === 'money') c.amt.value = last.amt;
      };
      f.querySelector('.fields').before(repeat);
    }
    if (k === 'money') {
      const note = document.createElement('p');
      f.querySelector('.fields').before(note);
      const auto = () => {
        const a = db.accts.find((a) => String(a.id) === c.acct.value);
        const item =
          a &&
          db.money
            .filter((x) => x.firm === a.firm && x.type === a.type && x.size === a.size && x.kind === c.kind.value)
            .sort((a, b) => b.date.localeCompare(a.date))[0];
        note.textContent = item
          ? 'Last comparable charge ' + fmt(item.amt) + ' · ' + item.date + ' · Check today’s price.'
          : '';
        if (!c.amt.value || c.amt.dataset.auto === '1') {
          c.amt.value = item?.amt ?? '';
          c.amt.dataset.auto = '1';
        }
      };
      c.amt.oninput = () => delete c.amt.dataset.auto;
      c.kind.addEventListener('change', auto);
      c.acct.addEventListener('change', auto);
      auto();
    }
  }
}
