import { badge } from './firms.js?v=split1';
import { db } from './model.js?v=split1';
import { e } from './ui.js';
import { day } from './model.js?v=split1';
const picker = document.createElement('dialog');
picker.id = 'choice';
picker.setAttribute('aria-label', 'Choose a value');
document.body.append(picker);
const selector = 'select,input[type=date],input[type=month],input[list]';
function open(t) {
  if (t.disabled || picker.open) return;
  const pick = (value) => {
    picker.close();
    t.value = value;
    for (const event of ['input', 'change']) t.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let [year, month] = (t.value || day()).split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function draw() {
    if (t.options || t.list) {
      const opts = Array.from((t.list || t).options);
      picker.innerHTML =
        '<div class="chooseTop"><input type="search" placeholder="Filter choices" aria-label="Search choices"><button data-close>✕</button></div><div class="opts">' +
        opts
          .map(
            (o, i) =>
              `<button data-choice="${i}" class="${o.value === t.value ? 'chosen' : ''}" ${o.disabled ? 'disabled' : ''}>${badge(t.name === 'acct' ? db.accts.find((a) => String(a.id) === o.value)?.firm : o.label, t.name !== 'acct')}${e(o.label || o.value)}</button>`,
          )
          .join('') +
        '</div>';
      picker.querySelector('input').oninput = (ev) =>
        picker
          .querySelectorAll('[data-choice]')
          .forEach((b) => (b.hidden = !b.textContent.toLowerCase().includes(ev.target.value.toLowerCase())));
      return;
    }
    const m = String(month).padStart(2, '0'),
      ym = year + '-' + m;
    const shift = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    const monthOnly = t.type === 'month';
    const vals = Array.from({ length: monthOnly ? 12 : new Date(year, month, 0).getDate() }, (_, j) => {
      const value = (monthOnly ? year : ym) + '-' + String(j + 1).padStart(2, '0');
      return `<button data-val="${value}" class="${t.value === value ? 'chosen' : ''}">${monthOnly ? months[j] : j + 1}</button>`;
    });
    picker.innerHTML = `<div class="chooseTop"><button data-shift="-12">«</button><button data-shift="-1">‹</button><b>${monthOnly ? '' : months[month - 1]} ${year}</b><button data-shift="1">›</button><button data-shift="12">»</button></div><div class="pickGrid ${monthOnly ? 'months' : ''}">${monthOnly ? '' : [...'MTWTFSS'].map((d) => '<small>' + d + '</small>').join('') + '<i></i>'.repeat(shift)}${vals.join('')}</div><div class="chooseTop"><button data-val="${day().slice(0, monthOnly ? 7 : 10)}">Today</button>${t.required ? '' : '<button data-val="">Clear</button>'}<button data-close>Cancel</button></div>`;
  }
  draw();
  picker.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (ev.target === picker || b?.hasAttribute('data-close')) return picker.close();
    if (!b) return;
    const { shift, val, choice } = b.dataset;
    if (choice != null) pick((t.list || t).options[choice].value);
    if (val != null) pick(val);
    if (shift) {
      const dt = new Date(year, month - 1 + (t.type === 'month' ? Math.sign(+shift) * 12 : +shift), 1);
      year = dt.getFullYear();
      month = dt.getMonth() + 1;
      draw();
    }
  };
  picker.showModal();
}
document.addEventListener(
  'mousedown',
  (ev) => {
    if (ev.target.matches(selector) && !ev.target.list) {
      ev.preventDefault();
      ev.target.focus();
    }
  },
  true,
);
document.addEventListener(
  'click',
  (ev) => {
    if (ev.target.matches(selector) && !ev.target.list) {
      ev.preventDefault();
      open(ev.target);
    }
  },
  true,
);
document.addEventListener(
  'keydown',
  (ev) => {
    if (ev.target.matches(selector) && ['Enter', ' ', 'F4'].includes(ev.key) && !ev.target.list) {
      ev.preventDefault();
      ev.stopPropagation();
      open(ev.target);
    }
  },
  true,
);
new MutationObserver(() => {
  for (const t of document.querySelectorAll('input[list]')) {
    const list = t.list;
    if (t._choices || !list) continue;
    t.removeAttribute('list');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Choose firm ⌄';
    b.onclick = () => {
      t.setAttribute('list', list.id);
      open(t);
      picker.addEventListener('close', () => t.removeAttribute('list'), { once: true });
    };
    t.after(b);
    t._choices = true;
  }
}).observe(document.body, { childList: true, subtree: true });
