import { db, save } from "./model.js?v=prop2";
import { changed } from "./data.js?v=lab1";
import { e } from "./ui.js";
import {
  topics,
  groups,
  starts,
  draw,
  outcome,
  themes,
  tips,
} from "./lab-bank.js";
const rows = () => db.settings.mindset ?? [];
const stamp = (date, zone = "New_York") =>
  date.toLocaleTimeString("en-US", {
    timeZone: "America/" + zone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  });
function clock(date = new Date()) {
  const et = stamp(date),
    ct = stamp(date, "Chicago"),
    h = Number(et.slice(0, 2));
  const dow = date.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
  });
  const session =
    dow === "Sat" ||
    (dow === "Sun" && h < 18) ||
    (dow === "Fri" && h >= 17) ||
    h === 17
      ? "Closed"
      : h >= 18 || h < 3
        ? "Asia"
        : h < 8
          ? "London"
          : h < 12
            ? "London / NY"
            : "New York";
  return {
    session,
    et,
    ct,
    day: date.toLocaleDateString("en-CA", { timeZone: "America/New_York" }),
  };
}
function orb() {
  let paths = "";
  for (let i = 0; i < 84; i++)
    paths +=
      '<ellipse cx="200" cy="200" rx="178" ry="' +
      (90 + 38 * Math.sin(i * 0.115)) +
      '" transform="rotate(' +
      (i * 180) / 84 +
      ' 200 200)" stroke="' +
      (i < 42 ? "#83ccb8" : "#d7b075") +
      '"/>';
  return (
    '<svg aria-hidden="true" viewBox="0 0 400 400" fill="none" stroke-opacity=".69"><circle cx="200" cy="200" r="193" stroke="#494d48"/>' +
    paths +
    "</svg>"
  );
}
const button = (action, title, on = false) =>
  '<button data-act="' +
  action +
  '" class="' +
  (on ? "on" : "") +
  '">' +
  title +
  "</button>";
const dateLabel = (h) =>
  new Date(h.at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }) +
  " · " +
  stamp(new Date(h.at)) +
  " ET";
