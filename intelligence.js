import {
  paid,
  cats,
  db,
  day,
  active,
  combined,
  fmt,
  total,
  received,
  risk,
  financialSummary,
  stages,
  demo,
} from "./model.js?v=3";
import { badge, rules } from "./firms.js";
import { e } from "./ui.js";

const thresholds = new Map();
const tabs = [
  "Morning brief",
  "Account health",
  "Simulators",
  "Firm returns",
  "Trading habits",
  "Monthly recap",
  "Planning",
];
const same = (a, x) => String(a.id) === String(x.acct);
const phase = (a) =>
  db.pnl.filter(
    (x) =>
      same(a, x) &&
      x.phase === a.stage &&
      !a.previousPhaseEntries?.includes(x.id) &&
      (a.stage !== "eval" || !a.s2 || x.date >= a.s2),
  );
const daily = (rows) => {
  const days = new Map();
  for (const x of rows)
    days.set(
      x.date,
      (days.get(x.date) || 0) + Math.round(100 * (x.amt ?? x.pnl)),
    );
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, amt: v / 100 }));
};
const name = (a) => badge(a.firm) + " " + e(a.name || a.firm);
const card = (label, value, text = "") =>
  `<article><small>${label}</small><h3>${value}</h3>${text}</article>`;
const line = (left, right) =>
  `<div class="irow"><span>${left}</span><strong>${right}</strong></div>`;
const meter = (n) =>
  `<progress max="100" value="${Math.min(100, Math.max(0, n))}"></progress>`;
const grid = (...cards) => '<div class="igrid">' + cards.join("") + "</div>";
const field = (key, label, value, min = 0, step = "0.01") =>
  `<label>${label}<input aria-label="${label}" type="number" name="${key}" min="${min}" step="${step}" value="${value}"></label>`;
const number = (root, k) =>
  root.querySelector("[name=" + k + "]").valueAsNumber;
