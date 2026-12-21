import refs from "./history.json" with { type: "json" };
import { sources } from "./notes.js";
import {
  preferenceWeights as weights,
  hindcast,
  audit,
  measures,
  rank,
} from "./research.mjs";
import { spatial, agents, priority } from "./spatial.mjs";
import { run, policies, cells, edges, clamp } from "./engine.mjs";
const tabs = [
  "Validation",
  "Uncertainty",
  "Cascades",
  "Policy planner",
  "City systems",
  "Access & equity",
];
const goals = [
  "Balanced",
  "Cooler city",
  "Water security",
  "Care access",
  "Lower cost",
];
const fmt = (n, d = 1) =>
  n.toLocaleString("en-IN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const num = (n) => fmt(n, 0),
  pct = (n) => fmt(100 * n) + "%",
  signed = (n, d = 1) => (n > 0 ? "+" : "") + fmt(n, d);
const button = (k, t, cl = "outline") =>
  `<button type="button" class="${cl}" data-l="${k}">${t}</button>`;
const items = (rows) =>
  rows
    .map(
      ([k, v]) =>
        `<div class="labrow"><span>${k}</span><strong>${v}</strong></div>`,
    )
    .join("");
const box = (t, c) => `<article><h3>${t}</h3>${c}</article>`;
const table = (names, rows) =>
  `<div class="rtable"><table><thead><tr>${names.map((n) => "<th>" + n + "</th>").join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
const kpis = (rows) =>
  `<div class="labkpi">${rows.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join("")}</div>`;
const select = (key, label, choices, active) =>
  `<label>${label}<select id="${key}">${choices.map((v, i) => `<option value="${i}" ${i === active ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
function plot(h) {
  const max = Math.max(
      ...h.prior.concat(h.fit).flatMap((r) => [r.pop, r.pred]),
    ),
    min = Math.min(...h.prior.concat(h.fit).flatMap((r) => [r.pop, r.pred]));
  const x = (i) => 60 + i * 87,
    y = (v) => 143 - ((v - min) * 121) / (max - min);
  const line = (a, key, c, d = "") =>
    `<polyline points="${a.map((v, i) => x(i) + "," + y(v[key])).join(" ")}" fill="none" stroke="${c}" stroke-width="2.3" stroke-dasharray="${d}"/>`;
  return `<div class="plotkey"><span>● WorldPop</span><span style="color:#ffbb70">┄ Default</span><span class="accent">━ Fitted</span></div>
 <svg viewBox="0 0 522 177" aria-label="Population estimates in millions, default and fitted trajectories">
 <rect x="277" y="4" width="232" height="150" rx="5" fill="#59B9FF12"/><text x="285" y="19">HOLDOUT</text>
 ${[min, (max + min) / 2, max].map((v) => `<text x="4" y="${y(v) + 4}">${(v / 1e6).toFixed(2)}M</text><path d="M55 ${y(v)}H508" stroke="#25354B"/>`).join("")}
 ${line(h.prior, "pred", "#ffbb70", "5 5") + line(h.fit, "pred", "#59B9FF") + line(h.fit, "pop", "#EDF4FF", "2 3")}
 ${h.fit.map((v, i) => `<circle cx="${x(i)}" cy="${y(v.pop)}" r="4" fill="#EDF4FF"/><text x="${x(i)}" y="171" text-anchor="middle">${v.year}</text>`).join("")}</svg>`;
}
function scatter(result, chosen) {
  const { all, budget } = result,
    lo = Math.floor(Math.min(...all.map((a) => a.score))),
    hi = Math.ceil(Math.max(...all.map((a) => a.score))) + 0.1;
  const x = (a) => 40 + (440 * a.cost) / Math.max(1, budget),
    y = (a) => 149 - (128 * (a.score - lo)) / (hi - lo);
  return `<svg viewBox="0 0 505 190" aria-label="Cost against resilience">
 ${[lo, (hi + lo) / 2, hi].map((v) => `<path d="M40 ${y({ score: v })}H480" stroke="#25354B"/><text x="4" y="${y({ score: v }) + 4}">${fmt(v)}</text>`).join("")}
 ${[all, result.front].map((arr, i) => `<g fill="${i ? "#59B9FF" : "#9cacc7"}" opacity="${i ? 0.8 : 0.26}">${arr.map((a) => `<circle cx="${x(a).toFixed(1)}" cy="${y(a).toFixed(1)}" r="${i ? 2.5 : 1.8}"/>`).join("")}</g>`).join("")}
 ${chosen ? `<circle cx="${x(chosen)}" cy="${y(chosen)}" r="6" fill="#ffbd70" stroke="#090F1D" stroke-width="2"/>` : ""}
 <text x="40" y="169">0</text><text x="258" y="171" text-anchor="middle">Investment credits</text><text x="480" y="169" text-anchor="end">${budget}</text></svg>
 <div class="plotkey"><span>● All plans</span><span class="accent">● Pareto set</span><span style="color:#ffbb70">● Selected</span></div>`;
}
export function createLab({ get, update, locate, exportFile }) {
  let tab = 0,
    signature = "",
    budget = 100,
    seed = 205026,
    goal = 0,
    protect = false,
    selected = 0,
    mc,
    plans,
    job,
    error = "",
    choice,
    trial = false;
  const el = document.getElementById("lab");
  function checks() {
    let { o, s } = get();
    const rows = audit(o, s);
    rows.push(["Plume mass", Math.abs(spatial(s).massError), 1e-6, "kg"]);
    return rows;
  }
  const fit = () => hindcast(refs, get().o.sc === 2 ? 0.022 : 0.018);
  function validate() {
    const { o, s } = get(),
      custom = !!o.params?.rate,
      h = fit(),
      rows = checks();
    return `<div class="labgrid">${box(
      "Population backtest · 400 km²",
      plot(h) +
        table(
          ["Holdout errors", "Default", "Fitted"],
          [
            [
              "Growth / year",
              pct(o.sc === 2 ? 0.022 : 0.018),
              fmt(h.fitted * 100, 3) + "%",
            ],
            ["MAE · people", num(h.before.mae), num(h.after.mae)],
            ["RMSE · people", num(h.before.rmse), num(h.after.rmse)],
            [
              "Mean bias · people",
              signed(h.before.bias, 0),
              signed(h.after.bias, 0),
            ],
          ],
        ) +
        `<p>Fit uses 2015, 2017 and 2019. Errors use 2021, 2023 and 2025 only. WorldPop grids are related estimates. This checks the population equation only.</p>` +
        button(
          "fit",
          custom ? "Restore scenario growth" : "Use fitted growth in this plan",
          "primary",
        ),
    )}
  ${box(
    "Numerical checks · " + s.year,
    items(
      rows.map(([name, r, t, u]) => [
        name,
        `<span class="${r <= t ? "accent" : "danger"}">${r <= t ? "Pass" : "Review"}</span>`,
      ]),
    ) +
      `<p>Checks replay the current scenario and inspect balance residuals. Passing does not establish local accuracy.</p>
  <details><summary>Residuals and tolerances</summary>${rows.map(([name, r, t, u]) => `<p>${name} · ${r.toExponential(2)} / ${t} ${u}</p>`).join("")}</details>
  <details><summary>Source history</summary>${table(
    ["Year", "WorldPop", "Fit"],
    h.fit.map((a) => [a.year, num(a.pop), num(a.pred)]),
  )}<p>R2025A v1 · India · constrained UN-adjusted grid, about 1 km. Fractional overlap within the study square.</p></details>
  <details><summary>Other datasets and limits</summary>${sources.map(([n, v]) => "<p><b>" + n + "</b> " + v + "</p>").join("")}</details>
  <p class="labnote">Heat, flood depth, emissions and service failures remain uncalibrated. No sensor validation is claimed.</p>`,
  )}
  </div>`;
  }
  function progress() {
    return job
      ? `<div class="runbar"><strong>${job.task === "front" ? "Testing schedules" : "Sampling paired futures"}</strong><progress max="100" value="0"></progress><span id="done">0%</span>${button("stop", "Cancel")}</div>`
      : "";
  }
  function uncertainty() {
    const { o } = get();
    return `<div class="labcontrols sampleBar"><label>Run seed<input id="runseed" type="number" min="0" max="4294967295" step="1" value="${seed}"></label>${button("sample", "Run 200 paired futures", "primary")}<span>${
      trial
        ? "Trial " +
          (Object.keys(trial)
            .map((i) => policies[i][0])
            .join(", ") || "No investments") +
          " vs current plan"
        : "Current plan vs no investments"
    } · 2050</span>${trial ? button("resetTrial", "Use current plan") : ""}</div>
 ${
   mc
     ? `<div class="labgrid">${box(
         "Outcome ranges · 5th to 95th percentile",
         table(
           ["Measure", "P05", "Median", "P95", "Δ median*"],
           measures.map(([k, title, unit], i) => {
             let b = mc.bands[i];
             return [
               title + " · " + unit,
               ...b.range.map((v) => fmt(v, i === 6 ? 0 : 1)),
               signed(b.delta[1], i === 6 ? 0 : 2),
             ];
           }),
         ) +
           `<p>* Median of paired differences, selected minus reference. Differences in percentages are percentage points. Lower heat, emissions and closures are preferable.</p>
 <details><summary>Reference and paired intervals</summary>${table(
   ["Measure", "Reference P05–95", "Δ P05–95"],
   mc.bands.map((a, i) => [
     measures[i][1],
     fmt(a.reference[0]) + " to " + fmt(a.reference[2]),
     signed(a.delta[0]) + " to " + signed(a.delta[2]),
   ]),
 )}</details>`,
       )}
 ${box(
   "Resilience sensitivity",
   mc.effects
     .map(
       ({ name, r }) =>
         `<div class="sens"><span>${name}</span><div><i style="width:${50 * Math.abs(r)}%;left:${50 + 50 * Math.min(0, r)}%;background:${r >= 0 ? "#59B9FF" : "#ffbd77"}"></i></div><b>${r === null ? "—" : signed(r, 2)}</b></div>`,
     )
     .join("") +
     `<p>Pearson correlation with the selected resilience score. These associations depend on the chosen input ranges.</p>
 <p class="labnote">Seed ${mc.seed} · 200 matched pairs. These are scenario intervals. They do not give the probability of a real event.</p>`,
 )}</div>`
     : box(
         "A matched experiment",
         "<p>Each pair uses the same growth, warming, inflow, solar and rainfall assumptions. Only investments differ. The model recomputes annual resource balances and evaluates network disruption in 2050. The seed lets you repeat the draws.</p>",
       )
 }
 ${box("Independent uniform ranges", `<p>Annual growth ±0.4 percentage points around ${fmt((o.params?.rate ?? (o.sc === 2 ? 0.022 : 0.018)) * 100, 3)}% with a zero floor. Annual warming ±0.03 °C. Reserve inflow ±18%, solar yield ±15%, storm intensity ±25%. These widths are assumptions.</p>`)}`;
  }
  function failures() {
    const { s, o } = get(),
      other = run({ ...o, cascade: o.cascade === false }, s.year, true);
    const off = o.cascade === false ? s : other,
      on = off === s ? other : s;
    return `<div class="labcontrols"><label>Base storm · mm/h<input type="number" id="labrain" min="0" max="200" step="5" value="${o.rain}"></label>${button("rain", "Update storm")}${button("cascade", o.cascade === false ? "Enable cascade" : "Disable cascade", "primary")}${button("map:2", "Show flooding ↗")}</div>
 <div class="labgrid">${box(
   "Service disruption · " + s.year,
   [
     ["Two-hour storm", fmt(s.intensity) + " mm/h"],
     ["Road network", num(s.closed) + " links closed"],
     ["Grid interruption", pct(on.gridLoss) + " loss"],
     ["Transit interruption", pct(on.transitLoss) + " loss"],
     ["Pump interruption", pct(on.pumpLoss) + " loss"],
   ]
     .map(
       ([a, b], i) =>
         `<div class="flowstep"><i>${i + 1}</i><span>${a}</span><b>${b}</b></div>`,
     )
     .join("") +
     "<p>Flood exposure and road closures disrupt power. Road and power losses slow transit. Both reduce pumped delivery. Power and pump losses also reduce care availability.</p>",
 )}
 ${box(
   "Same storm, different dependencies",
   table(
     ["Service", "Direct only", "Cascade"],
     [
       ["Electricity", pct(off.supply), pct(on.supply)],
       ["Water service", pct(off.delivered), pct(on.delivered)],
       ["Health access", pct(off.care), pct(on.care)],
       ["Overall access", pct(off.access), pct(on.access)],
       ["Resilience", fmt(off.score), fmt(on.score)],
     ],
   ) +
     `<p>Direct effects include blocked routes and congestion. The cascade adds service losses using illustrative dependency weights. The reserve stock stays unchanged.</p><p class="labnote">${o.cascade === false ? "Direct only" : "Cascade enabled"} in the active plan. The controls also update the main city and its analytics.</p>`,
 )}</div>`;
  }

  function planner() {
    const { projection } = get();
    let controls = `<div class="labcontrols"><label>Budget · 0–100<input id="labBudget" type="number" min="0" max="100" value="${budget}"></label>${select("plangoal", "Preference", goals, goal)}
 <label class="keep"><input id="keepcare" type="checkbox" ${protect ? "checked" : ""}> Maintain care access</label>${button("search", "Search plans", "primary")}</div>`;
    let method = `<p>Maximise resilience, water service and care access. Minimise heat, annual CO₂e and upfront cost. A plan stays in the Pareto set if no alternative improves one of these measures without worsening another.</p><p>Rank by the weighted sum after scaling each measure over the affordable set. Weights for resilience, heat, water, care, CO₂e and cost are ${weights[goal].join(" / ")}. Requiring care preserves the current plan’s 2050 score of ${pct(projection.care)} or better.</p>`;
    if (!plans)
      return (
        controls +
        box(
          "Find a 2050 investment schedule",
          `<p>Try all affordable policy combinations with common start years of 2027, 2031, 2037, 2043 or 2049. Each investment takes four years to take full effect. This local search can compare up to 2,286 schedules.</p>${method}`,
        )
      );
    const list = rank(plans, goal, protect ? plans.current.care : 0);
    choice = list[selected];
    let a = choice,
      b = plans.current;
    let reason = "";
    if (a && list.length > 1) {
      const alt = list[selected === 0 ? 1 : 0];
      const diffs = [
        "resilience",
        "heat reduction",
        "water service",
        "care access",
        "lower emissions",
        "lower cost",
      ]
        .map((name, i) => ({
          name,
          points: (a.parts[i] || 0) - (alt.parts[i] || 0),
        }))
        .sort((x, y) => y.points - x.points);
      const top = diffs[0],
        last = diffs.at(-1);
      reason =
        '<p class="labnote">' +
        (selected === 0 ? "Against rank 2" : "Against rank 1") +
        " · " +
        signed(a.value - alt.value, 2) +
        " weighted points. " +
        (top.points > 0.005
          ? "Strongest gain in " +
            top.name +
            " (" +
            signed(top.points, 2) +
            "). "
          : "") +
        (last.points < -0.005
          ? "Largest trade-off in " +
            last.name +
            " (" +
            signed(last.points, 2) +
            ")."
          : "") +
        (Math.abs(a.value - alt.value) < 1e-8
          ? " Equal scores favour lower cost, then earlier rollout."
          : "") +
        "</p>";
    }
    let details = a
      ? `<div class="labcontrols">${button("prev", "←")}<strong>Rank ${selected + 1} / ${list.length}</strong>${button("next", "→")}</div><p class="accent">${a.cost} credits · ${a.cost ? "Start in " + a.year : "No investment"}</p>
 ${table(
   ["2050", "Plan", "Δ vs current"],
   measures
     .slice(0, 6)
     .map(([k, title, u]) => [
       title + " · " + u,
       fmt(a[k], 2),
       signed(a[k] - b[k], 2),
     ]),
 )}
 <div class="labcontrols">${button("trial", "Test uncertainty") + button("choose", "Apply plan", "primary")}</div>
 <p>Review areas below use current 2050 needs and population. Click a policy to centre the map. These are screening locations only.</p>
 ${Object.keys(a.plan)
   .map((i) => {
     let cell = priority(projection, +i);
     return cell
       ? button(
           "target:" + i + ":" + cell.id,
           policies[i][0] + " · " + cell.name + " ↗",
           "areaLink",
         )
       : items([[policies[i][0], "No signal"]]);
   })
   .join("")}
 `
      : "<p>No affordable plan meets the care requirement. Increase the budget or change the constraint.</p>";
    return (
      controls +
      `<div class="labgrid">${box(num(plans.all.length) + " schedules · " + num(plans.front.length) + " Pareto options", scatter(plans, a) + reason + `<p>Resilience against upfront cost. Several schedules can overlap here because four other measures also affect the ranking.</p><details><summary>Ranking method</summary>${method}</details>`)}${box("Ranked schedule", details)}</div>`
    );
  }
  function systems() {
    const { s } = get(),
      f = spatial(s);
    return (
      kpis([
        ["Groundwater stock", fmt(s.aquifer) + " Mm³"],
        ["Remaining landfill", fmt(s.wasteRemaining / 1e6, 2) + " Mt"],
        ["Emissions", num(s.emissions) + " kt/yr"],
        ["Upkeep to date", fmt(s.operations) + " credits"],
      ]) +
      `<div class="labgrid">${box(
        "Regional balances",
        items([
          ["Recharge potential", fmt(s.recharge) + " Mm³/yr"],
          ["Pumping demand", fmt(s.pump) + " Mm³/yr"],
          ["Waste generated", num(s.waste) + " t/yr"],
          ["Unplaced waste to date", num(s.wasteOverflow) + " t"],
          ["Capital deployed", fmt(s.capital) + " credits"],
        ]) +
          "<p>Hypothetical 2026 stocks begin at 120 Mm³ of groundwater and 6 Mt of landfill capacity. Upkeep is in fictional credits.</p>",
      )}
 ${box(
   "Carbon and habitat",
   items([
     ["Grid use", num(s.gridCO2 / 1000) + " kt CO₂e/yr"],
     ["Travel", num(s.travelCO2 / 1000) + " kt CO₂e/yr"],
     ["New construction", num(s.constructionCO2 / 1000) + " kt CO₂e/yr"],
     ["Tree patches", num(f.patches)],
     ["Largest share of habitat", pct(f.connected)],
   ]) +
     "<p>Partial emissions inventory. Habitat uses connected cells with at least 30% tree-class area.</p>",
 )}
 ${box(
   "Local air experiment",
   items([
     ["Assumed sources", num(f.totalSource) + " kg/day"],
     ["Mean extra PM₂.₅", fmt(f.exposure, 2) + " µg/m³"],
   ]) +
     '<p>Population-weighted increment after 20 minutes. Assumed eastward wind with a northward component slows over mapped structures. This excludes background pollution.</p><div class="labcontrols">' +
     button("map:17", "PM₂.₅ ↗") +
     button("map:18", "Wind ↗") +
     "</div>",
 )}
 ${box("Land use and heat", '<p>Annual built-up share responds to four adjacent cells, mapped roads, population growth and transit investment. Tree and wetland shares constrain growth. Building colours show the surrounding 250 m heat estimate.</p><div class="labcontrols">' + button("map:13", "Urban growth ↗") + button("map:3", "Heat ↗") + "</div>")}</div>`
    );
  }
  function access() {
    const { s, o } = get(),
      a = agents(s),
      f = spatial(s),
      zones = s.zones.slice().sort((a, b) => a.access - b.access);
    return (
      kpis([
        ["Within 10 min", pct(f.travel10)],
        ["No road route", pct(f.noRoute)],
        [
          "Access gap",
          fmt(100 * (zones.at(-1).access - zones[0].access)) + " pp",
        ],
        ["Hotspots", num(f.highest.length) + " shown"],
      ]) +
      `<div class="labgrid">${box(
        "Service access by catchment",
        table(
          ["Place", "Overall", "Care"],
          zones.map((d) => [d.name, pct(d.access), pct(d.care)]),
        ) +
          '<p>Service scores use simplified travel times and capacity. The gap compares the highest and lowest place scores.</p><div class="labcontrols">' +
          button("map:19", "Care times ↗") +
          button("map:21", "Service gap ↗") +
          "</div>",
      )}
 <div>${box(
   "1,200 simulated household trips",
   items([
     ["Arrived within 30 minutes", num(a.arrived)],
     ["No route", num(a.stranded)],
     ["Still travelling", num(a.inProgress)],
     ["Chose bus", num(a.byBus)],
     ["Mean arrival", a.mean ? fmt(a.mean) + " min" : "—"],
   ]) +
     "<p>One synthetic traveller per sampled household seeks care. Travel reacts to link occupancy. Signal timing uses demand at junctions, with no controller telemetry.</p>" +
     button(
       "signals",
       o.signals ? "Use fixed signals" : "Use adaptive signals",
     ),
 )}
 ${box("Largest connected hotspots", f.highest.map((c) => button("hot:" + c.id, c.name + " · " + fmt(c.area, 2) + " km² ↗", "areaLink")).join("") + "<p>Up to five contiguous clusters above 55 out of 100 for heat, flooding, extra PM₂.₅ and service gaps. Named for the highest-scoring cell.</p>")}</div></div>`
    );
  }
  function stop() {
    if (job) job.w.terminate();
    job = null;
  }
  function invalidate() {
    stop();
    mc = null;
    plans = null;
    trial = false;
    choice = null;
    selected = 0;
    error = "";
    signature = JSON.stringify(get().o);
  }
  function render() {
    const { s, name } = get();
    const main = job
      ? progress()
      : [validate, uncertainty, failures, planner, systems, access][tab]();
    el.innerHTML = `<div class="labhead"><div><h2>Decision lab</h2><small>${name} · ${s.year} · ${fmt(s.rate * 100, 3)}% growth</small></div><div class="grow"></div>${button("export", "Export run") + '<button type="button" data-l="quit" class="labclose" aria-label="Close decision lab" title="Close decision lab">×</button>'}</div>
 <div class="labtabs">${tabs.map((n, i) => button("tab:" + i, n, i === tab ? "on" : "")).join("")}</div>
 <div class="labbody">${error ? '<p class="danger">' + error + "</p>" : ""}${main}</div>`;
  }
  function start(task) {
    stop();
    let o = get().o,
      ref = { ...o, plan: {} };
    if (task === "sample" && trial) {
      ref = o;
      o = { ...o, plan: trial };
    }
    const url = URL.createObjectURL(
      new Blob([window.researchJS], { type: "text/javascript" }),
    );
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    job = { w, task };
    error = "";
    render();
    w.onmessage = ({ data: d }) => {
      if (job?.w !== w) return;
      if ("progress" in d) {
        const p = Math.round(d.progress * 100);
        el.querySelector("progress").value = p;
        el.querySelector("#done").textContent = p + "%";
        return;
      }
      if (d.error)
        error = "Unable to finish this run. Retry with the default scenario.";
      else if (task === "front") {
        plans = d.result;
        selected = 0;
      } else mc = d.result;
      stop();
      render();
    };
    w.onerror = () => {
      stop();
      error = "Calculation stopped. Reopen the lab to retry.";
      render();
    };
    w.postMessage({ task, o, ref, seed, budget });
  }
  const int = (id, lo, hi, def) => {
    const v = el.querySelector("#" + id)?.value;
    return v === "" || !Number.isFinite(+v)
      ? def
      : clamp(Math.round(+v), lo, hi);
  };
  el.onchange = (e) => {
    let { id, value, checked } = e.target;
    if (id === "plangoal" || id === "keepcare") {
      if (id === "plangoal") goal = +value;
      else protect = checked;
      selected = 0;
      render();
    }
    if (id === "labBudget") {
      budget = int("labBudget", 0, 100, budget);
      e.target.value = budget;
      if (plans && plans.budget !== budget) {
        plans = null;
        choice = null;
        el.querySelector(".labgrid")?.remove();
      }
    }
    if (id === "runseed") {
      seed = int("runseed", 0, 4294967295, seed);
      e.target.value = seed;
      if (mc && mc.seed !== seed) {
        mc = null;
        el.querySelector(".labgrid")?.remove();
      }
    }
  };
  el.onclick = (e) => {
    const cmd = e.target.closest("[data-l]")?.dataset.l;
    if (!cmd) return;
    const [k, i, j] = cmd.split(":"),
      { o, s, projection } = get();
    if (k === "quit") {
      el.close();
      return;
    }
    if (k === "tab") {
      tab = +i;
      stop();
      error = "";
    }
    if (k === "stop") stop();
    if (k === "fit") {
      update({ params: o.params?.rate ? undefined : { rate: fit().fitted } });
      invalidate();
    }
    if (k === "rain" || k === "cascade") {
      const rain = 5 * Math.round(int("labrain", 0, 200, o.rain) / 5);
      update(k === "rain" ? { rain } : { rain, cascade: o.cascade === false });
      invalidate();
    }
    if (k === "signals") {
      update({ signals: !o.signals });
      invalidate();
    }
    if (k === "search") {
      budget = int("labBudget", 0, 100, budget);
      return start("front");
    }
    if (k === "sample") {
      seed = int("runseed", 0, 4294967295, seed);
      return start("sample");
    }
    if (k === "resetTrial") {
      trial = false;
      mc = null;
    }
    if (k === "trial") {
      trial = choice.plan;
      mc = null;
      tab = 1;
      return start("sample");
    }
    if (k === "map" || k === "target" || k === "hot") {
      el.close();
      if (k === "map") locate(+i);
      if (k === "hot") locate(20, +i);
      if (k === "target")
        locate([3, 11, 10, 19, 21, 1, 13, 2, 21][+i], +j, 2050);
      return;
    }
    if (k === "next" || k === "prev") {
      const n = rank(plans, goal, protect ? plans.current.care : 0).length;
      selected = (selected + (k === "next" ? 1 : n - 1)) % n;
    }
    if (k === "choose") {
      update({ plan: { ...choice.plan } }, 2050);
      invalidate();
      el.close();
      return;
    }
    if (k === "export") {
      const a = spatial(s);
      const record = {
        version: 3,
        study: "Coimbatore 400 km² · scenario model",
        options: o,
        year: s.year,
        policies,
        history: projection.history,
        sources,
        reference: fit(),
        checks: checks(),
        systems: {
          households: agents(s),
          pmIncrement: a.exposure,
          connectivity: a.connected,
          hotspots: a.highest,
        },
        monteCarlo: mc,
        planner: plans
          ? {
              budget: plans.budget,
              preference: goals[goal],
              weights: weights[goal],
              protectCare: protect,
              chosen: choice,
              results: plans.all,
            }
          : null,
      };
      exportFile(
        "research.json",
        JSON.stringify(record, null, 2),
        "application/json",
      );
      return;
    }
    render();
  };
  el.onclose = stop;
  return {
    open() {
      if (signature !== JSON.stringify(get().o)) invalidate();
      render();
      el.showModal();
    },
  };
}
