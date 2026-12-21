import { e } from './ui.js';
const clock = (date, zone = 'New_York', opts = { hour: '2-digit', minute: '2-digit', hour12: false }) =>
  new Date(date).toLocaleString('en-US', { ...opts, timeZone: 'America/' + zone });
const date = (d) => clock(d, 'New_York', { weekday: 'short', month: 'short', day: 'numeric' });
const num = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function markets(root) {
  root.innerHTML =
    '<div class="suite"><small>MARKET / US FUTURES</small><h1>Market</h1><div id="quotes">Loading snapshots…</div><section class="deskChapter"><h3>Economic calendar</h3><div class="deskTools"><button data-filter="all">All events</button><button data-filter="today">Today</button><button data-filter="high">High impact</button><a href="https://www.forexfactory.com/calendar" target="_blank" rel="noreferrer">Full calendar ↗</a></div><div id="events"></div></section></div>';
  const q = root.querySelector('#quotes'),
    cal = root.querySelector('#events');
  let data,
    filter = 'all';
  function show() {
    q.innerHTML =
      Object.entries({ NQ: 'Nasdaq 100', ES: 'S&P 500', GC: 'Gold' })
        .map(([s, title]) => {
          const r = data.quotes[s],
            d = r?.last - r?.prev;
          return `<a href="https://finance.yahoo.com/quote/${s}%3DF/" target="_blank" rel="noreferrer"><small>${s} · ${title} ↗</small><strong>${r ? num(r.last) : '—'}</strong>${r ? `<b class="${d < 0 ? 'negative' : 'positive'}">${d > 0 ? '+' : ''}${num(d)} · ${num((d / r.prev) * 100)}%</b><small>${date(r.at * 1000)} · ${clock(r.at * 1000)} ET / ${clock(r.at * 1000, 'Chicago')} CT</small>` : ''}</a>`;
        })
        .join('') + '<small>Delayed snapshots · Change from previous close · Yahoo Finance</small>';
    const rows = data.events.filter(
      (x) => filter === 'all' || (filter === 'today' ? date(x.date) === date(Date.now()) : x.impact === 'High'),
    );
    cal.innerHTML =
      '<div class="eventScroll"><table><thead><tr><th>Day</th><th>ET</th><th>CT</th><th>US release</th><th>Impact</th><th>Forecast</th><th>Prior</th></tr></thead><tbody>' +
      rows
        .map(
          (x) =>
            `<tr><td>${date(x.date)}</td><td>${clock(x.date)}</td><td>${clock(x.date, 'Chicago')}</td><td>${e(x.title)}</td><td class="${x.impact === 'High' ? 'negative' : ''}">${e(x.impact)}</td><td>${e(x.forecast || '—')}</td><td>${e(x.previous || '—')}</td></tr>`,
        )
        .join('') +
      '</tbody></table></div>' +
      (rows.length ? '' : '<p>No matching releases in this snapshot.</p>') +
      '<small>Forex Factory · Updated ' +
      new Date(data.updated).toLocaleDateString() +
      '</small>';
    root.querySelectorAll('[data-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', filter === b.dataset.filter);
      b.onclick = () => {
        filter = b.dataset.filter;
        show();
      };
    });
  }
  async function load(url) {
    try {
      const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) return;
      const next = await r.json();
      if (!q.isConnected || (data && data.updated > next.updated)) return;
      data = next;
      show();
    } catch {}
  }
  Promise.all([
    load('./market-data.json'),
    load('https://raw.githubusercontent.com/Sksoumik40/Prop-Desk-2.0/market-snapshots/market-data.json'),
  ]).then(() => {
    if (!data) q.textContent = 'Snapshots unavailable.';
  });
}