const clamp = (n) => Math.max(0, Math.min(100, n));
function health(a) {
  const r = risk(a),
    dd = Math.abs(a.dd),
    last = daily(phase(a)).slice(-5);
  const losses = last.reduce((n, x) => n + Math.max(0, -x.amt), 0);
  const score = dd
    ? Math.round(
        clamp(
          clamp((100 * r.headroom) / dd) - Math.min(25, (50 * losses) / dd),
        ),
      )
    : null;
  return { a, ...r, score, losses };
}
function brief(accounts) {
  const stats = financialSummary(),
    ranked = accounts
      .map(health)
      .filter((x) => x.score != null)
      .sort((a, b) => a.score - b.score);
  const pending = db.payouts.filter((x) =>
    ["pending", "requested"].includes(x.status),
  );
  const costs = db.money.filter((x) => x.date > day() && x.date <= day(-7));
  const latest = daily(combined().filter((x) => x.date <= day())).at(-1);
  return (
    grid(
      card(
        "Latest trading day",
        latest ? fmt(latest.amt) : "No entries",
        latest ? e(latest.date) + " · Funded, live & options" : "",
      ),
      card(
        "Awaiting payout",
        fmt(total(pending)),
        pending.length + " open requests",
      ),
      card(
        "Break-even gap",
        fmt(Math.max(0, -stats.propProfit)),
        stats.propProfit >= 0
          ? fmt(stats.propProfit) + " above trading costs"
          : "Additional payouts needed",
      ),
    ) +
    grid(
      card(
        "Review first",
        "Lowest survival scores",
        ranked
          .slice(0, 4)
          .map((x) =>
            line(name(x.a), x.score + "/100 · " + fmt(x.headroom) + " left"),
          )
          .join("") || "Add drawdown limits to active accounts.",
      ),
      card(
        "Next 7 days",
        fmt(total(costs)) + " in logged costs",
        costs
          .map((x) => line(e(x.date) + " · " + e(x.firm), fmt(x.amt)))
          .join("") ||
          "No future costs recorded. Recurring fees are not inferred.",
      ),
    ) +
    card(
      "Payout watch",
      "Since last receipt",
      accounts
        .filter((a) => a.stage !== "eval")
        .map((a) =>
          line(
            name(a),
            fmt(total(cycle(a))) + " · " + daily(cycle(a)).length + " days",
          ),
        )
        .join("") || "No funded or live accounts.",
    ) +
    '<details><summary>US economic events · TradingView</summary><a target="_blank" rel="noreferrer" href="https://www.tradingview.com/economic-calendar/">Full calendar ↗</a><div id="ievents"></div></details>'
  );
}
function cycle(a) {
  const last = db.payouts
    .filter((x) => same(a, x) && received(x))
    .map((x) => x.date)
    .sort()
    .at(-1);
  return phase(a).filter((x) => !last || x.date > last);
}
function accountsView(accounts) {
  return (
    "<p>Survival score = remaining buffer as a percentage of original drawdown (capped at 100), less up to 25 points for losses over the last five recorded sessions. This is a risk indicator, not a probability.</p>" +
    grid(
      ...accounts.map((a, i) => {
        const h = health(a);
        return card(
          e(stages[a.stage]) + " · " + e(a.firm),
          name(a),
          h.score === null
            ? "Drawdown limit missing"
            : meter(h.score) +
                line("Survival score", h.score + "/100") +
                line("Buffer left", fmt(h.headroom)) +
                line("Recent losing days combined", fmt(h.losses)),
        );
      }),
    ) +
    "<h2>Payout readiness</h2><p>Enter your plan thresholds for this session. Counts trading days after the last linked receipt, excluding receipt day. Check consistency, buffers, payout windows and other terms with your firm.</p>" +
    grid(
      ...accounts
        .filter((a) => a.stage !== "eval")
        .map((a, i) =>
          card(
            e(a.firm),
            name(a),
            `<section data-cycle="${i}">${line("Cycle profit", fmt(total(cycle(a))))}<div class="ifields">${field("target", "Profit required $", "")}${field("days", "Days needed", "", 0, 1)}${field("min", "Daily minimum $", 0)}</div><output></output></section>` +
              rules(a),
          ),
        ),
    ) +
    (accounts.some((a) => a.stage !== "eval")
      ? ""
      : "Funded and live accounts appear here.")
  );
}
function readiness(root, a) {
  const target = number(root, "target"),
    days = number(root, "days"),
    min = number(root, "min");
  const rows = cycle(a),
    p = total(rows),
    d = daily(rows).filter((x) => x.amt >= min).length;
  root.querySelector("output").innerHTML =
    target >= 0 &&
    Number.isInteger(days) &&
    days >= 0 &&
    min >= 0 &&
    (target || days)
      ? meter(100 * Math.min(target ? p / target : 1, days ? d / days : 1)) +
        line("Profit still needed", fmt(Math.max(0, target - p))) +
        line(d + " qualifying days", Math.max(0, days - d) + " more")
      : "Set profit and day requirements. Use 0 for an unused rule.";
}
function sims(accounts) {
  return (
    "<p>Hypothetical scenarios only. No account, balance or ledger entry will change.</p>" +
    grid(
      card(
        "01 / Drawdown",
        "Stress test",
        accounts.length
          ? `<section id="stress"><label>Account<select>${accounts.map((a, i) => `<option value="${i}">${e(a.firm + " · " + a.name)}</option>`).join("")}</select></label><div class="ifields">${field("delta", "Daily P&L $", -200, -1e9)}${field("sessions", "Sessions", 3, 1, 1)}</div><output></output></section>`
          : "Add an active account to simulate drawdown.",
      ),
      card(
        "02 / Portfolio",
        "What if…",
        `<section id="what"><div class="ifields">${field("pass", "Evals passed", 0, 0, 1)}${field("lost", "Funded lost", 0, 0, 1)}${field("paid", "New payouts $", 0)}${field("cost", "Extra fees $", 0)}</div><output></output></section>`,
      ),
    )
  );
}
function simulate(root, accounts) {
  const n = (k) => number(root, k),
    a = accounts[root.querySelector("select")?.value];
  if (a) {
    const r = risk(a),
      delta = n("delta"),
      days = n("sessions");
    let floor = r.floor,
      v = r.value,
      b = r.headroom,
      i = 0;
    const cap = { eod0: 0, eod100: 100, eodfree: Infinity }[r.rule];
    if (
      a.dd &&
      Number.isInteger(days) &&
      days <= 365 &&
      days > 0 &&
      Number.isFinite(delta)
    ) {
      while (i < days && b > 0) {
        i++;
        v += delta;
        const next =
          cap == null
            ? floor
            : Math.max(floor, Math.min(cap, v - Math.abs(a.dd)));
        b = Math.round((b + delta - (next - floor)) * 100) / 100;
        floor = next;
      }
      root.querySelector("#stress output").innerHTML =
        line("Current buffer", fmt(r.headroom)) +
        meter((100 * b) / Math.abs(a.dd)) +
        line("Projected buffer", fmt(b)) +
        line("Phase P&L", fmt(v)) +
        (b <= 0 ? "Limit reached by session " + i : "Above the limit") +
        " · " +
        e(r.rule) +
        " · Daily closes only";
    } else
      root.querySelector("#stress output").textContent =
        "Requires a drawdown limit, daily P&L and 1–365 sessions.";
  }
  const ev = accounts.filter((a) => a.stage === "eval").length,
    f = accounts.filter((a) => a.stage === "funded").length,
    p = n("pass"),
    l = n("lost"),
    cash = financialSummary();
  root.querySelector("#what output").innerHTML =
    [p, l].every((x) => Number.isInteger(x) && x >= 0) &&
    p <= ev &&
    l <= f + p &&
    n("paid") >= 0 &&
    n("cost") >= 0
      ? line("Evaluations", ev + " → " + (ev - p)) +
        line("Funded", f + " → " + (f + p - l)) +
        line("Retained cash now", fmt(cash.retainedCash)) +
        line("Projected cash", fmt(cash.retainedCash + n("paid") - n("cost")))
      : "Check quantities against available accounts and use nonnegative amounts.";
}
function returns() {
  const firms = new Map(),
    s = financialSummary();
  for (const x of [...db.money, ...db.payouts.filter(received)]) {
    const firm =
      x.firm?.trim() || db.accts.find((a) => same(a, x))?.firm || "Unassigned";
    const key = firm.toLowerCase().replace(/\s/g, "");
    if (!firms.has(key)) firms.set(key, { firm, p: [], c: [] });
    firms.get(key)[db.money.includes(x) ? "c" : "p"].push(x);
  }
  return (
    grid(
      card("Received", fmt(s.payouts)),
      card("All trading costs", fmt(s.costs)),
      card(
        "Break-even gap",
        fmt(Math.max(0, -s.propProfit)),
        meter(s.costs ? (s.payouts / s.costs) * 100 : 100) +
          fmt(s.propProfit) +
          " net",
      ),
    ) +
    "<h2>Profit by firm</h2><p>Received payouts less all recorded trading expenses. Withdrawals and options are separate.</p>" +
    grid(
      ...[...firms.values()]
        .map((x) => ({ ...x, net: total(x.p) - total(x.c) }))
        .sort((a, b) => b.net - a.net)
        .map(({ firm, p, c, net }) =>
          card(
            badge(firm) + e(firm),
            fmt(net),
            line("Received", fmt(total(p))) +
              line("Costs", fmt(total(c))) +
              line("To break even", fmt(Math.max(0, -net))),
          ),
        ),
    )
  );
}
function habits() {
  const days = daily(combined()),
    after = days.filter((x, i) => days[i - 1]?.amt < 0);
  const mean = (rows) => (rows.length ? fmt(total(rows) / rows.length) : "—");
  const buys = db.money.filter((x) => x.kind === "buy"),
    recent = buys.filter((x) => x.date > day(30) && x.date <= day()),
    prior = buys.filter((x) => x.date > day(120) && x.date <= day(30));
  const passed = db.accts.filter(
      (a) => a.passed || ["live", "funded"].includes(a.stage),
    ),
    paid = passed.filter((a) =>
      db.payouts.some((x) => received(x) && same(a, x)),
    );
  const rate = (a, b) =>
    b.length ? Math.round((a.length / b.length) * 100) + "%" : "—";
  const counts = new Map();
  for (const x of combined()) counts.set(x.date, (counts.get(x.date) || 0) + 1);
  const frequencies = days.map((x) => counts.get(x.date));
  const avg = frequencies.reduce((a, b) => a + b, 0) / (days.length || 1);
  const heavy = days.filter((x, i) => frequencies[i] >= 2 * avg);
  const weak =
    db.accts.length >= 5 &&
    (passed.length * 2 < db.accts.length || paid.length * 2 < passed.length);
  const watch =
    recent.length >= 3 &&
    recent.length > prior.length / 3 &&
    (weak ||
      total(recent) >
        total(
          db.payouts.filter(
            (x) => received(x) && x.date > day(30) && x.date <= day(),
          ),
        ));
  return (
    grid(
      card(
        "After a losing session",
        mean(after),
        line("Next sessions", after.length) +
          line("All-session average", mean(days)) +
          (after.length < 5
            ? "Too few follow-ups to draw a conclusion."
            : total(after) / after.length < total(days) / days.length
              ? "Performance dips after losses. Review your next-session risk."
              : "Follow-up sessions match or exceed your average."),
      ),
      card(
        "High activity",
        mean(heavy),
        line("Days at twice normal entries or more", heavy.length) +
          line("Usual entries per day", avg.toFixed(1)) +
          "Check whether extra entries improve results. Multiple accounts can increase this count.",
      ),
      card(
        "Evaluation purchase check",
        watch ? "Review spending" : "Purchase pace",
        line("Last 30 days", recent.length + " · " + fmt(total(recent))) +
          line("Prior 90 days per month", (prior.length / 3).toFixed(1)) +
          line("Accounts passed or advanced", rate(passed, db.accts)) +
          line("Advanced with linked payouts", rate(paid, passed)) +
          (watch
            ? "At least three purchases, above recent pace with low advancement, low payout conversion or costs above receipts. Review pass and payout rates before buying again."
            : "Compare new purchases with the outcomes of past accounts."),
      ),
    ) +
    "<p>Session patterns use funded, live and options results. Entries may be daily totals. These patterns cannot establish trading intent or diagnose compulsive behavior.</p>"
  );
}
function recap() {
  return (
    '<label>Statement month<input type="month" value="' +
    day().slice(0, 7) +
    '"></label><div id="ireel"></div>'
  );
}
function reel(root) {
  const month = root.querySelector("input").value;
  const within = (x) => month && x.date?.startsWith(month);
  const rows = daily(combined().filter(within)),
    sorted = [...rows].sort((a, b) => b.amt - a.amt),
    p = total(db.payouts.filter((x) => received(x) && within(x))),
    c = total(db.money.filter(within)),
    w = total(db.personal.filter(within));
  const peak = Math.max(1, ...rows.map((x) => Math.abs(x.amt)));
  root.querySelector("#ireel").innerHTML = [
    card(
      "01 / Trading · " + e(month),
      fmt(total(rows)),
      rows.length
        ? `<div class="ibars">${rows.map((x) => `<i title="${e(x.date)} · ${fmt(x.amt)}" style="height:${Math.max(1, (100 * Math.abs(x.amt)) / peak)}%;background:var(--${x.amt < 0 ? "red" : "green"})"></i>`).join("")}</div>` +
            line(
              "Positive sessions",
              rows.filter((x) => x.amt > 0).length + " of " + rows.length,
            )
        : "No funded, live or options sessions.",
    ),
    card(
      "02 / Cash retained",
      fmt(p - c - w),
      line("Received", fmt(p)) +
        line("Costs", fmt(c)) +
        line("Withdrawn", fmt(w)),
    ),
    card(
      "03 / Review",
      db.accts.filter((a) => within({ date: a.passedDate })).length + " passed",
      line(
        "Accounts closed",
        db.accts.filter((a) => within({ date: a.blownDate })).length,
      ) +
        [sorted[0], sorted.at(-1)]
          .map((x, i) =>
            x
              ? line((i ? "Lowest" : "Highest") + " · " + e(x.date), fmt(x.amt))
              : "",
          )
          .join("") +
        (c > p
          ? "Trading expenses exceeded payouts by " +
            fmt(c - p) +
            ". Review fees before renewing."
          : rows.length
            ? "Compare position size on your strongest and weakest days."
            : ""),
    ),
  ].join("");
}
export function intelligence() {
  const root = document.querySelector("#main");
  const accounts = db.accts.filter(active);
  root.innerHTML =
    '<div id="intel"><small>' +
    (demo ? "Demo · " : "") +
    "Desk Intelligence / " +
    day() +
    '</small><h1>Morning brief</h1><div id="itabs">' +
    tabs
      .map((t, i) => '<button data-tab="' + i + '">' + t + "</button>")
      .join("") +
    '</div><div id="ipanel"></div></div>';
  const panel = root.querySelector("#ipanel");
  function show(i) {
    root.querySelector("h1").textContent = tabs[i];
    root
      .querySelectorAll("[data-tab]")
      .forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    panel.innerHTML = [
      brief,
      accountsView,
      sims,
      returns,
      habits,
      recap,
      planning,
    ][i](accounts);
    if (i === 1)
      panel.querySelectorAll("[data-cycle]").forEach((el, j) => {
        const a = accounts.filter((a) => a.stage !== "eval")[j];
        const key = JSON.stringify([a.id, a.firm, a.name, a.stage]);
        const inputs = [...el.querySelectorAll("input")];
        const saved = thresholds.get(key);
        if (saved) inputs.forEach((input, k) => (input.value = saved[k]));
        el.oninput = () =>
          thresholds.set(
            key,
            inputs.map((input) => input.value),
          );
      });
    panel.oninput = () => {
      if (i === 1)
        panel
          .querySelectorAll("[data-cycle]")
          .forEach((el, j) =>
            readiness(el, accounts.filter((a) => a.stage !== "eval")[j]),
          );
      if (i === 2) simulate(panel, accounts);
      if (i === 5) reel(panel);
      if (i === 6) project(panel);
    };
    panel.oninput();
    if (i === 0)
      panel.querySelector("details").ontoggle = function () {
        const host = panel.querySelector("#ievents");
        if (!this.open || !host || host.childElementCount) return;
        const frame = document.createElement("iframe");
        frame.title = "US economic calendar";
        frame.setAttribute(
          "sandbox",
          "allow-scripts allow-popups allow-same-origin",
        );
        frame.src =
          "https://www.tradingview-widget.com/embed-widget/events/?locale=en#" +
          encodeURIComponent(
            JSON.stringify({
              colorTheme: "dark",
              countryFilter: "us",
              width: "100%",
              height: 420,
            }),
          );
        host.append(frame);
      };
  }
  root
    .querySelectorAll("[data-tab]")
    .forEach((b, j) => (b.onclick = () => show(j)));
  show(0);
}

