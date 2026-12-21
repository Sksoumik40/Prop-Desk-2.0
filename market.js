import { day, fmt } from './model.js?v=split1';
let times;
fetch('./sessions.json')
  .then((x) => x.json())
  .then((x) => {
    times = x;
    update();
  })
  .catch(() => {});
const zone = 'America/New_York';
const stamp = (ts, tz = zone) =>
  new Date(ts * 1000).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
function update() {
  const now = Date.now() / 1000;
  const cme = times?.CME_Equity.find((x) => x[1] > now);
  const open = cme && cme[0] <= now;
  document.body.classList.toggle('marketSun', !!times?.NYSE.some(([a, b]) => now >= a && now < b));
  const seconds = cme ? Math.floor(cme[open ? 1 : 0] - now) : 0;
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  document
    .querySelectorAll('.sessionTime')
    .forEach(
      (el) =>
        (el.textContent = cme
          ? 'CME · ' + (open ? 'Closes in ' : 'Opens in ') + clock
          : 'CME schedule unavailable'),
    );
  const table = document.querySelector('#exchanges');
  if (table) {
    table.innerHTML = [
      ['Tokyo', 'Asia/Tokyo', 9, 15.5],
      ['London', 'Europe/London', 8, 16.5],
      ['New York', zone, 9.5, 16],
    ]
      .map(([label, tz, start, end]) => {
        const parts = Object.fromEntries(
          new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            hourCycle: 'h23',
            hour: 'numeric',
            minute: 'numeric',
            weekday: 'short',
          })
            .formatToParts(new Date())
            .map((x) => [x.type, x.value]),
        );
        const h = +parts.hour + parts.minute / 60;
        const left = now + (start - h) * 3600,
          right = now + (end - h) * 3600;
        return (
          '<p>' +
          label +
          ' · ' +
          (h >= start && h < end && !['Sun', 'Sat'].includes(parts.weekday) ? 'In window' : 'Outside') +
          ' · ' +
          stamp(left) +
          ' – ' +
          stamp(right) +
          ' ET / ' +
          stamp(left, 'America/Chicago') +
          ' – ' +
          stamp(right, 'America/Chicago') +
          ' CT</p>'
        );
      })
      .join('');
  }
  const box = document.querySelector('#holidayList');
  if (box && times && !box.children.length) {
    const byDate = new Map(times.CME_Equity.map((x) => [new Date(x[1] * 1000).toISOString().slice(0, 10), x]));
    for (let i = 0; i < 365; i++) {
      const date = day(-i);
      if ([0, 6].includes(new Date(date + 'T12:00:00Z').getUTCDay()) || date > '2030-12-31') continue;
      const hours = byDate.get(date);
      if (!hours || hours[1] - hours[0] < 23 * 3600)
        box.insertAdjacentHTML(
          'beforeend',
          '<p>' +
            date +
            ' · ' +
            (hours
              ? 'Short session · closes ' +
                stamp(hours[1]) +
                ' ET / ' +
                stamp(hours[1], 'America/Chicago') +
                ' CT'
              : 'Closed') +
            '</p>',
        );
    }
  }
}
setInterval(update, 1000);
export function markets(root) {
  const div = document.createElement('section');
  div.className = 'suite';
  const tickers = ['CME_MINI:NQ1!', 'CME_MINI:ES1!', 'COMEX:GC1!'];
  const config = {
    symbols: tickers.map((proName, i) => ({ proName, title: ['NQ', 'ES', 'Gold'][i] })),
    colorTheme: 'dark',
    displayMode: 'adaptive',
    width: '100%',
    showSymbolLogo: true,
  };
  div.innerHTML = `<iframe width="100%" height="100" title="Delayed futures quotes" referrerpolicy="no-referrer" src="https://www.tradingview-widget.com/embed-widget/ticker-tape/?locale=en#${encodeURIComponent(JSON.stringify(config))}"></iframe>
 <p>Quotes depend on exchange availability and may be delayed. Alternative quotes · ${['NQ', 'ES', 'GC'].map((k) => '<a target="_blank" rel="noreferrer" href="https://finance.yahoo.com/quote/' + k + '%3DF/">' + k + ' ↗</a>').join(' · ')}</p>
 <details class="deskChapter"><summary class="sessionTime">CME sessions</summary><h3>Typical local trading windows</h3><div id="exchanges"></div><p>Approximate windows exclude local lunch breaks and holiday adjustments.</p><h3>US equity futures · upcoming exceptions</h3><div id="holidayList"></div><p>Estimated schedule via pandas_market_calendars through 2030. Product schedules differ. <a target="_blank" rel="noreferrer" href="https://www.cmegroup.com/trading-hours.html">Check CME ↗</a></p></details>
 <details class="deskChapter"><summary>NQ range position</summary><div class="inline">${['Day low', 'Last price', 'Day high'].map((t) => '<label>' + t + '<input type="number" min="0" step=".25"></label>').join('')}</div><output>Enter current NQ prices for the range indicator.</output></details>`;
  div.oninput = () => {
    const [l, v, h] = [...div.querySelectorAll('input')].map((x) => x.valueAsNumber);
    if (l >= 0 && v >= l && h > l && h >= v) {
      const n = Math.round(((v - l) * 100) / (h - l));
      div.querySelector('output').textContent = n + '% of day range · ' + fmt(v);
      sessionStorage.setItem('pd.range', day() + '|' + n);
      orb();
    } else div.querySelector('output').textContent = 'Check the low, last and high.';
  };
  root.querySelector('h1').closest('section').after(div);
  update();
}
export function orb() {
  const el = document.querySelector('#orb');
  if (!el) return;
  const [d, n] = (sessionStorage.getItem('pd.range') || '').split('|');
  if (d === day()) {
    el.style.color = +n > 60 ? 'var(--green)' : +n < 40 ? 'var(--red)' : 'var(--gold)';
    el.title = 'NQ · ' + n + '% of entered range';
  }
}
