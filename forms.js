import { planForm } from './plans.js?v=prop2';
import { badge, rules } from './firms.js?v=prop2';
import { db, types, day, stages, kinds, cats, paid, splitNet, fmt } from './model.js?v=prop2';
import { $, btn, e, modal, notify } from './ui.js';
import { account, linked } from './views.js?v=prop2';
const phaseOf = (a) =>
  a && ['eval', 'funded', 'live'].includes(a.stage) ? a.stage : a?.passed ? 'funded' : 'eval';
const newId = (rows) => {
  let id = Date.now();
  while (rows.some((x) => String(x.id) === String(id))) id++;
  return id;
};
const problem = (message) => {
  const el = $('#problem');
  if (el) el.textContent = message;
};
const blank = {
  accts: { stage: 'eval', size: '50K', dd: 2000, target: 3000, history: [] },
  debts: { base: 0, log: [] },

  payouts: { status: 'received' },
  pnl: { phase: 'eval' },
};
export function picker() {
  modal(
    'Add entry',
    `<div class="choices">${Object.entries(types)
      .filter(([k]) => k !== 'journal')
      .map(([k, [n, i]]) => btn('new:' + k, n, i))
      .join('')}</div>`,
  );
}
export function editor(k, index, link, done) {
  if (!Object.hasOwn(types, k)) return notify('Unknown entry type.');
  if (index != null && !db[k]?.[index]) return notify('Entry no longer exists.');
  const old = db[k]?.[index],
    r = old || { date: day(), ...blank[k] };
  const a = link != null ? db.accts[link] : account(r);
  const inputs = new Set();
  function field(key, name, type = 'text', v = r[key] ?? '', req = false, extra = '') {
    inputs.add(key);
    let options = typeof type === 'object' ? { ...type } : null;
    if (options && v !== '' && !Object.hasOwn(options, v)) options[v] = v;
    const attr = `name="${key}" ${req ? 'required' : ''} ${extra}`;
    return `<label>${e(name)}${
      options
        ? `<select ${attr}>${Object.entries(options)
            .map(
              ([id, label]) =>
                `<option value="${e(id)}" ${String(v) === id ? 'selected' : ''}>${e(label)}</option>`,
            )
            .join('')}</select>`
        : type === 'textarea'
          ? `<textarea rows="3" ${attr}>${e(v)}</textarea>`
          : `<input type="${type}" ${attr} value="${e(v)}" ${type === 'number' ? 'step="0.01"' : ''}>`
    }</label>`;
  }
  const num = (key, n, v = r[key], min = 0) => field(key, n, 'number', v, false, 'min="' + min + '"');
  const choices = {
    '': k === 'pnl' ? 'Select account' : 'Unlinked',
    ...Object.fromEntries(
      db.accts
        .filter((x) => k !== 'payouts' || ['funded', 'live'].includes(x.stage) || String(x.id) === String(a?.id))
        .map((x) => [x.id, x.name + ' · ' + x.firm]),
    ),
  };
  if (r.acct && !a) choices[r.acct] = 'Keep missing link';
  let fields = '';
  if (k === 'accts') {
    const stage = r.stage === 'failed' && r.passed ? 'lost' : r.stage;
    fields =
      field('name', 'Account name', 'text', r.name, true) +
      field('firm', 'Firm', 'text', r.firm, true, 'list="firms"') +
      field('type', 'Program') +
      field('size', 'Account size') +
      field(
        'stage',
        'Status',
        { ...stages, failed: 'Closed in evaluation', lost: 'Closed after passing' },
        stage,
      ) +
      num('dd', 'Drawdown ($)') +
      num('target', 'Profit target ($)') +
      field('cons', 'Consistency (%)', 'number', r.cons, false, 'min="0" max="100"') +
      field('ddRule', 'Drawdown rule', {
        '': 'Automatic',
        static: 'Fixed',
        eod0: 'Trailing · locks at zero',
        eod100: 'Trailing · locks at $100',
        eodfree: 'Trailing · uncapped',
      }) +
      field('passedDate', 'Passed', 'date') +
      field('blownDate', 'Closed', 'date') +
      field('s2', 'Step two start', 'date') +
      field('reason', 'Closure reason') +
      field('note', 'Account notes', 'textarea');
  } else if (k === 'debts') {
    fields =
      field('name', 'Balance name', 'text', r.name, true) +
      field('total', 'Original amount ($)', 'number', r.total, true, 'min="0"') +
      num('base', 'Paid before tracking ($)') +
      num('rate', 'APR (%)') +
      num('minPay', 'Monthly minimum ($)');
  } else {
    if (['money', 'payouts', 'pnl', 'journal'].includes(k))
      fields += field('acct', 'Account', choices, a?.id ?? r.acct ?? '', k === 'pnl');
    if (k === 'pnl')
      fields += field(
        'phase',
        'Trading phase',
        { eval: 'Evaluation', funded: 'Funded', live: 'Live' },
        r.phase && old ? r.phase : phaseOf(a),
      );
    if (k === 'money') fields += field('kind', 'Cost type', kinds);
    if (k === 'payouts')
      fields += field('status', 'Status', {
        received: 'Received',
        requested: 'Requested',
        pending: 'Pending',
      });
    if (['money', 'payouts', 'journal'].includes(k)) {
      fields += field('firm', 'Firm', 'text', r.firm ?? a?.firm, false, 'list="firms"');
      if (k !== 'journal')
        fields +=
          field('type', 'Program', 'text', r.type ?? a?.type) + field('size', 'Size', 'text', r.size ?? a?.size);
    }
    if (k === 'optx')
      fields += field('sym', 'Symbol (optional)') + field('broker', 'Broker (optional)') +
        '<p>Enter realized P&L after fees. Use a minus sign for a loss.</p>';
    if (k === 'personal') fields += field('cat', 'Category', cats);
    if (k === 'payouts') {
      fields +=
        field(
          'requestedAmount',
          'Requested ($)',
          'number',
          r.requestedAmount ?? r.amt ?? '',
          true,
          'min="0.01"',
        ) +
        field('splitPercent', 'Your share (%)', 'number', r.splitPercent ?? 100, true, 'min="0" max="100"') +
        '<output id="splitPreview"></output>';
      if (old && !r.debitStage && (!r.requestedAmount || r.legacyReceipt))
        fields +=
          '<label><input type="checkbox" id="applyDebit"> Apply gross deduction to linked account (previously untracked)</label>';
    } else
      fields += field(
        k === 'journal' ? 'pnl' : 'amt',
        ['journal', 'pnl', 'optx'].includes(k) ? 'Signed P&L ($)' : 'Amount ($)',
        'number',
        k === 'journal' ? (r.pnl ?? 0) : (r.amt ?? ''),
        true,
        ['journal', 'pnl', 'optx'].includes(k) ? '' : 'min="0"',
      );
  }
  fields += field('date', k === 'accts' ? 'Opened' : 'Date', 'date', r.date, true);
  if (k !== 'accts') fields += field('note', 'Notes', 'textarea');
  const firms = [
    ...new Set([
      ...db.accts.map((x) => x.firm),
      'Topstep',
      'Lucid Trading',
      'Tradeify',
      'Apex Trader Funding',
      'Alpha Futures',
      'Take Profit Trader',
      'MyFundedFutures',
      'FTMO Futures','MyFundedPerps','Vest Markets',
    ]),
  ];
  modal(
    (old ? 'Edit · ' : 'New · ') + types[k][0],
    `<form id="entry"><datalist id="firms">${firms.map((f) => `<option value="${e(f)}"></option>`).join('')}</datalist><div class="fields">${fields}</div>${k === 'pnl' && !db.accts.length ? '<p>Create an account before logging P&L.</p>' : ''}<div class="inline"><button class="gold" type="submit">Save entry</button>${old ? '<button type="button" class="danger" id="remove">Delete entry</button>' : ''}</div></form>`,
  );
  const f = $('#entry'),
    controls = f.elements;
  if (k === 'payouts') {
    const preview = () => {
      const g = controls.requestedAmount.valueAsNumber,
        p = controls.splitPercent.valueAsNumber,
        n = splitNet(g, p);
      const acct = db.accts.find((x) => String(x.id) === controls.acct.value);
      const stage = old?.debitStage && String(old.acct) === controls.acct.value ? old.debitStage : acct?.stage;
      const debit =
        ['funded', 'live'].includes(stage) &&
        (!old || old.debitStage || (old.requestedAmount && !old.legacyReceipt) || f.querySelector('#applyDebit')?.checked);
      f.querySelector('#splitPreview').textContent =
        g > 0 && p >= 0 && p <= 100
          ? 'Your payout ' +
            fmt(n) +
            ' · Firm ' +
            fmt(g - n) +
            (debit ? ' · ' + stages[stage] + ' deduction ' + fmt(g) : ' · No account deduction') +
            '. Only received payouts enter profit.'
          : 'Enter the request and your share from 0 to 100%.';
    };
    f.addEventListener('input', preview);
    f.addEventListener('change', preview);
    preview();
  }
  planForm(f, k, old);
  if (k === 'payouts' && !old) {
    const share = () => {
      const selected = db.accts.find((x) => String(x.id) === controls.acct.value);
      const prior =
        selected &&
        db.payouts
          .filter((x) => String(x.acct) === controls.acct.value && Number.isFinite(x.splitPercent))
          .at(-1);
      controls.splitPercent.value = selected?.firm==='Take Profit Trader' ? (selected.stage==='live'?90:80) : prior?.splitPercent ?? selected?.defaultShare ?? 100;
      controls.splitPercent.dispatchEvent(new Event('input', { bubbles: true }));
    };
    controls.acct.addEventListener('change', share);
    share();
  }
  const cooldown = db.accts.some((a) => a.stage === 'failed' && a.blownDate >= day(1) && a.blownDate <= day());
  if (!old && cooldown && ['money', 'accts'].includes(k)) {
    const tip = document.createElement('p');
    tip.style.color = 'var(--gold)';
    tip.textContent =
      'Recent closure · Consider waiting a day before buying another evaluation. Review the last loss and your fee budget first.';
    f.prepend(tip);
    const update = () =>
      (tip.hidden =
        localStorage.getItem('pd.cooldown') === 'off' ||
        (k === 'money' ? controls.kind.value !== 'buy' : controls.stage.value !== 'eval'));
    f.addEventListener('change', update);
    update();
  }
  function firmLabel() {
    if (k === 'optx') return;
    const firm = controls.firm?.value || account({ acct: controls.acct?.value })?.firm;
    let label = f.querySelector('.firmTag');
    if (!label) {
      label = document.createElement('div');
      label.className = 'firmTag';
      f.prepend(label);
    }
    label.innerHTML = badge(firm) + e(firm) + (k === 'accts' && old ? rules(old) : '');
  }
  firmLabel();
  f.addEventListener('change', firmLabel);
  if (controls.acct)
    controls.acct.onchange = () => {
      const row = account({ acct: controls.acct.value });
      if (!row) return;
      for (let name of ['firm', 'type', 'size']) if (controls[name]) controls[name].value = row[name] || '';
      if (controls.phase) controls.phase.value = phaseOf(row);
    };
  if (old)
    $('#remove').onclick = () => {
      const linkedCount =
        k === 'accts'
          ? [...db.money, ...db.payouts, ...db.pnl, ...db.journal].filter((x) => linked(x, old)).length
          : 0;
      if (
        !confirm(
          linkedCount
            ? 'Delete account? ' + linkedCount + ' related entries will remain unlinked.'
            : 'Delete this entry?',
        )
      )
        return;
      const next = structuredClone(db);
      next[k].splice(index, 1);
      done(next);
    };
  f.onsubmit = (ev) => {
    ev.preventDefault();
    const next = structuredClone(db);
    const row = { ...r, id: old?.id ?? newId(next[k]) };
    if (k === 'debts' && !old) row.cardBalance = true;
    for (let key of inputs) {
      const field = controls[key],
        v = field.value.trim();
      if (field.required && !v) {
        $('#problem').textContent = 'Complete the required fields.';
        return;
      }
      if (key === 'acct' && v === String(r.acct ?? '')) continue;
      if (field.type === 'number' && v !== '' && !Number.isFinite(Number(v)))
        return problem('Enter a valid number.');
      if (old && v === (r[key] ?? '').toString() && key !== 'stage') continue;
      row[key] = field.type === 'number' ? Number(v) : v;
    }
    if (k === 'payouts') {
      const acct = next.accts.find((x) => String(x.id) === String(row.acct));
      const stage = old?.debitStage && String(old.acct) === String(row.acct) ? old.debitStage : acct?.stage;
      row.amt = splitNet(row.requestedAmount, row.splitPercent);
      if (!Number.isFinite(row.amt) || row.requestedAmount <= 0 || row.splitPercent < 0 || row.splitPercent > 100)
        return problem('Check the payout and percentage.');
      if (!old || old.debitStage || (old.requestedAmount && !old.legacyReceipt) || f.querySelector('#applyDebit')?.checked) {
        if (!acct && old?.debitStage && String(row.acct) === String(old.acct))
          return problem('Relink this payout to an account or explicitly choose Unlinked.');
        if (acct && !['live', 'funded'].includes(stage))
          return problem('Choose a funded or live account, or leave this payout unlinked.');
        if (acct) {row.debitStage = stage; delete row.legacyReceipt;}
        else delete row.debitStage;
      }else row.legacyReceipt=true;
    }
    if (
      k === 'debts' &&
      (row.base || 0) + (row.log || []).reduce((sum, x) => sum + Number(x.amt || 0), 0) > row.total + 0.001
    )
      return problem('Recorded payments exceed the opening balance.');
    if (k === 'accts') {
      if (f.dataset.share) row.defaultShare = +f.dataset.share;
      if (row.dd !== r.dd || row.stage !== r.stage || row.ddRule !== r.ddRule) delete row.bufferOffset;
      if (row.dd !== r.dd) row.limEst = false;
      row.passed = ['funded', 'live', 'lost'].includes(row.stage);
      if (row.stage === 'lost') row.stage = 'failed';
      if (!old || old.stage !== row.stage || old.passed !== row.passed) {
        if (row.passed && !row.passedDate) row.passedDate = old ? day() : row.date;
        if (row.stage === 'failed' && !row.blownDate) row.blownDate = old ? day() : row.date;
        if (row.stage !== 'failed') row.blownDate = '';
        if (!row.passed) row.passedDate = '';
      }
      if (!old || row.name !== old.name || old.stage !== row.stage || old.passed !== row.passed)
        row.history = [
          ...(row.history || []),
          {
            date: old ? day() : row.date,
            text: row.name + ' · ' + stages[row.stage] + (row.passed ? ' · passed' : ''),
          },
        ];
    }
    if (old) next[k][index] = row;
    else next[k].push(row);
    done(next);
  };
}
export function special(action, i, j, done) {
  const next = structuredClone(db),
    goal = action === 'goal',
    debt = next.debts[i],
    existing = debt?.log?.[j];
  if (!goal && (!debt || (j != null && !existing))) return notify('Payment or balance no longer exists.');
  modal(
    goal ? 'Monthly payout goal' : 'Log payment',
    `<form id="special"><label>${goal ? 'Monthly target' : 'Payment'} ($)<input name="amount" type="number" step=".01" min="${existing?.adj ? '-999999999' : '0'}" required value="${e(goal ? db.settings.goal : existing?.amt)}"></label>${goal ? '' : `<label>Date<input required type="date" name="date" value="${e(existing?.date || day())}"></label>`}<div class="inline"><button class="gold">Save</button>${existing ? '<button type="button" id="remove">Delete payment</button>' : ''}</div></form>`,
  );
  if (existing)
    $('#remove').onclick = () => {
      if (confirm('Delete payment?')) {
        debt.log.splice(j, 1);
        done(next);
      }
    };
  $('#special').onsubmit = (ev) => {
    ev.preventDefault();
    const f = ev.target,
      amt = Number(f.amount.value);
    if (!Number.isFinite(amt) || (amt < 0 && !existing?.adj)) return problem('Enter a valid amount.');
    if (goal) next.settings.goal = amt;
    else {
      if (amt > debt.total - paid(debt) + (existing?.amt || 0) + 0.001) {
        $('#problem').textContent = 'Payment exceeds balance.';
        return;
      }
      debt.log ||= [];
      const row = { id: newId(debt.log), ...existing, date: f.date.value, amt };
      if (existing) debt.log[j] = row;
      else debt.log.push(row);
    }
    done(next);
  };
}
