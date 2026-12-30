export const groups = [
  "Before trading",
  "During trading",
  "After specific events",
  "Pressure, recovery and reflection",
];
export const starts = [0, 6, 14, 23, 30];
export const topics =
  `Session Readiness|Emotional Check|Mental Clarity|Trading Intentions|Risk Readiness|Confidence Calibration|Before Entering a Trade|FOMO Check|Overtrading Detection|Patience Check|Position Size Check|Discipline Check|Mental Exhaustion|Should I Keep Trading?|After a Loss|After Consecutive Losses|After a Big Win|After a Winning Streak|Revenge Trading|After Missing a Trade|After Breaking a Rule|After Blowing an Account|After Passing an Evaluation|Near Drawdown Limit|Near Payout Eligibility|Financial Pressure|Take a Break?|Returning From a Break|End-of-Day Review|Weekly Psychology Review`.split(
    "|",
  );
// Each row contains ten concrete situations for one independent check-in.
const situations =
  `A late start|First chart of the day|A short night of sleep|A busy calendar|A changed trading plan|An overnight gap|An unfamiliar market|Opening volatility|A rushed morning|A quiet start
An argument at home|A stressful message|An exciting forecast|A disappointing result|An unexpected delay|A sudden mood shift|Anxiety about a trade|Frustration with a fill|A personal distraction|A burst of excitement
Conflicting signals|A crowded chart|An interrupted routine|A missed detail|A noisy room|Repeated order checks|A calculation error|Several open screens|A confusing price move|A lapse in attention
A daily money target|A friend’s winning trade|Boredom at the desk|A desire to prove yourself|A slow market|Pressure to stay busy|A chance to break even|A public prediction|A personal deadline|A tempting shortcut
A wider stop|A larger potential loss|An uncertain fill|A gap through a stop|Reduced buying power|A second open position|Unexpected slippage|A volatile release|A narrow risk cushion|A change in account size
A correct market call|A surprising mistake|A better trader’s opinion|A run of easy trades|A new strategy|A bold prediction|An unfamiliar setup|A lucky exit|Doubts about your edge|Praise for a trade
A signal before confirmation|An entry near resistance|A last-second order change|A moving entry price|An unclear exit|An upcoming news release|A second entry signal|A delayed fill|A limit order about to trigger|A setup outside your plan
A breakout without you|A fast rally|A sharp selloff|A move on social media|A missed pullback|A closing opportunity|A move during a break|An entry far from your level|A price alert too late|A sudden surge in volume
Another trade in a tight range|A rapid re-entry|A third attempt at one level|A busy order history|An idle hour|One more trade before closing|A series of small scratches|A rising commission total|A trade outside your window|Several signals in a minute
A long wait for confirmation|A delayed retest|A slow candle close|A flat opening range|A pending order|A pause before news|A price near your zone|A session without a setup|A slow developing trend|A setup forming early
A switch from micros to minis|A wider invalidation level|A smaller risk budget|An urge to double size|A partial fill|An extra contract|A correlated position|A size change after a win|A fast market|An order preset change
A tempting exception|A stop near price|An unplanned entry|A missed checklist step|A change of target|A trade outside your hours|A signal against your rules|A manual override|A disputed stop|A chance to move your limit
Heavy eyes|A long stretch without food|An unusually long session|A second reading of every signal|A missed alert|A restless night|A headache at the desk|A slow reaction|An accidental click|Fading concentration
A late setup|A day near breakeven|A shrinking time window|A change of market conditions|A long session|An unfinished target|A surprise loss|A profitable morning|An urge to stay longer|A planned stopping time
A planned stop-out|A loss from slippage|A loss on the first trade|An exit just before reversal|A loss after a rule violation|A larger loss than expected|A small avoidable loss|A loss after being in profit|A failed breakout|A losing trade near close
Two stops in a row|A third losing setup|Repeated losses at one level|A losing week|Several small losses|A streak across accounts|Another loss after reducing size|A failed attempt to recover|Repeated bad fills|A string of losing mornings
A record winning trade|A sudden windfall|A profit beyond target|A large gain on small size|A win after a losing week|An unusually easy trade|A lucky news spike|A big win close to payout|A win from a risky entry|A large unrealized gain
Three winning days|An unbeaten morning|A week above plan|A winning run with higher size|Several perfect exits|A new equity high|Repeated wins on one setup|A winning streak across accounts|A streak of lucky fills|Praise after consecutive wins
An urge to get even|A stopped trade reversing|A personal loss target|A frustrating platform issue|A loss to a sudden spike|An urge to trade bigger|A missed recovery trade|A red balance on screen|A loss after a confident call|A second attempt immediately after a stop
A missed entry by one tick|A missed alert|A trade missed during a break|An unfilled order|A setup missed through hesitation|A move after a cancelled order|A late chart review|A missed target-sized move|A missed signal during news|A move without a retest
A moved stop|An oversized order|A skipped confirmation|A late entry|A broken time rule|An unplanned add|A missing protective order|A trade during restricted news|A cancelled exit|An ignored break
An account closure notice|A failed evaluation|A lost funded account|A breached trailing limit|A reset offer|A remaining account on screen|A new fee after failure|A loss of progress|A repeat account failure|A difficult account review
A pass notification|A new funded agreement|A different drawdown rule|A first funded setup|A new contract limit|An activation fee|A first payout target|A change in permitted hours|An unfamiliar funded dashboard|A new consistency rule
A shrinking drawdown buffer|A trailing threshold update|A narrow gap to liquidation|A new equity peak|A near breach|A small remaining cushion|An uncertain trailing floor|A fee near the limit|An open loss near the floor|A drawdown warning
A final qualifying day|A small gap to payout|A pending payout request|A consistency threshold|A minimum balance requirement|A profitable day near eligibility|A payout deadline|A delayed approval|An expected withdrawal|A change to payout rules
An upcoming bill|An unexpected expense|A missed income goal|A rent deadline|A delayed payout|A debt payment|A low bank balance|A family obligation|A monthly shortfall|An expensive account fee
Restlessness at the desk|A second mistake|An urge to rush|A missed meal|A stressful price swing|A distracting notification|A long wait|A tense posture|A change in mood|A scheduled rest
A first look after a walk|A missed move during rest|A return after lunch|A lingering loss|An interrupted break|A calm return|An alert during a pause|A new setup after rest|A shorter break than planned|A changed market on return
Today’s opening routine|Today’s toughest decision|The final trade today|Today’s strongest emotion|Today’s risk management|The slowest part of today|Today’s biggest surprise|Today’s stopping point|Today’s most tempting setup|Today’s most difficult wait
This week’s first session|The hardest day this week|This week’s trading pace|The best decision this week|This week’s risk discipline|The last session this week|This week’s strongest emotion|This week’s biggest surprise|This week’s recurring challenge|This week’s recovery time`
    .split("\n")
    .map((s) => s.split("|"));
