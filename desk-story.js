import {
  db,
  active,
  cash,
  paid,
  received,
  total,
  fmt,
  combined,
  demo,
} from "./model.js?v=prop2";
import { e } from "./ui.js";

const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// Softer camera acceleration at each end while keeping the middle moving.
const glide = (t) => (smooth(t) + (1 - Math.cos(Math.PI * t)) / 2) / 2;
// The car pulls back to the yacht after the two opening camera moves.
const cameraMs = (gate) => (gate < 2 ? 865 : 1350);
const mix = (x, y, t) => x + (y - x) * t;

// Every opening belongs to the outgoing image, measured on a 400 × 225 stage.
// The image inside it is also the next camera stop, in either direction.
const screens = {
  3: [243, 35.5, 91.5, 48, 1],
  5: [278, 1, 118, 128, 50],
  6: [243, 105, 102, 17, 0],
};
function summary(range, hidden) {
  const within = (r) => !range || (r.date >= range[0] && r.date <= range[1]);
  const amount = (n) => (hidden ? "••••" : fmt(n));
  const rows = (k) => db[k].filter(within);
  const receipts = rows("payouts").filter(received),
    costs = rows("money"),
    withdrawn = rows("personal"),
    options = rows("optx");
  const live = db.accts.filter(active),
    trades = combined().filter(within);
  const cards = db.debts.filter((x) => x.cardBalance === true);
  const byFirm = new Map(),
    net = cash(db).filter(within),
    days = new Map();
  for (const r of costs) {
    const key = r.firm || "Unassigned";
    byFirm.set(key, (byFirm.get(key) || 0) + Math.round(r.amt * 100));
  }
  const ranked = [...byFirm].sort((a, b) => b[1] - a[1]);
  if (ranked.length > 4)
    ranked.push([
      "Other firms",
      ranked.splice(3).reduce((n, x) => n + x[1], 0),
    ]);
  for (const r of net)
    days.set(r.date, (days.get(r.date) || 0) + Math.round(r.amt * 100));
  let sum = 0;
  const curve = [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, n]) => [date, (sum += n)]);
  const percent = (v, base) =>
    hidden ? "••••" : ((100 * v) / base).toFixed(1) + "%";
  const receivedTotal = total(receipts),
    spent = total(costs);
  const before = total(cash({ ...db, personal: [] }).filter(within));
  const panels = [];
  function add(
    id,
    name,
    value,
    details = [],
    side = "left",
    accent = "#e6c99b",
  ) {
    panels.push({ id, name, value, details, side, accent });
  }
  add(0, "Desk story", "The Portfolio", [], "title");
  if (live.length)
    add(
      1,
      "Accounts today",
      live.length + " active",
      ["eval", "funded", "live"].flatMap((k) => {
        const n = live.filter((a) => a.stage === k).length;
        return n
          ? [[{ eval: "Evaluations", funded: "Funded", live: "Live" }[k], n]]
          : [];
      }),
    );
  if (receipts.length)
    add(
      2,
      "Payouts",
      amount(total(receipts)),
      [
        ["Received", receipts.length],
        ...(spent > 0
          ? [["Payouts per $1 spent", amount(receivedTotal / spent)]]
          : []),
        ["Average payout", amount(total(receipts) / receipts.length)],
        [
          "Largest payout",
          amount(receipts.reduce((max, r) => Math.max(max, r.amt), 0)),
        ],
      ],
      "left",
      "#a6efdf",
    );
  if (costs.length)
    add(3, "Money spent", amount(total(costs)), [
      ...ranked.map(([k, v]) => [k, amount(v / 100)]),
      ...(receivedTotal > 0
        ? [["Costs / payouts", percent(spent, receivedTotal)]]
        : []),
    ]);
  if (withdrawn.length)
    add(
      4,
      "Withdrawals",
      amount(total(withdrawn)),
      [
        ["Withdrawals", withdrawn.length],
        ["Average withdrawal", amount(total(withdrawn) / withdrawn.length)],
        ["Before withdrawals", amount(before)],
        ...(before > 0
          ? [["Profit withdrawn", percent(total(withdrawn), before)]]
          : []),
      ],
      "right",
      "#ffc79b",
    );
  if (trades.length || options.length) {
    const details = ["funded", "live"].flatMap((k) => {
      const r = trades.filter((x) => x.phase === k);
      return r.length
        ? [[k === "live" ? "Live P&L" : "Funded P&L", amount(total(r))]]
        : [];
    });
    if (options.length) details.push(["Options entries", options.length]);
    if (trades.length && options.length)
      details.push(["Options · separate", amount(total(options))]);
    add(
      5,
      trades.length ? "Trading P&L" : "Options P&L",
      amount(total(trades.length ? trades : options)),
      details,
      "left",
      "#bcd4ff",
    );
  }
  if (trades.length) {
    const sessions = new Map();
    for (const trade of trades)
      sessions.set(
        trade.date,
        (sessions.get(trade.date) || 0) + Math.round(100 * trade.amt),
      );
    const positive = [...sessions.values()].filter((x) => x > 0).length;
    add(
      6,
      "Positive trading days",
      positive + " of " + sessions.size,
      [
        ["Positive days", percent(positive, sessions.size)],
        ["Daily average", amount(total(trades) / sessions.size)],
        ["Best day", amount(Math.max(...sessions.values()) / 100)],
        ["Worst day", amount(Math.min(...sessions.values()) / 100)],
      ],
      "left",
      "#bce8ef",
    );
  }
  if (cards.length)
    add(
      11,
      "Payoff vault today",
      amount(total(cards.map((x) => ({ amt: x.total - paid(x) })))),
      [
        ["Cards", cards.length],
        ...(total(cards.map((c) => ({ amt: c.total }))) > 0
          ? [
              [
                "Paid off",
                percent(
                  total(cards.map((c) => ({ amt: paid(c) }))),
                  total(cards.map((c) => ({ amt: c.total }))),
                ),
              ],
            ]
          : []),
        ["Paid", amount(total(cards.map((x) => ({ amt: paid(x) }))))],
      ],
    );
  if (net.length) {
    // Peak-to-trough decline of cumulative prop cash, including withdrawals.
    let peak = 0,
      down = 0;
    for (const [, balance] of curve) {
      peak = Math.max(peak, balance);
      down = Math.max(down, peak - balance);
    }
    add(
      7,
      "True net profit",
      amount(total(net)),
      [
        ["Peak net cash", amount(peak / 100)],
        ["Largest cash drop", amount(down / 100)],
        ...(receivedTotal > 0
          ? [["Payouts retained", percent(total(net), receivedTotal)]]
          : []),
      ],
      "center",
      "#e7cb9c",
    );
  }
  const path = [
    0,
    "display",
    1,
    "wide",
    2,
    8,
    3,
    4,
    5,
    9,
    6,
    10,
    ...(cards.length ? [11] : []),
    7,
  ];
  return { panels, path, curve: hidden ? [] : curve };
}