function planning(accounts) {
  const heat = accounts
    .map((a) => {
      const buffer = risk(a).headroom;
      const ratio = a.dd ? (100 * buffer) / Math.abs(a.dd) : null;
      const tint =
        ratio === null
          ? "#878786"
          : ratio < 25
            ? "#d27479"
            : ratio < 60
              ? "#e2be7b"
              : "#7fc4ab";
      return {
        ratio,
        html: `<div style="background:${tint}21;border:1px solid ${tint}65">${name(a)}<b style="color:${tint}">${ratio === null ? "No limit" : Math.round(ratio) + "%"}</b>${e(stages[a.stage])} · ${ratio === null ? "Set drawdown" : fmt(buffer)}</div>`,
      };
    })
    .sort((a, b) => (a.ratio ?? Infinity) - (b.ratio ?? Infinity));
  const rows = combined().filter((x) => x.date && x.date <= day());
  const windows = [7, 14, 30, 90].map((n) => {
    const sum = (start, end) =>
      total(rows.filter((x) => x.date >= day(start) && x.date <= day(end)));
    return { n, now: sum(n - 1, 0), prior: sum(2 * n - 1, n) };
  });
  const max = Math.max(1, ...windows.map((x) => Math.abs(x.now)));
  const groups = new Map();
  for (const x of db.personal) {
    const key = x.cat || "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(x);
  }
  const all = total(db.personal);
  const withdrawal = [...groups]
    .map(([k, v]) => [Object.hasOwn(cats, k) ? cats[k] : k, total(v)])
    .sort((a, b) => b[1] - a[1]);
  const recent = (x) => x.date > day(90) && x.date <= day();
  const monthly = (items) =>
    Math.round((total(items.filter(recent)) / 3) * 100) / 100;
  const minimum = db.debts
    .filter((a) => a.cardBalance === true && a.total > paid(a))
    .reduce((s, a) => s + Number(a.minPay || 0), 0);
  return (
    card(
      "Active accounts",
      "Drawdown heatmap",
      "Remaining buffer relative to original drawdown. Red under 25%, amber under 60%, green from 60%." +
        (heat.length
          ? '<div class="heatmap">' +
            heat.map((x) => x.html).join("") +
            "</div>"
          : " Add an account to begin."),
    ) +
    grid(
      card(
        "Funded · Live · Options",
        "Rolling P&L",
        "Each window ends today. Change compares the preceding equal period." +
          '<div class="rollChart">' +
          windows
            .map(
              ({ n, now, prior }) =>
                line(n + " days", fmt(now)) +
                "Change " +
                fmt(now - prior) +
                meter((Math.abs(now) / max) * 100),
            )
            .join("") +
          "</div>",
      ),
      card(
        "All withdrawals",
        fmt(all),
        '<div class="allocChart">' +
          (withdrawal
            .map(
              ([k, v]) =>
                line(
                  e(k),
                  fmt(v) +
                    " · " +
                    (all ? Math.round((100 * v) / all) : 0) +
                    "%",
                ) + meter(all ? (100 * v) / all : 0),
            )
            .join("") || "No withdrawals yet.") +
          "</div>",
      ),
    ) +
    card(
      "Monthly planning",
      "Financial freedom simulator",
      "Starting estimates use the last 90 days divided by three. Adjust expenses to exclude anything counted separately, including debt payments. Amounts are before tax." +
        '<div class="ifields">' +
        field(
          "living",
          "Living expenses $",
          monthly(db.personal.filter((x) => !["cc", "loans"].includes(x.cat))),
        ) +
        field("debt", "Debt payments $", minimum) +
        field("savings", "Savings goal $", 0) +
        field("fees", "Trading costs $", monthly(db.money)) +
        field("income", "Other income $", 0) +
        '</div><output id="projection"></output>',
    ) +
    card(
      "Evaluation purchase reminder",
      "Cooldown",
      '<label><input style="display:inline;width:auto" type="checkbox" id="cooldown" ' +
        (localStorage.getItem("pd.cooldown") === "off" ? "" : "checked") +
        "> Remind me before logging a new evaluation or purchase after an account closed today or yesterday.</label>",
    )
  );
}
function project(panel) {
  const get = (k) => number(panel, k);
  const values = ["living", "debt", "savings", "fees", "income"].map(get);
  const goal = Math.max(
    0,
    values.slice(0, 4).reduce((s, v) => s + v, 0) - get("income"),
  );
  const pace =
    total(
      db.payouts.filter(
        (x) => received(x) && x.date > day(90) && x.date <= day(),
      ),
    ) / 3;
  panel.querySelector("#projection").innerHTML = values.every((x) => x >= 0)
    ? line("Monthly payouts needed", fmt(goal)) +
      line("Recent monthly payout pace", fmt(pace)) +
      line("Additional payouts needed", fmt(Math.max(0, goal - pace))) +
      meter(goal ? (100 * pace) / goal : 100)
    : "Enter nonnegative amounts.";
  panel.querySelector("#cooldown").onchange = (ev) =>
    localStorage.setItem("pd.cooldown", ev.target.checked ? "on" : "off");
}
