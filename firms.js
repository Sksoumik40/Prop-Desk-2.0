import { lookupPlan } from './plans.js?v=prop2';
import { e } from './ui.js';
import {guide} from './tpt.js';
const firms = [
  [/^(takeprofittrader|tpt)$/, 'TPT', '#d9afcc','takeprofittraderhelp.zendesk.com'],
  [/^ftmo/, 'FF', '#edb88e', 'ftmo.com/en/futures/trading-objectives-and-rules/'],
  [/^lucid/, 'LT', '#9ecaf1', 'support.lucidtrading.com'],
  [/^myfundedfut|^mff/, 'MFFU', '#a3d9bf', 'myfundedfutures.com/plans/rapid-eod'],
  [/^myfundedper|^mfp/, 'MFP', '#cfb2df', 'myfundedperps.com'],
  [/^topstep/, 'TT', '#e7d283', 'help.topstep.com/en/articles/8284197-trading-combine-parameters'],
  [/^tradeify|^25$/, 'TDF', '#e1a0ad', 'help.tradeify.co/en/articles/12853921-select-evaluation-accounts'],
  [/^(vest|west)markets/, 'VM', '#8cd5dc', 'vestmarkets.com'],
  [/^apex/, 'ATF', '#a7afe5', 'support.apextraderfunding.com'],
  [/^alpha/, 'AF', '#c3d999', 'help.alpha-futures.com'],
];
const lookup = (name) =>
  firms.find(([re]) =>
    re.test(
      String(name)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ''),
    ),
  );
export function badge(name, known = false) {
  if (!name) return '';
  const img = localStorage.getItem('pd.logo.' + name);
  if (img && /^data:image\/(webp|png);base64,[a-zA-Z0-9+/=]+$/.test(img))
    return '<img class="seal" alt="' + e(name) + '" src="' + img + '">';
  const match = lookup(name);
  if (!match && known) return '';
  const [, code, color] = match || [null, String(name).slice(0, 2).toUpperCase(), '#d1c7ba'];
  return `<span class="seal" style="--tint:${color}" title="${e(name)}">${e(code)}</span>`;
}
export function rules(a) {
  const match = lookup(a.firm);
  if (!match) return '';
  const [, code, , url] = match;
  const size = parseFloat(a.size) * (String(a.size).toUpperCase().includes('K') ? 1000 : 1);
  if (code === 'TDF' && /^Miami/i.test(a.type) && [10000, 25000, 50000].includes(size)) {
    const dd = { 10000: 500, 25000: 1000, 50000: 1500 }[size];
    const targets = [5, 6, 7].map((p) => (size * p) / 100);
    return `<p>Miami V3 · Static drawdown $${dd} · Selectable targets ${targets.map((t) => '$' + t).join(' / ')}. ${targets.includes(a.target) && a.dd === dd ? '' : 'Saved terms differ. Check the plan version before editing.'} <a href="https://help.tradeify.co/en/articles/19156355-miami-plan-v3-customize-your-account" target="_blank" rel="noopener noreferrer">Miami rules ↗</a></p>`;
  }
  if(code==='TPT'&&a.stage!=='failed')return guide(a,lookupPlan({...a,firm:'Take Profit Trader'}));
  let ref;
  if (
    size === 50000 &&
    ((code === 'FF' && a.type === 'Growth') ||
      (code === 'MFFU' && a.type === 'Rapid EOD') ||
      (code === 'TDF' && a.type === 'Select') ||
      (code === 'LT' && ['LucidDaily', 'LucidMaxx'].includes(a.type)))
  )
    ref = [a.type === 'LucidMaxx' && a.s2 ? 2000 : 3000, 2000];
  if (
    size === 100000 &&
    ((code === 'TT' && a.type === 'Trading Combine') || (code === 'LT' && a.type === 'LucidDaily'))
  )
    ref = [6000, 3000];
  if (code === 'MFP' && size === 10000 && a.type === 'Elite') ref = [1000, 500];
  ref = lookupPlan(a) || ref;
  const text =
    ref && a.stage === 'eval'
      ? `Published ${a.s2 && a.type === 'LucidMaxx' ? 'pre-live' : 'evaluation'} reference · $${ref[0]} target / $${ref[1]} drawdown. ${a.target != ref[0] || a.dd != ref[1] ? 'Saved terms differ. Check your specific agreement.' : ''}`
      : 'Confirm plan version and limits with the firm.';
  return `<p>${text} <a href="https://${url}" target="_blank" rel="noopener noreferrer">Firm rules ↗</a></p>`;
}