export function openStory(range, hidden) {
  if (document.querySelector("#deskFilm")) return;
  const root = document.createElement("dialog");
  root.id = "deskFilm";
  root.setAttribute("aria-label", "Desk Story");
  root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="dsShade"></div>
 <div class="dsScroll" tabindex="0" aria-label="Scroll to explore"></div>
 <div class="dsPanel" aria-live="polite"></div>
 <div class="dsTop"><span class="dsBrand">Prop Desk</span><span class="dsStamp">${demo ? "Demo · " : ""}${range ? range.map(e).join(" — ") : "All time"}</span><button class="dsClose">Back to dashboard ×</button></div>
 <div class="dsBottom"><button class="dsPrev" aria-label="Previous scene">↑</button><div class="dsSteps"></div><button class="dsNext">Loading…</button></div>`;
  document.body.append(root);
  root.showModal();
  const q = (s) => root.querySelector(s),
    scroll = q(".dsScroll"),
    panel = q(".dsPanel"),
    canvas = q("canvas"),
    ctx = canvas.getContext("2d", { alpha: false });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const controller = new AbortController(),
    signal = controller.signal;
  const images = {},
    textures = {};
  let panels,
    path,
    curve,
    stops,
    index = -1,
    raf = 0,
    ready = false,
    progress = 0,
    velocity = 0,
    prevTime = 0;
  q(".dsClose").onclick = () => root.close();
  root.onclose = () => {
    controller.abort();
    cancelAnimationFrame(raf);
    root.remove();
  };
  function go(i) {
    if (!ready) return;
    scroll.scrollTo({
      top: Math.max(0, i) * scroll.clientHeight,
      behavior: "instant",
    });
  }
  // Normalize wheel notches and trackpad bursts. Reversing direction retraces
  // the current camera path immediately, even halfway through an opening.
  let lastWheel = 0,
    delta = 0,
    direction = 0,
    taken = false;
  root.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || !ready || !event.deltaY) return;
      event.preventDefault();
      const now = performance.now(),
        dir = Math.sign(event.deltaY);
      if (now - lastWheel > 145 || dir !== direction) {
        delta = 0;
        taken = false;
      }
      lastWheel = now;
      direction = dir;
      if (taken) return;
      delta += Math.abs(event.deltaY) * (event.deltaMode ? 24 : 1);
      if (delta < 46) return;
      taken = true;
      go(
        dir > 0
          ? Math.floor(progress + 0.001) + 1
          : Math.ceil(progress - 0.001) - 1,
      );
    },
    { passive: false },
  );
  q(".dsPrev").onclick = () => go(Math.ceil(progress - 0.001) - 1);
  q(".dsNext").onclick = () => go(index === panels.length - 1 ? 0 : index + 1);
  root.onkeydown = (ev) => {
    ev.stopPropagation();
    if (!ready || ev.ctrlKey || ev.metaKey) return;
    const key = ev.key;
    const step = {
      ArrowDown: 1,
      ArrowRight: 1,
      PageDown: 1,
      ArrowUp: -1,
      ArrowLeft: -1,
      PageUp: -1,
    }[key];
    if (step || key === "Home" || key === "End") {
      ev.preventDefault();
      go(
        step
          ? step > 0
            ? Math.floor(progress + 0.001) + 1
            : Math.ceil(progress - 0.001) - 1
          : key === "Home"
            ? 0
            : panels.length - 1,
      );
    }
  };
  function rebuild() {
    ({ panels, path, curve } = summary(range, hidden));
    stops = panels.map((p) => path.indexOf(p.id));
    index = -1;
    scroll.innerHTML = panels.map(() => "<div></div>").join("");
    q(".dsSteps").innerHTML = panels
      .map(
        (s, i) =>
          `<button aria-label="${e(s.name)}" title="${e(s.name)}" data-scene="${i}"></button>`,
      )
      .join("");
    q(".dsSteps").onclick = (ev) => {
      if (ev.target.dataset.scene != null) go(+ev.target.dataset.scene);
    };
    q(".dsBottom").hidden = panels.length === 1;
    // Virtual camera waypoints 8 and 10 share the surrounding full-size art.
    textures[6] = path.includes(11) ? images[11] : images[7];
    resize();
  }
  function resize() {
    if (!ready) return;
    const scale = Math.min(devicePixelRatio || 1, 2, 3200 / root.clientWidth);
    canvas.width = Math.round(root.clientWidth * scale);
    canvas.height = Math.round(root.clientHeight * scale);
    ctx.imageSmoothingQuality = "medium";
    draw(progress);
  }
  // Zoom the entire scene, with the next view fixed to the physical screen.
  // Its clip only opens up after the bezel is outside the viewport.
  function throughScreen(id, p) {
    const [x, y, w, h, r] = screens[id];
    const destination = id === 6 ? textures[6] : images[id === 5 ? 9 : 4];
    const scale = Math.pow(
      Math.max(400 / w, 225 / h) * (r > 2 ? 1.35 : 1.015),
      p,
    );
    const cx = x + w / 2,
      cy = y + h / 2;
    const pan = 1 - 1 / scale;
    const k =
      pan / (1 - 1 / (Math.max(400 / w, 225 / h) * (r > 2 ? 1.35 : 1.015)));
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(
      200 / scale - mix(200, cx, k),
      112.5 / scale - mix(112.5, cy, k),
    );
    ctx.drawImage(images[id], 0, 0, 400, 225);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    const detail = Math.max(
      Math.min(
        w / 400,
        (1 + (Math.abs(200 - cx) * (1 - k) * scale) / 200) / scale,
      ),
      Math.min(
        h / 225,
        (1 + (Math.abs(112.5 - cy) * (1 - k) * scale) / 112.5) / scale,
      ),
    );
    const width = 400 * detail;
    ctx.drawImage(
      destination,
      cx - width / 2,
      cy - 112.5 * detail,
      width,
      225 * detail,
    );
    ctx.restore();
  }
  // Source coordinates are interpolated in logarithmic zoom space.
  function crop(x, y, width, render) {
    ctx.save();
    ctx.scale(400 / width, 400 / width);
    ctx.translate(width / 2 - x, (width * 9) / 32 - y);
    render();
    ctx.restore();
  }
  function board(t) {
    // Match the illuminated stair nosings in both shots. The same scroll
    // coordinate always renders the same step, including when reversing.
    const u = glide(clamp(t * 2)),
      v = glide(clamp(2 * t - 1));
    if (t < 0.54) {
      const width = 400 * Math.pow(60 / 400, u),
        k = (400 - width) / 340;
      crop(mix(200, 350, k), mix(112.5, 175.4, k), width, () =>
        harbour(ctx, 2),
      );
    }
    if (t > 0.46) {
      const width = 151 * Math.pow(400 / 151, v),
        k = (width - 151) / 249;
      ctx.save();
      ctx.globalAlpha = smooth((t - 0.46) / 0.08);
      crop(mix(206, 200, k), mix(162, 112.5, k), width, () =>
        throughScreen(3, 0),
      );
      ctx.restore();
    }
  }
  // One registered stern, at three camera distances. Keep the high-detail
  // garage inset fixed in yacht coordinates so the wheels never slide.
  function garageDetail() {
    const tile = document.createElement("canvas");
    const img = images[1];
    tile.width = img.naturalWidth;
    tile.height = img.naturalHeight;
    const c = tile.getContext("2d");
    c.scale(tile.width / 265, tile.height / 149.0625);
    c.drawImage(img, 0, 0, 265, 149.0625);
    // Blend along the shadowed walls and floor, outside the vehicle silhouette.
    c.globalCompositeOperation = "destination-in";
    for (const g of [
      c.createLinearGradient(85, 0, 255, 0),
      c.createLinearGradient(0, 45, 0, 107),
    ]) {
      g.addColorStop(0, "transparent");
      g.addColorStop(0.095, "black");
      g.addColorStop(0.91, "black");
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(0, 0, 265, 150);
    }
    return tile;
  }
  function stern(c) {
    c.drawImage(images[2], 0, 0, 400, 225);
    textures.detail ??= garageDetail();
    c.drawImage(textures.detail, 44.5, 63, 265, 149.0625);
  }
  function harbour(c, t) {
    // Pull out from the dry garage to water level, then approach the stairs.
    const scale = t <= 1 ? mix(1.75, 1, t) : mix(1, 1.58, t - 1);
    const left = t <= 1 ? mix(70, 0, t) : mix(0, 400 - 400 / scale, t - 1);
    const top = t <= 1 ? mix(72, 0, t) : mix(0, 13, t - 1);
    c.save();
    c.scale(scale, scale);
    c.translate(-left, -top);
    stern(c);
    c.restore();
  }
  function monitor(p) {
    const frame = [143, 68, 112, 63];
    const [x, y, w, h] = frame;
    const zoom = Math.pow(400 / w, p);
    ctx.save();
    ctx.translate(200, 112.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-mix(200, x + w / 2, p), -mix(112.5, y + h / 2, p));
    ctx.drawImage(images[0], 0, 0, 400, 225);
    ctx.drawImage(images.case, 34, 70, 105, 59);
    ctx.drawImage(images[4], 259, 70, 105, 59);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(w / 400, h / 225);
    harbour(ctx, 0);
    ctx.restore();
    ctx.restore();
  }
  function paintStep(n, p) {
    const id = path[n];
    if (id === 0 || id === "display") {
      monitor(id === 0 ? p * 0.38 : 0.38 + p * 0.62);
      return;
    }
    if (id === 1 || id === "wide") {
      harbour(ctx, id === 1 ? p : 1 + p);
      return;
    }
    if (id === 2 || id === 8) return board((id === 8 ? 1 + p : p) / 2);
    if (id === 3 || id === 5) return throughScreen(id, p);
    if (id === 6 || id === 10)
      return throughScreen(6, (id === 10 ? 1 + p : p) / 2);
    if (id === 7) return ctx.drawImage(images[7], 0, 0, 400, 225);
    // Follow the jet door, the city skyline, or the vault's central wheel.
    const [x, y, zoom] =
      id === 4 ? [132, 86, 4] : id === 9 ? [93, 104, 3] : [200, 97, 4];
    const width = 400 / Math.pow(zoom, p),
      k = (400 - width) / (400 - 400 / zoom);
    crop(mix(200, x, k), mix(112.5, y, k), width, () =>
      ctx.drawImage(images[id], 0, 0, 400, 225),
    );
    if (p > 0.57) {
      ctx.save();
      ctx.globalAlpha = smooth((p - 0.57) / 0.4);
      crop(200, 112.5, 320 + 80 * p, () => {
        if (id === 4) throughScreen(5, 0);
        else if (id === 9) throughScreen(6, 0);
        else ctx.drawImage(images[7], 0, 0, 400, 225);
      });
      ctx.restore();
    }
  }
  function draw(v) {
    const i = Math.min(Math.floor(v), stops.length - 1),
      f = v - i;
    const near = Math.min(Math.round(v), stops.length - 1);
    if (index !== near) {
      index = near;
      const s = panels[index];
      panel.dataset.side = s.side;
      panel.dataset.shot = s.id;
      panel.style.setProperty("--accent", s.accent);
      panel.innerHTML =
        `<div class="dsName">${e(s.name)}</div><div class="dsValue">${e(s.value)}</div>` +
        '<div class="dsFigures">' +
        s.details
          .map(
            ([k, a]) =>
              `<div class="dsRow"><span>${e(k)}</span><b>${e(a)}</b></div>`,
          )
          .join("") +
        "</div>";
      q(".dsNext").textContent =
        index === panels.length - 1
          ? "Replay ↑"
          : index === 0
            ? "Scroll to explore ↓"
            : "Next ↓";
      q(".dsPrev").disabled = false;
    }
    const position = mix(stops[i], stops[i + 1] ?? stops[i], f);
    const a = reduced
      ? 1
      : 1 - smooth((Math.abs(position - stops[near]) - 0.04) / 0.34);
    panel.style.opacity = a;
    panel.style.translate = "0 " + (near - v) * 90 + "px";
    [...q(".dsSteps").children].forEach((b, j) =>
      b.style.setProperty("--fill", clamp(v - j + 1) * 100 + "%"),
    );
    const W = canvas.width,
      H = canvas.height,
      portrait = W <= H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#090a0c";
    ctx.fillRect(0, 0, W, H);
    const scale = portrait ? W / 400 : Math.min(W / 400, H / 225);
    const y = portrait
      ? Math.max(H * 0.11, H * 0.31 - 112.5 * scale)
      : (H - scale * 225) / 2;
    ctx.setTransform(scale, 0, 0, scale, (W - 400 * scale) / 2, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 400, 225);
    ctx.clip();
    // The display is a fly-through, never a pause. The wide reveal has no
    // scroll stop of its own. Reverse travel evaluates the same camera.
    const pos = reduced
      ? stops[near]
      : position < 2
        ? 2 * glide(position / 2)
        : (position >= 4 && position < 6) || (position >= 10 && position < 12)
          ? 2 * Math.floor(position / 2) + 2 * glide((position % 2) / 2)
          : Math.floor(position) + glide(position % 1);
    paintStep(Math.floor(pos), pos % 1);
    // Reflected light follows camera position, including on the return trip.
    if (!reduced) {
      const gleam = (x, y, radius, intensity, color, stretch = 1) => {
        if (intensity <= 0) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(stretch, 1);
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = intensity;
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        light.addColorStop(0, color);
        light.addColorStop(1, "transparent");
        ctx.fillStyle = light;
        ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        ctx.restore();
      };
      const focus = (id) => 1 - smooth(Math.abs(pos - path.indexOf(id)) * 2.65);
      const travel = pos - path.indexOf("wide");
      if (focus("wide") > 0)
        for (let j = 0; j < 36; j++) {
          gleam(
            125 + ((j * 47) % 262) + travel * 25,
            184 + ((j * 109) % 40),
            1.4,
            focus("wide") * Math.cos(j + travel * 16) ** 8 * 0.8,
            "#b3ffe9",
            5,
          );
        }
      gleam(245, 30, 12, focus(9) * 0.9, "#ff5947");
      gleam(261, 116, 7, focus(1) * 0.47, "#b8ecff", 3);
      gleam(165, 116, 5, focus(1) * 0.38, "#cdefff", 2);
    }
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const side = panels[near].side;
    if (side !== "title") {
      const shade = portrait
        ? ctx.createLinearGradient(0, H * 0.35, 0, H * 0.61)
        : ctx.createLinearGradient(
            side === "right" ? W : 0,
            0,
            side === "right" ? W * 0.32 : W * 0.68,
            0,
          );
      shade.addColorStop(0, portrait ? "#090a0c00" : "#050609f5");
      shade.addColorStop(1, portrait ? "#090a0c" : "#05060900");
      ctx.globalAlpha = a;
      ctx.fillStyle = side === "center" ? "#05060999" : shade;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (side === "center" && curve.length) plot(ctx, W, H, curve, a, portrait);
  }
  function tick(now) {
    raf = 0;
    const target = Math.max(
      0,
      Math.min(stops.length - 1, scroll.scrollTop / scroll.clientHeight),
    );
    const dt = Math.max(0, Math.min(45, now - prevTime));
    prevTime = now;
    const dir = Math.sign(target - progress);
    const section = dir > 0 ? Math.floor(progress) : Math.ceil(progress) - 1;
    const gatesInStep = stops[section + 1] - stops[section] || 1;
    // Ease through direction changes instead of reversing at full speed.
    const previous = velocity;
    velocity = mix(previous, dir, 1 - Math.exp(-dt / 42));
    const position = mix(
      stops[section],
      stops[section + 1],
      progress - section,
    );
    const gate = dir > 0 ? Math.floor(position) : Math.ceil(position) - 1;
    const step =
      ((previous + velocity) * dt) / (2 * gatesInStep * cameraMs(gate));
    progress =
      reduced || dir === 0 || dir * step >= Math.abs(target - progress)
        ? target
        : Math.max(0, Math.min(stops.length - 1, progress + step));
    if (Math.abs(progress - target) < 0.0005) progress = target;
    draw(progress);
    if (progress !== target) raf = requestAnimationFrame(tick);
  }
  scroll.onscroll = () => {
    if (ready && !raf) {
      prevTime = performance.now();
      velocity = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  window.addEventListener("resize", resize, { signal });
  window.addEventListener(
    "cloudchange",
    () => {
      if (ready) {
        progress = 0;
        scroll.scrollTop = 0;
        rebuild();
      }
    },
    { signal },
  );
  scroll.focus();
  Promise.all(
    [0, 1, 2, 3, 4, 5, 6, 7, 9, 11, "case"].map(async (id) => {
      const img = new Image();
      images[id] = img;
      img.src =
        id === "case"
          ? "./art/carbon.webp"
          : "./art/story/" + id + ".webp?v=ds5";
      await img.decode();
    }),
  )
    .then(() => {
      if (root.open) {
        ready = true;
        rebuild();
      }
    })
    .catch(() => {
      panel.textContent = "Could not load Desk Story. Close and try again.";
      q(".dsBottom").hidden = true;
    });
}
function plot(ctx, w, h, curve, opacity, portrait) {
  const values = curve.map((r) => r[1]),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const X = (i) =>
    w * (0.09 + 0.82 * (values.length === 1 ? 0.5 : i / (values.length - 1)));
  const Y = (n) => h * (0.78 - 0.29 * (hi === lo ? 0.5 : (n - lo) / (hi - lo)));
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = "#bcf6d3";
  ctx.shadowColor = "#4fffc1";
  ctx.shadowBlur = 14;
  ctx.lineWidth = Math.max(2, w / 490);
  ctx.lineJoin = "round";
  ctx.beginPath();
  const end = (values.length - 1) * smooth(opacity),
    idx = Math.floor(end);
  for (let i = 0; i <= idx; i++) ctx.lineTo(X(i), Y(values[i]));
  const tip = mix(values[idx], values[idx + 1] ?? values[idx], end - idx);
  ctx.lineTo(X(end), Y(tip));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(end), Y(tip), ctx.lineWidth * 2, 0, 7);
  ctx.fillStyle = "#e0fff1";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff5e5";
  ctx.font = (portrait ? w * 0.031 : w * 0.014) + "px DeskNumbers, sans-serif";
  ctx.fillText(curve[0][0], w * 0.09, h * 0.85);
  ctx.textAlign = "center";
  ctx.fillText("Net cash", w * 0.5, h * 0.85);
  ctx.textAlign = "right";
  ctx.fillText(curve.at(-1)[0], w * 0.91, h * 0.85);
  ctx.restore();
}