export const themes = [
  "Composure",
  "Focus",
  "Discipline",
  "Risk control",
  "Daily limit",
];
export const tips = [
  "Take ten minutes away from the screen. Check whether the urgency has passed.",
  "Silence distractions and restate the setup before making a decision.",
  "Write down your entry and exit conditions. Skip any trade that needs an exception.",
  "Check your remaining loss allowance and maximum size before placing an order.",
  "Check your loss limit against your account. If reached, stop for the trading day.",
];
const prompts =
  `How would your breathing change?|Stay steady|Get quicker|Feel out of control
How strong would the urge to act be?|Easy to resist|Noticeable|Hard to resist
How calmly could you step away?|Easily|With effort|I would feel stuck
Which feeling would take over?|Calm curiosity|Tension|Panic or anger
How much would this affect your confidence?|I’d stay realistic|I’d begin to doubt myself|I’d need to prove myself
How quickly could you regain your balance?|I’d stay composed|After a short break|I’d struggle for hours
How much pressure would you feel to make money?|None|Some pressure|It would feel urgent
How would you handle having to wait?|Comfortably|With frustration|I’d act just to end the wait
Could you describe your next step clearly?|In one sentence|Only vaguely|I’d have no plan
What would hold your attention?|My checklist|The price moves|The money at stake
Could you spot a reason to stay out?|Yes, I know what to check|I might overlook one|I’d only look for entries
How well could you check an order ticket?|I could verify every field|I might rush|I would skip the check
How many things would compete for your attention?|I could focus on one task|A few distractions|Too many to manage
Could you tell a signal from noise?|Yes, using written criteria|I would need time|I would be guessing
What would you check first?|My plan and constraints|The latest candle|Other traders’ reactions
How would you handle conflicting information?|Stop to verify|Feel unsure|Act on impulse
What would happen to your entry rules?|Keep them intact|Consider a shortcut|Ignore confirmation
How would you handle a missing setup?|Stay out|Keep looking for a substitute|Force a trade
What would determine when to stop?|My preset limits|How I feel|Whether I made enough
How would you react to a contrary signal?|Follow the plan|Hesitate|Ignore it to be right
What would guide your next decision?|Written rules|A mix of rules and instinct|An immediate emotional reaction
Could you accept ending without another order?|Yes|Reluctantly|No, I’d keep trading
Would you make an exception to your plan?|No|I’d be tempted|Yes, without reviewing it
How would you handle a missed entry?|Wait for a new setup|Consider chasing|Chase immediately
How would you choose size?|Use my risk cap or stay out|Estimate it|Increase size on impulse
What would happen to your protective stop?|Respect it or stay flat|Consider moving it|Remove it to avoid a loss
How would you handle uncertain downside?|Stay out until verified|Estimate the risk|Trade without a limit
What would you do with a small risk buffer?|Stop if the setup won’t fit|Try to squeeze it in|Exceed the buffer
How would you account for other positions?|Check combined exposure|Check only one account|Ignore open risk
How would you respond to a wider stop distance?|Recalculate size or pass|Keep size without checking|Add more contracts
Could you accept another planned loss?|Yes, within limits|I’m uncertain|I cannot afford it
How would you treat a risk alert?|Stop and verify|Delay checking|Dismiss it`.split(
    "\n",
  );