function patterns(history) {
  if (!history.length)
    return "<p>Finish one check-in to see your first observations here.</p>";
  const all = history
    .flatMap((h) => h.answers)
    .filter((a) => a.value < 3 && a.dim < 4);
  const scores = themes
    .slice(0, 4)
    .map((name, i) => {
      const set = all.filter((a) => a.dim === i),
        flags = set.filter((a) => a.value > 0).length;
      return {
        name,
        i,
        n: set.length,
        flags,
        ratio: flags / (set.length || 1),
        set,
      };
    })
    .filter((s) => s.n)
    .sort((a, b) => b.ratio - a.ratio);
  if (!scores.length) return "<p>No applicable answers yet.</p>";
  const first = scores[0],
    best = scores.at(-1);
  const count = (a) => a.filter((x) => x.value > 0).length;
  const trend =
    first.n >= 10
      ? "Last five checks flagged " +
        count(first.set.slice(0, 5)) +
        " times versus " +
        count(first.set.slice(5, 10)) +
        " in the previous five."
      : "Keep checking in to compare two sets of five.";
  const stops = history.filter((h) => h.result[0] === "Stop for today").length;
  return (
    '<div class="split"><article><small>Answers showing concern</small>' +
    scores
      .map(
        (s) =>
          "<p>" +
          s.name +
          " · " +
          s.flags +
          " of " +
          s.n +
          '</p><meter min="0" max="1" value="' +
          s.ratio +
          '"></meter>',
      )
      .join("") +
    "<p>" +
    stops +
    " daily stop results</p></article><div><small>Watch · " +
    first.name +
    "</small><p>" +
    first.flags +
    " of " +
    first.n +
    " responses showed concern. " +
    trend +
    "</p><small>Strength check · " +
    best.name +
    "</small><p>" +
    (best.n - best.flags) +
    " responses out of " +
    best.n +
    " matched your boundaries. " +
    (best.ratio < 0.5
      ? "Keep that routine consistent under pressure."
      : "Practise this before resuming.") +
    "</p><small>Next step</small><p>" +
    (first.flags
      ? tips[first.i]
      : "Keep checking your risk limits before starting.") +
    "</p></div></div>"
  );
}
export function openLab() {
  if (document.querySelector("#mindLab")) return;
  const host = document.createElement("dialog");
  host.id = "mindLab";
  host.setAttribute("aria-label", "Mindset Lab");
  host.style.cssText =
    "width:100vw;height:100dvh;max-height:none;max-width:none;padding:0;margin:0;inset:0;border:0;border-radius:0;background:#101113;display:block;transform:none;overflow:auto;color:#f7eddb";
  document.body.append(host);
  const root = host
    .appendChild(document.createElement("div"))
    .attachShadow({ mode: "open" });
  root.innerHTML = '<link rel="stylesheet" href="./mindset.css"><main></main>';
  const main = root.querySelector("main");
  let group = 0,
    cat,
    qs = [],
    answers = [],
    view = "home",
    entry;
  function tick() {
    const c = clock();
    main.querySelector("time").innerHTML =
      "<small>" +
      c.session +
      "</small><br>" +
      c.et +
      " ET &nbsp; " +
      c.ct +
      " CT";
  }
  let days = 0;
  function render() {
    const history = rows().filter(
      (h) => !days || h.at >= Date.now() - days * 86400000,
    );
    const ranges =
      "<nav>" +
      [0, 7, 30, 90]
        .map((d) =>
          button("days" + d, d ? d + " days" : "All time", d === days),
        )
        .join("") +
      "</nav><br>";
    const period = days ? "Past " + days + " days" : "All time";
    let html = "";
    if (view === "home") {
      html =
        '<div class="top"><div><small>30 independent check-ins &nbsp; / &nbsp; 5 questions each</small><h1>' +
        groups[group] +
        "</h1></div>" +
        orb() +
        "</div><section><aside>" +
        groups
          .map((name, i) =>
            button(
              "group" + i,
              name +
                "<small>" +
                (starts[i + 1] - starts[i]) +
                " categories</small>",
              i === group,
            ),
          )
          .join("") +
        '</aside><div class="tiles">' +
        topics
          .map((name, i) =>
            i >= starts[group] && i < starts[group + 1]
              ? button(
                  "cat" + i,
                  "<small>" +
                    String(i + 1).padStart(2, "0") +
                    "</small>" +
                    name,
                )
              : "",
          )
          .join("") +
        "</div></section><footer>Choose one check-in. Results are included in desk backups and sync when connected. Session times are approximate, excluding holiday adjustments.</footer>";
    } else if (view === "quiz") {
      const a = qs[answers.length];
      html =
        "<small>" +
        topics[cat] +
        " &nbsp; / &nbsp; " +
        (answers.length + 1) +
        ' of 5</small><progress max="5" value="' +
        (answers.length + 1) +
        '"></progress><div class="split"><div><small>' +
        e(a.context || "Your limits") +
        "</small><h2>" +
        a.q +
        "</h2>" +
        a.choices
          .map((s, i) => button("answer" + i, "○ &nbsp; " + s))
          .join("") +
        '</div><div class="art">' +
        orb() +
        "<strong>" +
        themes[a.dim] +
        "</strong></div></div>";
    } else if (view === "history") {
      html =
        "<small>" +
        period +
        " · " +
        history.length +
        " check-ins</small><h1>History</h1>" +
        ranges +
        (history
          .map((h, i) =>
            button(
              "row" + i,
              "<small>" +
                dateLabel(h) +
                " · " +
                e(h.session) +
                "</small>" +
                topics[h.cat] +
                " &nbsp; / &nbsp; " +
                e(h.result[0]),
            ),
          )
          .join("") || "<p>Your completed check-ins will appear here.</p>");
    } else if (view === "patterns") {
      html =
        "<small>" +
        period +
        " · " +
        history.length +
        " check-ins · 30 categories</small><h1>Your patterns</h1>" +
        ranges +
        patterns(history) +
        breakdown(history) +
        "<footer>Based on self-reported answers, including hypothetical situations. These counts cannot establish what happened in a trade.</footer>";
    } else {
      html =
        "<small>" +
        topics[entry.cat] +
        " · " +
        dateLabel(entry) +
        " · " +
        e(entry.session) +
        "</small><h1>" +
        e(entry.result[0]) +
        "</h1><p>" +
        e(entry.result[1]) +
        (entry.cat < 28 && entry.answers.some((a) => a.dim < 4 && a.value > 0)
          ? "<br><br>Key response · " +
            e(
              [...entry.answers]
                .filter((a) => a.dim < 4)
                .sort((a, b) => b.value - a.value)[0].text,
            )
          : "") +
        "</p><p>Readiness check only. Always follow your account limits.</p><nav>" +
        button("patterns", "View patterns", true) +
        button("home", "New check-in") +
        button("exit", "Done") +
        "</nav><details " +
        (view === "detail" ? "open" : "") +
        "><summary>Review five answers</summary>" +
        entry.answers
          .map(
            (a) =>
              "<article><small>" +
              e(a.context || themes[a.dim]) +
              "</small><p>" +
              e(a.q) +
              "</p>" +
              e(a.text) +
              "</article>",
          )
          .join("") +
        "</details>";
    }
    main.innerHTML =
      "<header><b>Prop Desk &nbsp; <small>/ Mindset Lab</small></b><nav>" +
      button("home", "Check-in", ["home", "quiz", "result"].includes(view)) +
      button("patterns", "Patterns", view === "patterns") +
      button("history", "History", ["detail", "history"].includes(view)) +
      '</nav><time title="Approximate market window"></time>' +
      button("exit", "Back to desk") +
      '</header><div class="body">' +
      html +
      "</div>";
    tick();
    host.scrollTop = 0;
  }
  let busy = false;
  main.onclick = (event) => {
    const b = event.target.closest("button");
    if (!b || busy) return;
    const act = b.dataset.act,
      n = Number(act.match(/\d+$/)?.[0]);
    if (act === "exit") return host.close();
    if (act.startsWith("days")) days = n;
    else if (act.startsWith("group")) group = n;
    else if (act.startsWith("cat")) {
      cat = n;
      answers = [];
      qs = draw(cat, rows());
      view = "quiz";
    } else if (act.startsWith("answer")) {
      const a = qs[answers.length];
      busy = true;
      b.classList.add("on");
      setTimeout(() => {
        busy = false;
        if (!host.open) return;
        answers.push({
          dim: a.dim,
          context: a.context,
          q: a.q,
          text: a.choices[n],
          value: n,
        });
        if (answers.length === 5) {
          const { day, session } = clock();
          entry = {
            id: crypto.randomUUID(),
            at: Date.now(),
            day,
            session,
            cat,
            answers,
            result: outcome(
              cat,
              answers,
              rows().some(
                (h) => h.day === day && h.result[0] === "Stop for today",
              ),
            ),
          };
          try {
            save({
              ...db,
              settings: { ...db.settings, mindset: [entry, ...rows()] },
            });
            changed();
            view = "result";
          } catch (err) {
            answers.pop();
            alert("Check-in not saved. " + err.message);
          }
        }
        render();
      }, 260);
      return;
    } else if (act.startsWith("row")) {
      entry = rows().filter(
        (h) => !days || h.at >= Date.now() - days * 86400000,
      )[n];
      view = "detail";
    } else view = act;
    render();
  };
  render();
  host.showModal();
  const timer = setInterval(tick, 1000);
  host.onclose = () => {
    clearInterval(timer);
    host.remove();
  };
  host.onkeydown = (ev) => ev.stopPropagation();
}
function breakdown(history) {
  if (!history.length) return "";
  return ["Category", "Session"]
    .map((label) => {
      const data = new Map();
      for (const h of history) {
        const key = label === "Category" ? topics[h.cat] : h.session;
        if (!data.has(key)) data.set(key, []);
        data.get(key).push(h);
      }
      return (
        "<details><summary>" +
        label +
        " breakdown</summary>" +
        Array.from(data, ([key, list]) => {
          const issues = list.filter((h) =>
            h.answers.some((a) => a.value === 2),
          );
          return (
            "<article>" +
            e(key) +
            " · " +
            list.length +
            " checks<p>" +
            issues.length +
            " with a high-concern answer. Latest result · " +
            e(list[0].result[0]) +
            "</p></article>"
          );
        }).join("") +
        "</details>"
      );
    })
    .join("");
}
