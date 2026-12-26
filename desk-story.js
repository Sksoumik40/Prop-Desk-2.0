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
const cameraMs = (gate) => (gate < 2 ? 1750 : 2240);
const mix = (x, y, t) => x + (y - x) * t;

// Every opening belongs to the outgoing image, measured on a 400 × 225 stage.
// The image inside it is also the next camera stop, in either direction.
const screens = {
  0: [143, 68, 112, 63, 1], // Ultrawide monitor
  1: [249.5, 11.5, 118, 64, 0], // Recessed print behind the car
  3: [243, 35.5, 91.5, 48, 1], // Deck television
  4: [112, 39, 40, 84, 6], // Aircraft entrance
  5: [277, 0, 120, 135, 50], // Cabin window
  9: [151, 166, 32, 18, 0], // Waterfront tower
  6: [243, 105, 102, 17, 0], // Trading desk display
  11: [179, 75, 44, 44, 22], // Circular vault inset
  7: [42, 45, 25, 70, 0], // Framed print on the lounge wall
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
    add(
      3,
      "Money spent",
      amount(total(costs)),
      [
        ...ranked.map(([k, v]) => [k, amount(v / 100)]),
        ...(receivedTotal > 0
          ? [["Costs / payouts", percent(spent, receivedTotal)]]
          : []),
      ],
      "right",
    );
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
      "left",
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
      "right",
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
  const path = [0, 1, 3, 4, 5, 9, 6, ...(cards.length ? [11] : []), 7];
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
  const images = {};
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
    if (!ready || panels.length < 2) return;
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
  q(".dsNext").onclick = () => go(Math.floor(progress + 0.001) + 1);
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
            ? panels.length
            : 2 * panels.length - 1,
      );
    }
  };
  const display = document.createElement("canvas");
  display.width = 840;
  display.height = 472;
  function rebuild() {
    ({ panels, path, curve } = summary(range, hidden));
    const screen = display.getContext("2d");
    screen.fillStyle = "#090f11";
    screen.fillRect(0, 0, 840, 472);
    screen.textAlign = "center";
    screen.fillStyle = "#ebd6ae";
    screen.font = "44px Georgia, serif";
    screen.fillText("Prop Desk", 420, curve.length ? 135 : 250);
    if (curve.length) plot(screen, 840, 472, curve, 1, true);
    // Keep financial panel IDs and styling independent of the photographs.
    const scenes = { 2: 3, 3: 4, 4: 5, 5: 9 };
    stops = panels.map(({ id }) => path.indexOf(scenes[id] ?? id));
    index = -1;
    scroll.innerHTML = "<div></div>".repeat(
      panels.length === 1 ? 1 : 3 * panels.length,
    );
    q(".dsSteps").innerHTML = panels
      .map(
        (s, i) =>
          `<button aria-label="${e(s.name)}" title="${e(s.name)}" data-scene="${i}"></button>`,
      )
      .join("");
    q(".dsSteps").onclick = (ev) => {
      if (ev.target.dataset.scene != null)
        go(panels.length + Number(ev.target.dataset.scene));
    };
    q(".dsBottom").hidden = panels.length === 1;
    progress = panels.length === 1 ? 0 : panels.length;
    scroll.scrollTop = progress * scroll.clientHeight;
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
  // The corner office is the illuminated top storey. Continue its glass
  // facade down to the foreground so the sill never hangs above the city.
  function tower() {
    ctx.save();
    ctx.translate(151, 166);
    const glass = ctx.createLinearGradient(0, 0, 32, 0);
    glass.addColorStop(0, "#152438");
    glass.addColorStop(0.3, "#060c18");
    glass.addColorStop(0.65, "#243048");
    glass.addColorStop(1, "#090d16");
    ctx.fillStyle = "#090b13";
    ctx.fillRect(-0.55, -0.65, 33.1, 60);
    ctx.fillStyle = "#494243";
    ctx.fillRect(-0.55, -0.65, 33.1, 0.14);
    ctx.fillStyle = "#151725";
    ctx.beginPath();
    ctx.moveTo(32.55, -0.65);
    ctx.lineTo(38, 2.3);
    ctx.lineTo(38, 60);
    ctx.lineTo(32.55, 60);
    ctx.fill();
    for (let row = 0; row < 6; row++) {
      const top = 18.3 + row * 7;
      ctx.fillStyle = glass;
      ctx.fillRect(0, top, 32, 6.1);
      for (let col = 0; col < 10; col++) {
        const x = col * 3.2;
        if ((col * 7 + row * 3) % 11 < 3) {
          const light = ctx.createLinearGradient(x, top, x + 0.7, top + 6);
          light.addColorStop(0, "#d8a669");
          light.addColorStop(0.23, "#634329");
          light.addColorStop(0.75, "#171523");
          light.addColorStop(1, "#302c2d");
          ctx.fillStyle = light;
          ctx.fillRect(x, top, 3.1, 5.8);
          ctx.fillStyle = "#f7cf94";
          ctx.fillRect(x, top + 0.22, 3.1, 0.19);
        }
        ctx.fillStyle = "#050b14";
        ctx.fillRect(x, top, 0.15, 6.1);
        ctx.fillRect(x, top + 1.55, 3.2, 0.08);
        ctx.fillRect(x, top + 4.9, 3.2, 0.08);
        ctx.fillStyle = "#c3d3ed33";
        ctx.fillRect(x + 0.15, top, 0.05, 6.1);
      }
    }
    ctx.restore();
  }
  // A single camera traverses nested photographs. The outer bezel stays
  // in world coordinates. Only the contents visible through it are rendered.
  function paintStep(n, p, depth = 0) {
    const id = path[n % path.length];
    const [x, y, w, h, r] = screens[id],
      cx = x + w / 2,
      cy = id === 4 ? 72 : y + h / 2;
    const end =
      id === 4 ? 22 : Math.max(400 / w, 225 / h) * (r > 8 ? 1.35 : 1.04);
    const z = end ** p,
      travel = (z - 1) / (end - 1);
    ctx.save();
    ctx.translate(
      200 + (cx - 200) * (1 - travel),
      112.5 + (cy - 112.5) * (1 - travel),
    );
    ctx.scale(z, z);
    ctx.translate(-cx, -cy);
    ctx.drawImage(images[id], 0, 0, 400, 225);
    if (id === 9) tower();
    if (id === 0) {
      ctx.drawImage(images.case, 34, 70, 105, 59);
      ctx.drawImage(display, 259, 70, 105, 59);
    }
    if (depth < 4) {
      ctx.beginPath();
      if (id === 4) {
        // Trace the open doorway, keeping the stair rail in front.
        ctx.moveTo(112, 39);
        ctx.lineTo(130, 42);
        ctx.bezierCurveTo(146, 47, 154, 90, 146, 114);
        ctx.lineTo(119, 87);
        ctx.quadraticCurveTo(120, 56, 112, 39);
        ctx.closePath();
        ctx.moveTo(119, 91);
        ctx.lineTo(144, 116);
        ctx.lineTo(144, 123);
        ctx.lineTo(118, 123);
        ctx.closePath();
      } else if (id === 5) {
        // Follow the cabin window gasket instead of drawing over the trim.
        ctx.moveTo(291, 0);
        ctx.lineTo(372, 0);
        ctx.bezierCurveTo(405, 24, 412, 138, 357, 135);
        ctx.bezierCurveTo(322, 133, 299, 130, 290, 115);
        ctx.bezierCurveTo(275, 92, 270, 26, 291, 0);
        ctx.closePath();
      } else if (id === 7) {
        // Follow the perspective of the existing frame and leave the lamp exposed.
        ctx.moveTo(42, 45);
        ctx.lineTo(67, 60);
        ctx.lineTo(67, 113);
        ctx.lineTo(42, 115);
        ctx.lineTo(42, 105);
        ctx.lineTo(47, 105);
        ctx.lineTo(42, 88);
        ctx.closePath();
      } else ctx.roundRect(x, y, w, h, r);
      ctx.clip();
      // Reveal the full photograph as the aperture leaves the viewport.
      // Bound each axis by both the glass and the camera's visible extent.
      const coverage = (d, offset) => {
        const glass = d * z,
          view = 1 + Math.abs(offset) * (1 - travel);
        // Soften the handoff from glass to viewport without exposing edges.
        const band = 0.45 * (1 - travel);
        const margin =
          band > 0
            ? (band * clamp(1 - Math.abs(glass - view) / band) ** 2) / 4
            : 0;
        return Math.min(glass, view) + margin;
      };
      const size =
        Math.max(
          coverage(w / 400, cx / 200 - 1),
          coverage((id === 4 ? 104 : h) / 225, cy / 112.5 - 1),
        ) / z;
      ctx.translate(cx, cy);
      ctx.scale(size, size);
      ctx.translate(-200, -112.5);
      paintStep(n + 1, 0, depth + 1);
    }
    ctx.restore();
  }
  function draw(v) {
    v = v % panels.length;
    const i = Math.floor(v),
      f = v - i,
      nearest = Math.round(v),
      near = nearest % panels.length;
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
          ? "Loop to start ↓"
          : index === 0
            ? "Scroll to explore ↓"
            : "Next ↓";
      q(".dsPrev").disabled = false;
    }
    const position = mix(stops[i], stops[i + 1] ?? path.length, f);
    const a = reduced
      ? 1
      : 1 -
        smooth(
          (Math.abs(position - (stops[nearest] ?? path.length)) - 0.04) / 0.34,
        );
    panel.style.opacity = a;
    panel.style.translate = "0 " + (nearest - v) * 90 + "px";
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
    const pos = reduced
      ? stops[near]
      : Math.floor(position) + glide(position % 1);
    paintStep(Math.floor(pos), pos % 1);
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
      Math.min(3 * stops.length - 1, scroll.scrollTop / scroll.clientHeight),
    );
    const dt = Math.max(0, Math.min(45, now - prevTime));
    prevTime = now;
    const dir = Math.sign(target - progress);
    const section = dir > 0 ? Math.floor(progress) : Math.ceil(progress) - 1;
    const local = (section + stops.length) % stops.length;
    const next = stops[local + 1] ?? path.length;
    const gatesInStep = next - stops[local];
    // Ease through direction changes instead of reversing at full speed.
    const previous = velocity;
    velocity = mix(previous, dir, 1 - Math.exp(-dt / 42));
    const position = mix(stops[local], next, progress - section);
    const gate = dir > 0 ? Math.floor(position) : Math.ceil(position) - 1;
    const step =
      ((previous + velocity) * dt) / (2 * gatesInStep * cameraMs(gate));
    progress =
      reduced || dir === 0 || dir * step >= Math.abs(target - progress)
        ? target
        : Math.max(0, Math.min(3 * stops.length - 1, progress + step));
    if (Math.abs(progress - target) < 0.0005) progress = target;
    if (progress !== target) raf = requestAnimationFrame(tick);
    else if (
      panels.length > 1 &&
      Number.isInteger(progress) &&
      (progress < panels.length || progress >= 2 * panels.length)
    ) {
      // Recenter only at rest, on an identical copy of this scene.
      progress = panels.length + (progress % panels.length);
      scroll.scrollTop = progress * scroll.clientHeight;
    }
    draw(progress);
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
    [0, 1, 3, 4, 5, 6, 7, 9, 11, "case"].map(async (id) => {
      const img = new Image();
      images[id] = img;
      img.src =
        id === "case"
          ? "./art/carbon.webp"
          : "./art/story/" + (id === 1 ? "gallery" : id) + ".webp?v=ds5";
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