const review =
  `How did you handle pressure?|Stayed composed|Needed time to reset|Acted out of frustration
How did you respond to uncertainty?|Waited calmly|Felt tense|Rushed a decision
How much did money influence your mood?|Very little|Somewhat|It dominated my mood
How clear was your thinking?|Clear|Occasionally distracted|Too scattered to decide
What received most of your attention?|My process|Price changes|My balance
How well did you notice distractions?|I managed them|I noticed them late|They disrupted my decisions
How closely did you follow your plan?|Consistently|With some lapses|I abandoned it
How did you handle temptation?|Kept my boundaries|Bent a rule|Ignored my rules
What guided your decisions?|My checklist|Mixed signals|Impulse
How well did you control exposure?|Within my limits|I was unsure|Exceeded my limits
How did you check risk?|Verified before acting|Estimated|Skipped the check
How did you handle size?|Stayed within plan|Unsure of total risk|Took excessive size`.split(
    "\n",
  );
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function draw(cat, history) {
  const past = history.filter((h) => h.cat === cat),
    scenarios = new Set();
  const list = [0, 1, 2, 3];
  for (let i = 3; i; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return [...list, 4].map((dim) => {
    if (dim === 0 && cat < 28 && past.length % 4 !== 3) {
      const recent = past.slice(0, 6).flatMap((h) => h.answers.map((a) => a.q));
      const [q, ...choices] = pick(
        current.filter((p) => !recent.includes(p.split("|")[0])),
      ).split("|");
      return { dim, q, choices, context: "Right now · " + pressures[cat] };
    }
    if (dim === 4)
      return cat >= 28
        ? {
            dim,
            q:
              cat === 28
                ? "How did you finish today?"
                : "How did you finish the week?",
            choices: [
              "Stopped as planned",
              "Stayed longer than planned",
              "Ignored my stopping rules",
            ],
          }
        : {
            dim,
            q: "Where are you relative to your daily loss limit?",
            choices: [
              "Below a verified limit",
              "Uncertain or no limit set",
              "Reached or exceeded it",
            ],
          };
    const bank = [];
    situations[cat].forEach((s, i) => {
      if (scenarios.has(i)) return;
      const questions =
        cat >= 28
          ? review.slice(dim * 3, dim * 3 + 3)
          : prompts.slice(dim * 8, dim * 8 + 8);
      // Reviews vary the point in the decision being recalled.
      for (const phase of cat >= 28
        ? ["First reaction", "Decision point", "Looking back"]
        : ["Imagine this"]) {
        for (const p of questions) {
          const [q, ...choices] = p.split("|");
          bank.push({
            dim,
            i,
            context: phase + " · " + s,
            q,
            choices: cat >= 28 ? [...choices, "Did not come up"] : choices,
          });
        }
      }
    });
    let pool = bank;
    for (const row of past.slice(0, 90)) {
      const prev = row.answers.find((a) => a.dim === dim);
      if (!prev) continue;
      const next = pool.filter(
        (a) => a.q !== prev.q || a.context !== prev.context,
      );
      if (!next.length) break;
      pool = next;
    }
    const recent = past.slice(0, 3).flatMap((h) => h.answers.map((a) => a.q));
    const fresh = pool.filter((a) => !recent.includes(a.q));
    const selected = pick(fresh.length ? fresh : pool);
    scenarios.add(selected.i);
    return selected;
  });
}
export function outcome(cat, answers, blocked) {
  const review = cat >= 28,
    scored = answers.filter((a) => a.value < 3);
  const total = scored.reduce((v, a) => v + a.value, 0);
  const worst = scored.sort((a, b) => b.value - a.value)[0];
  const limit = answers.find((a) => a.dim === 4).value;
  if (review && scored.length < 3)
    return [
      "Limited observations",
      "Too few situations applied to draw a conclusion. Review one actual decision next time.",
    ];
  const note = worst.value
    ? tips[worst.dim]
    : "Keep the boundaries you set before the session.";
  if (review)
    return [
      worst.value === 2 || total >= 4
        ? "Review your boundaries"
        : total
          ? "Mixed discipline"
          : "Steady discipline",
      note,
    ];
  if (blocked || limit === 2)
    return [
      "Stop for today",
      "You reported hitting your daily loss limit. Another check-in cannot reset it.",
    ];
  if (limit === 1)
    return [
      "Pause and verify",
      "Do not trade until you have set and verified a daily loss limit.",
    ];
  if (
    total >= 6 ||
    answers.some((a) => a.q.includes("accept another") && a.value === 2)
  )
    return ["Skip this session", note];
  if (worst.value === 2 || total >= 2)
    return [
      cat === 27 ? "Extend your break" : "Take a break",
      note + " Reassess in 10 minutes.",
    ];
  return [
    cat === 26
      ? "Break optional"
      : cat === 6
        ? "Check your entry rules"
        : cat === 21
          ? "Review before returning"
          : cat === 22
            ? "Verify funded rules"
            : "Stay within your plan",
    cat === 22
      ? "Verify the new limits before placing any order."
      : cat === 21
        ? "Review the cause of the closure before risking another account."
        : note,
  ];
}

// Current feelings anchor the other scenario-based answers in this check-in.
const pressures =
  `starting before you feel ready|letting your mood drive decisions|losing focus|trading just to feel productive|taking more risk than you can accept|needing to prove your prediction|entering before confirmation|chasing the move|placing unnecessary orders|rushing the setup|increasing size impulsively|making an exception|pushing through fatigue|continuing past your cutoff|winning the loss back immediately|recovering the whole losing streak|pressing your luck after the win|feeling invincible|getting even with the market|making up for the missed entry|excusing the broken rule|recovering the account fee immediately|rushing into funded trading|saving the account at any cost|forcing a payout|trading to cover bills|skipping a needed break|returning too soon`.split(
    "|",
  );
const current =
  `How strong is this urge right now?|Absent|Noticeable|Overwhelming
Could you walk away instead?|Easily|With effort|I feel unable to stop
Has this pressure changed your plan?|No|I’m considering a change|I’ve already abandoned my rules
How much of your attention is this taking?|Very little|Some|Almost all
How would ten minutes away feel right now?|Comfortable|Uncomfortable|Unbearable
Is this affecting your willingness to wait?|No|I’m getting restless|I need to act immediately
How much control do you feel over this impulse?|Full control|I’m unsure|It’s driving my decisions
How tense do you feel about this?|Relaxed|Uneasy|Extremely tense`.split("\n");
