import { sources, science } from "./notes.js";
import { places, views, latlon, ground } from "./world.js";
let styleID = 0,
  anchor = null,
  freeze = false;
import icons from "./icons.json";
import {
  districts,
  district,
  run,
  policies,
  sustainable,
  scenarios,
  clamp,
  edges,
  seed,
} from "./engine.mjs";
import { createWorld, read, layers, lights } from "./world.js";
const $ = (id) => document.getElementById(id),
  html = (id, t) => ($(id).innerHTML = t);
function icon(name, size = 18, color = "currentColor") {
  return `<svg data-icon="${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}
document
  .querySelectorAll("i")
  .forEach(
    (i) =>
      (i.outerHTML = icon(i.innerText, 18, i.style.color || "currentColor")),
  );
const btn = (key, text, cls = "", title = "") =>
  `<button data-do="${key}" class="${cls}" title="${title}">${text}</button>`;
const select = (key, items, val) =>
  `<select id="${key}" aria-label="${key}">${items.map((s, i) => `<option value="${i}" ${i === val ? "selected" : ""}>${s}</option>`).join("")}</select>`;
const nav = [
  ["city", "building-2", "City"],
  ["layers", "layers", "Layers"],
  ["policy", "sliders-horizontal", "Policies"],
  ["scenario", "waypoints", "Scenarios"],
  ["charts", "chart-no-axes-combined", "Analytics"],
  ["report", "file-text", "Reports"],
  ["models", "book-open", "Models"],
  ["help", "circle-help", "Help"],
];
html(
  "nav",
  nav
    .map(
      ([id, ic, n], i) =>
        (i === 6 ? '<div class="grow"></div>' : "") + btn(id, icon(ic, 22) + n),
    )
    .join(""),
);
function init() {
  try {
    return createWorld($("map"));
  } catch (error) {
    html(
      "map",
      '<div class="block"><h2>3D rendering could not start</h2><p>This exhibit needs WebGL 2. Open the file in a recent Chrome browser with graphics acceleration enabled.</p></div>',
    );
    throw error;
  }
}
const world = init(),
  fmt = (x) => Math.round(x).toLocaleString("en-IN"),
  pct = (x) => Math.round(x * 100) + "%",
  dec = (x) => x.toFixed(1);
world.canvas.setAttribute(
  "aria-label",
  "Interactive model of Coimbatore. Select a district from the location menu for keyboard navigation.",
);
const base = (sc) => ({
  sc,
  plan: sc === 1 ? Object.fromEntries(sustainable.map((i) => [i, 2027])) : {},
  rain: 20,
});
let options = base(0),
  year = 2026,
  scenarioB = 1,
  compare = false,
  stats = false,
  labels = true,
  quality = 2,
  speed = 1,
  light = 1,
  layer = 0,
  opacity = 0.74,
  page = "city",
  selected = 0,
  building,
  metric = 0,
  playing = false,
  fly = 0.065,
  s,
  other,
  projection,
  activeYear = 2027,
  goal = 0,
  photo = "",
  tourStep = -1,
  tourTimer,
  backup,
  optim,
  worker;
const metrics = [
  ["Population", "users", "#59B9FF", "pop", "", fmt, 5],
  [
    "Water storage",
    "droplet",
    "#59B9FF",
    "storage",
    "%",
    (x) => fmt(x * 100),
    1,
  ],
  ["Energy demand", "zap", "#ffc45f", "power", "MWh/day", fmt, 11],
  ["Surface heat", "thermometer", "#ff8875", "temp", "°C", dec, 3],
  ["Tree cover", "trees", "#59B9FF", "cover", "%", (x) => fmt(x * 100), 7],
  [
    "Healthcare access",
    "heart-pulse",
    "#59B9FF",
    "care",
    "%",
    (x) => fmt(x * 100),
    6,
  ],
  ["Resilience", "shield-check", "#59B9FF", "score", "/100", fmt, 9],
  ["Solar output", "sun", "#ffc45f", "solar", "MWh/day", fmt, 11],
  ["Link closures", "route", "#ff8768", "closed", "", fmt, 2],
  [
    "Infrastructure access",
    "waypoints",
    "#59B9FF",
    "access",
    "%",
    (x) => fmt(x * 100),
    8,
  ],
];
const goals = [
  "Resilience",
  "Water security",
  "Lower temperature",
  "Health access",
  "Power supply",
];
const cost = (p) => Object.keys(p).reduce((a, i) => a + policies[i][1], 0);
const info = (label, v) =>
  `<div class="spread"><span class="muted">${label}</span><b>${v}</b></div>`;
const optionName = () =>
  scenarios[options.sc] +
  (JSON.stringify(options.plan) !== JSON.stringify(base(options.sc).plan) ||
  options.rain !== 20 ||
  options.params?.rate != null ||
  options.signals ||
  options.cascade === false
    ? " *"
    : "");
const head = (t) =>
  `<div class="spread"><h2>${t}</h2>${btn("back", icon("x"), "close", "Close panel")}</div>`;
const scenarioSelect = () =>
  btn(
    "choose",
    icon("waypoints") + optionName() + icon("chevron-down"),
    "outline scenario",
  );
function chart(hist, i, big = false, hist2 = null) {
  let [, , , key, unit, format] = metrics[i],
    a = hist.map((x) => x[key]),
    b = hist2?.map((x) => x[key]) || [],
    lo = Math.min(...a, ...b),
    hi = Math.max(...a, ...b);
  let w = big ? 268 : 80,
    h = hist2 ? 86 : big ? 114 : 32,
    g = big ? 7 : 3;
  let point = (v, j) => [
      g + ((w - 2 * g) * j) / 24,
      h - g - (h - 2 * g) * (hi === lo ? 0.5 : (v - lo) / (hi - lo)),
    ],
    path = (a) => a.map((v, j) => point(v, j).join(",")).join(" ");
  const xpos = hist2 && freeze ? 0 : year - 2026;
  const [x, y] = point(a[xpos], xpos);
  const second = b.length ? point(b[year - 2026], year - 2026) : null;
  const color = "var(--accent)";
  return `<svg class="${big ? "chart" : "spark"}" data-chart="${i}" data-lines="${b.length ? 2 : 1}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${metrics[i][0]} from ${format(a[0])} to ${format(a[24])} ${unit}">
  ${big ? [0.1, 0.5, 0.9].map((n) => `<path d="M0 ${h * n}H${w}" stroke="#25354B"/>`).join("") : ""}
  <polyline stroke="${color}" stroke-width="${big ? 2 : 1.65}" stroke-linejoin="round" points="${path(a)}" fill="none"/>
  ${second ? `<polyline stroke="#EDF4FF" stroke-dasharray="5 3" stroke-width="2" points="${path(b)}" fill="none"/><circle cx="${second[0]}" cy="${second[1]}" r="3.5" fill="#EDF4FF"/>` : ""}
  <circle cx="${x}" cy="${y}" r="${big ? 3.6 : 2.6}" fill="#59B9FF"/><line class="cursorLine" y1="0" y2="${h}" stroke="#EDF4FF" opacity="0"/></svg>`;
}

function overview() {
  let score = Math.round(s.score),
    col = score >= 75 ? "#59B9FF" : score >= 55 ? "#f1bb69" : "#f07178";
  return `<div class="spread"><h2>City overview</h2><span class="badge"><span class="dot"></span>Simulation</span></div>${scenarioSelect()}
 <div class="summary"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#25354B" stroke-width="7"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${score} 100" transform="rotate(-90 50 50)" fill="none" stroke="${col}" stroke-linecap="round" stroke-width="7"/></svg><strong>${score}<small>/ 100</small></strong></div><div><h3>City resilience</h3><span style="color:${col};font-weight:600">${score >= 75 ? "Resilient" : score >= 55 ? "Moderate" : "At risk"}</span><small>${year === 2026 ? "2026 baseline" : score - Math.round(s.history[0].score) + " pts since 2026"}</small></div></div>
 <div class="spread"><h4>Key indicators</h4><small>2026 – 2050</small></div>
 ${metrics
   .slice(0, 6)
   .map(([n, ic, c, k, u, f], i) =>
     btn(
       "metric-" + i,
       `<span style="--c:${c}">${icon(ic)}</span><span class="grow"><small>${n}</small><b>${f(s[k])} <em>${u}</em></b></span>${chart(projection.history, i)}`,
       "metric",
     ),
   )
   .join("")}
 <div class="grow"></div><div class="row footnote">${icon("info", 14)}400 km² · Model estimates</div>${btn("policy", icon("sliders-horizontal") + "Open policy lab" + icon("arrow-right"), "cta")}`;
}
function districtPanel() {
  let d = s.zones[selected],
    b = building;
  const displayHeight = b?.f ? b.h + Math.max(0, (s.build - b.id) * b.rate) : 0;

  return (
    head(anchor?.[0] || d.name) +
    `<div class="section"><b class="accent">${latlon(b?.x ?? anchor?.[1] ?? d.x, b?.z ?? anchor?.[2] ?? d.z)}</b><p>Ground · ${fmt(ground(b?.x ?? anchor?.[1] ?? d.x, b?.z ?? anchor?.[2] ?? d.z) + 400)} m above sea level</p></div>` +
    (anchor?.[1] < -10000
      ? ""
      : `<div class="section stack"><h4>${d.name} catchment · ${year}</h4>${b?.f ? `<div class="buildingInfo"><h3>${b.type} · ${year}</h3>${info("Model height", dec(displayHeight) + " m")}${info("Footprint", fmt(b.area) + " m²")}${info("Base floors", "≈ " + b.f)}<small>${b.basis} · ${dec(b.h)} m base · Overture, Dec 2026</small>${displayHeight > b.h ? `<p>Projected addition +${dec(displayHeight - b.h)} m</p>` : ""}</div>` : ""}${info("Population", fmt(d.pop))}${info("Temperature", dec(d.heat) + " °C")}${info("Tree cover", pct(d.trees))}${info("Water stress", pct(1 - d.water))}${info("Care access", pct(d.care))}${info("Grid coverage", pct(d.power))}${info("Service access", pct(d.access))}</div><div class="section stack">${btn("focus", icon("focus") + "Focus view", "outline")}${btn("street", icon("footprints") + "Street view", "outline")}${btn("places", "Explore districts " + icon("chevron-down"), "outline")}</div>`)
  );
}
function policyPanel() {
  return (
    head("Policy lab") +
    `<div class="block">${info("Budget remaining", 100 - cost(options.plan) + " / 100")}<div class="bar" style="background:linear-gradient(90deg,var(--accent) ${cost(options.plan)}%,#25354B 0)"></div><small>Fictional credits · Four-year rollout</small></div><div class="spread">Start new investments <select id="activation" aria-label="Start year" style="width:100px">${Array.from({ length: 24 }, (_, j) => `<option ${j + 2027 === activeYear ? "selected" : ""}>${2027 + j}</option>`).join("")}</select></div>
 ${policies.map(([name, v, desc], i) => `<label class="item"><input type="checkbox" data-policy="${i}" ${options.plan[i] ? "checked" : ""}><span class="grow">${name} <b class="accent">${options.plan[i] || ""}</b><small>${desc}</small></span><b>${v}</b></label>`).join("")}
 <div class="section stack">${info("2050 resilience", fmt(projection.score) + "/100")}${btn("future", "View 2050", "primary")}${btn("clear", "Clear investments", "outline")}</div>`
  );
}
function scenarioPanel() {
  return (
    head("Scenarios") +
    scenarioSelect() +
    `<div class="section"><p>${["Population grows each year with a gradual decline in inflows.", "Forestry, solar, transit, water savings, harvesting and drainage start in 2027.", "Faster growth, reduced inflows, grid losses and stronger storms compound over time."][options.sc]}</p></div>
 <div class="section stack"><h3>Storm test</h3>${info("Annual growth", (s.rate * 100).toFixed(2) + "%")}${btn("lab", "Decision lab", "outline")}${info("Base rain rate", options.rain + " mm/h")}<input id="rain" aria-label="Storm rainfall" type="range" min="0" max="200" step="5" value="${options.rain}">${info("Storm at " + year, s.intensity + " mm/h")}${info("Closed links", s.closed + " / " + edges.length)}<small>Two hours of rain. Resource Stress adds 2 mm/h per year. Lighting is independent.</small>${btn("storm", icon("cloud-rain") + "Show flood depth", "outline")}</div>
 <div class="section stack">${btn("compare", "Compare scenarios", "primary")}${btn("defaults", "Restore scenario defaults", "outline")}</div>`
  );
}
function layersPanel() {
  return (
    head("Map layers") +
    `<div class="section">${info("Layer opacity", '<b id="alpha">' + pct(opacity) + "</b>")}<input type="range" min="10" max="100" id="opacity" aria-label="Layer opacity" value="${100 * opacity}"><p>Point at terrain for a local reading. Values are estimates. Select Sources for dates and uncertainty.</p></div>` +
    layers
      .map(([n], i) =>
        btn(
          "layer-" + i,
          icon(
            [
              "building-2",
              "droplet",
              "waves",
              "thermometer",
              "zap",
              "users",
              "heart-pulse",
              "trees",
              "route",
              "shield-check",
              "route",
              "zap",
              "train-front",
              "building-2",
              "leaf",
              "mountain",
              "wind",
              "factory",
              "wind",
              "route",
              "triangle-alert",
              "users",
            ][i],
          ) +
            n +
            (i === 16 ? " · unavailable" : ""),
          "item " + (layer === i ? "on" : ""),
        ),
      )
      .join("")
  );
}
function trends() {
  let [n, ic, c, k, u, f, l] = metrics[metric];
  return (
    head("Analytics") +
    scenarioSelect() +
    select(
      "measure",
      metrics.map((m) => m[0]),
      metric,
    ) +
    `<div class="section"><h3 style="color:${c}">${n} · ${f(s[k])} ${u}</h3>${chart(projection.history, metric, true)}<div class="spread"><small>2026</small><small>2038</small><small>2050</small></div>${info("2026 baseline", f(projection.history[0][k]) + " " + u)}${info("2050 projection", f(projection[k]) + " " + u)}${btn("show-" + l, "Show related layer", "outline")}</div>
 <div class="section"><h3>Water & energy</h3>${info("Irrigation availability", pct(s.agriculture))}${info("Scenario depth", dec(12 + s.level) + " m")}${info("Electricity supplied", pct(s.supply))}${info("Battery", fmt(s.battery) + " MWh")}${info("Solar", fmt(s.solar) + " MWh/day")}</div><div class="section"><h3>Fictional outbreak</h3>${info("Peak bed demand", s.outbreak.patients)}${info("Beds", s.beds)}${info("Shortfall", Math.max(0, s.outbreak.patients - s.beds))}</div>`
  );
}
let cachedAlternative;
function comparison() {
  if (cachedAlternative?.index !== scenarioB)
    cachedAlternative = { index: scenarioB, data: run(base(scenarioB), 2050) };
  const next = cachedAlternative.data;
  const row = (i, name) => {
    const [full, , , key, unit] = metrics[i];
    const percent = unit === "%";
    const factor = percent ? 100 : 1;
    const left = s[key] * factor,
      right = other[key] * factor;
    const integer = [0, 2, 8].includes(i);
    const digits = integer ? 0 : 1;
    const format = (n) =>
      i === 0 && Math.abs(n) >= 1e6
        ? (n / 1e6).toFixed(2) + "M"
        : integer
          ? fmt(n)
          : dec(n);
    const suffix = percent ? "%" : i === 3 ? "°C" : "";
    const delta = +(right - left).toFixed(digits);
    const changeUnit = percent ? " pp" : i === 6 ? " pts" : suffix;
    const direction = (i === 0 ? 0 : [3, 8, 2].includes(i) ? -1 : 1) * delta;
    const deltaText =
      (delta > 0 ? "+" : delta < 0 ? "−" : "") +
      format(Math.abs(delta)) +
      (delta ? changeUnit : "");
    const precise = (n) => (integer ? fmt(n) : n.toFixed(2));
    return `<tr data-stat="${key}" title="${full} · A ${precise(left)} ${unit} · B ${precise(right)} ${unit}"><th scope="row">${name}${i === 2 ? "<small>MWh/day</small>" : ""}</th><td>${format(left)}${suffix}</td><td>${format(right)}${suffix}</td><td class="${direction > 0 ? "better" : direction < 0 ? "worse" : delta ? "" : "unchanged"}">${deltaText}</td></tr>`;
  };
  const identical = metrics.every(
    ([, , , k]) => Math.abs(s[k] - other[k]) < 1e-6,
  );
  const note =
    year === 2026
      ? identical
        ? "Both plans start from the same 2026 baseline. Investments begin in 2027."
        : "The plans share a 2026 baseline. Custom settings can already affect results."
      : freeze
        ? "Plan A stays at 2026. The timeline moves Plan B."
        : identical
          ? "The selected plans currently have the same results."
          : "";
  const dropdown = (id, letter, items, value) =>
    `<label class="planField"><b>${letter}</b>${select(id, items, value).replace('aria-label="' + id + '"', 'aria-label="Plan ' + letter + '"')}</label>`;
  return (
    head("Scenario comparison") +
    `<div class="planFields">${dropdown(
      "planA",
      "A",
      scenarios.map((n, i) => (i === options.sc ? optionName() : n)),
      options.sc,
    )}${dropdown("alternative", "B", scenarios, scenarioB)}</div>
 <div class="compareActions"><button data-do="freeze" aria-pressed="${freeze}" class="${freeze ? "on" : ""}">${icon("columns-2", 15)}${freeze ? "Unpin A" : "Pin A to 2026"}</button>${btn(year === 2050 ? "reset" : "future", year === 2050 ? "Rewind to 2026" : "Jump to 2050", year === 2050 ? "outline" : "primary")}</div>
 ${note ? `<p class="baseNote">${icon("info", 16)}<span>${note}</span></p>` : ""}
 <div class="spread reportYear"><h3>${freeze && year !== 2026 ? "2026 vs " + year : year + " outcomes"}</h3><small>Change = B − A</small></div>
 <table class="outcomes" aria-label="Model results and change from Plan A to Plan B"><thead><tr><th>Indicator</th><th>A</th><th>B</th><th>Change</th></tr></thead><tbody>
 ${[
   [6, "Resilience"],
   [1, "Water storage"],
   [3, "Surface heat"],
   [4, "Tree cover"],
   [5, "Care access"],
   [2, "Energy"],
   [8, "Closed links"],
   [0, "Population"],
 ]
   .map((args) => row(...args))
   .join("")}
 </tbody></table>

 <section class="compareChart"><div class="spread"><h3>Resilience</h3><small><b class="lineKey">A</b> <b class="lineKey alt">B</b></small></div>
 ${chart(projection.history, 6, true, next.history)}
 <div class="spread axis"><small>2026</small><small>2038</small><small>2050</small></div></section>
 <small class="units endNote">pp = percentage points · M = million<br>Model estimates. Changes use unrounded values. ${freeze ? "The chart shows both full trajectories." : ""}</small>`
  );
}

function reports() {
  return (
    head("Reports") +
    `<div class="section stack"><h3>${optionName()}</h3><p>Export the 2026–2050 simulation, including annual outcomes, planned investments and a snapshot of the selected year.</p>${btn("reportHTML", icon("file-text") + "Download report", "primary")}${btn("csv", icon("download") + "Annual data · CSV", "outline")}${btn("snapshot", icon("camera") + "3D snapshot · PNG", "outline")}</div><div class="section stack"><h3>Local reference image</h3><small>Attach a PNG or JPEG to your report. It stays on this device and does not change the model.</small><input style="width:100%" id="upload" type="file" accept="image/png,image/jpeg" aria-label="Reference image">${photo ? `<img style="max-width:100%" src="${photo}" alt="Uploaded reference">${btn("remove", "Remove image", "outline")}` : ""}</div>`
  );
}
function policyExtra() {
  return `<div class="section"><h3>Find a plan</h3><small>Test all affordable combinations starting in ${activeYear}. The best 2050 result wins, with ties going to lower cost.</small>${select("goal", goals, goal)}${btn("optimize", worker ? "Evaluating…" : "Optimize investments", "outline")}${
    optim
      ? `<div class="block"><b>${optim.count} plans tested · ${optim.cost} credits</b><p>${
          Object.keys(optim.plan)
            .map((i) => policies[i][0])
            .join(", ") || "No investments"
        }</p><p>${goals[goal]} · ${optim.before} → ${optim.after}</p>${btn("apply", "Replace plan", "primary")}</div>`
      : ""
  }</div>`;
}
function draw() {
  let scroll = $("panel").scrollTop;
  let focusID = $("panel").contains(document.activeElement)
    ? document.activeElement.id
    : null;
  let focusPolicy = $("panel").contains(document.activeElement)
    ? document.activeElement.dataset.policy
    : null;
  html(
    "panel",
    {
      city: overview,
      policy: () => policyPanel() + policyExtra(),
      scenario: scenarioPanel,
      layers: layersPanel,
      charts: trends,
      compare: comparison,
      inspect: districtPanel,
      report: reports,
    }[page](),
  );
  $("panel").scrollTop = scroll;

  if (focusID) $(focusID)?.focus({ preventScroll: true });
  if (focusPolicy)
    document
      .querySelector('[data-policy="' + focusPolicy + '"]')
      ?.focus({ preventScroll: true });
  for (let b of $("nav").children)
    b.classList.toggle(
      "on",
      b.dataset.do === (page === "inspect" ? "city" : page),
    );
  $("compare").classList.toggle("on", compare);
  $("panel").setAttribute("aria-label", page + " panel");
  $("pointTip").hidden = true;
  $("split").hidden = !compare;
  if (compare) {
    for (const [code, t, n] of [
      ["A", s.year, optionName()],
      ["B", other.year, scenarios[scenarioB]],
    ]) {
      let el = $("tag" + code);
      el.innerHTML = `<b>${code}</b> ${t} <span>${n}</span>`;
      el.title = code + " · " + t + " · " + n;
    }
  }
  $("panel").dataset.page = page;
  $("panel").inert = document.body.classList.contains("collapsed");
  if ($("closures"))
    html(
      "closures",
      compare
        ? "Closed · A " + s.closed + " / B " + other.closed
        : s.closed + " links closed",
    );
  html("year", year);
  $("time").value = year;
  $("time").style.background =
    `linear-gradient(90deg,var(--accent) ${(100 * (year - 2026)) / 24}%,#25354B 0)`;
  for (let b of $("dates").children)
    b.classList.toggle("active", +b.textContent === year);
}
function recalc(full = true) {
  if (full) projection = run(options, 2050);
  s =
    compare && freeze
      ? run(options, 2026)
      : year === 2050
        ? projection
        : run(options, year);
  other = compare ? run(base(scenarioB), year) : null;
  draw();
}
function show(id) {
  document.body.classList.remove("collapsed");
  html("fold", icon("panel-right-close"));
  $("fold").title = "Hide inspector";
  $("fold").setAttribute("aria-label", "Hide inspector");
  $("fold").setAttribute("aria-expanded", "true");
  let was = compare;
  compare = id === "compare";
  page = id;
  $("panel").classList.toggle("open", true);
  $("panel").scrollTop = 0;
  if (was !== compare) {
    freeze = false;
    recalc(false);
  } else draw();
}
function setYear(t) {
  year = clamp(t, 2026, 2050);
  if (year === 2050) play(false);
  recalc(false);
}
function play(v) {
  playing = v;
  html("play", icon(v ? "pause" : "play"));
  $("play").title = (v ? "Pause" : "Play") + " timeline (K or Space)";
  $("play").setAttribute("aria-label", $("play").title);
}
function setStyle(i) {
  styleID = i;
  world.mapStyle(i);
  html("mapName", views[i]);
  $("mapCaption").textContent = [
    "",
    "Sentinel-2 · 2021 · 10 m composite",
    "OpenStreetMap · Dec 2026",
    "GLO-30 · 20 m contours",
    "Mint · historical wards    /    Amber · hypothetical growth",
    "",
  ][i];
  if (i !== 5 && layer) setLayer(0);
  if (i === 5 && !layer) setLayer(5);
}
let targetCell = null;
function setLayer(i) {
  if (i !== layer) targetCell = null;
  if (i === 16) {
    modal(
      "Air quality",
      sections([
        [
          "AQI unavailable",
          "There is no verified citywide AQI dataset in this offline package. Traffic volume cannot establish a measured AQI.",
        ],
      ]),
    );
    return;
  }
  if (i && styleID !== 5) {
    styleID = 5;
    world.mapStyle(5);
    html("mapName", views[5]);
    html("mapCaption", "");
  }
  if (!i && styleID === 5) {
    styleID = 0;
    world.mapStyle(0);
    html("mapName", views[0]);
  }

  layer = i;
  world.layer(layer, opacity);
  let [name, u, lo, hi, pal] = layers[i];
  html("layerName", i ? name : "Layers");
  html(
    "legend",
    !i
      ? ""
      : `<div class="spread"><b>${name}</b>${i === 2 ? '<span class="danger" id="closures">' + (s?.closed || 0) + " links closed</span>" : ""}<span>${u}</span></div><div class="bar" style="background:linear-gradient(90deg,${pal.join(",")})"></div><div class="spread"><span>${lo}</span><span>${(lo + hi) / 2}</span><span>${hi}${[2, 3, 5, 11].includes(i) ? "+" : ""}</span></div><small>${science[i]} · ${[5, 7, 14, 15].includes(i) ? "Approximate" : "High uncertainty"}</small>`,
  );
  if (i === 19)
    $("legend").querySelector(".bar").style.background =
      "linear-gradient(90deg," +
      pal
        .map((c, i) => c + " " + i * 20 + "% " + (i + 1) * 20 + "%")
        .join(",") +
      ")";
  if (i === 19)
    $("legend").querySelectorAll(".spread")[1].innerHTML =
      "<span>0</span><span>5</span><span>10</span><span>15</span><span>20+</span>";
  $("tooltip").style.display = "none";
}
function panelMenu(anchor, items, val, key) {
  let m = $("menu");
  html(
    "menu",
    items.map((t, i) => btn(key + "-" + i, t, i === val ? "on" : "")).join(""),
  );
  m.style.display = "block";
  let rect = anchor.getBoundingClientRect();
  m.style.left = clamp(rect.left, 6, innerWidth - m.offsetWidth - 6) + "px";
  m.style.top =
    (rect.bottom + m.offsetHeight + 10 < innerHeight
      ? rect.bottom + 6
      : Math.max(6, rect.top - m.offsetHeight - 6)) + "px";
}
function modal(title, body) {
  html(
    "modal",
    `<div class="spread"><h2>${title}</h2>${btn("close", icon("x"), "close", "Close")}</div>` +
      body,
  );
  $("modal").showModal();
}
let toastTimer;
function notice(t) {
  html("toast", t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => html("toast", ""), 3000);
}
const methods = [
  [
    "Decision lab",
    "Regional indicators are scenario estimates. Flood exposure and closed links can impair power, transit, pumps and care. The land-use automaton updates each cell from its neighbours. See the exhibit guide for formulas, source dates, credits and limits.",
  ],
  [
    "Bharat Core",
    "WorldPop estimates 1.93 million residents inside this study square in 2026. Annual growth defaults to 1.8% or 2.2% under stress. Decision lab can fit the rate to earlier estimates. A weighted score combines storage, supply, heat, services, tree cover and open links.",
  ],
  [
    "AquaMind",
    "A regional scenario assumes 115 litres per person daily, scaled inflows and a 74% starting reserve. Capacity and losses are hypothetical. Mapped shorelines are fixed because basin surveys are unavailable.",
  ],
  [
    "GridMind",
    "Generation uses area × 20.5% efficiency × 5.2 kWh/m² daily. Cooling adds 0.245 kWh per person per degree above 31°C. Grid capacity and storage are scenario inputs.",
  ],
  [
    "CoolCity",
    "A 31.8°C reference gains 0.052°C per year, or 0.115°C in stress. Built surfaces increase the heat proxy. Tree-class cover and water reduce it. These coefficients have no local calibration.",
  ],
  [
    "CrisisTwin",
    "24 five-minute storm steps on 250 m cells. Outflow to each neighbour is capped at 22% of available depth and 9% of the free-surface difference. At 0.24 m an aggregated road link closes. Drainage and infiltration are illustrative.",
  ],
  [
    "Outbreak",
    "Fictional classroom SIR exercise. A 120-day run translates peak demand into a hypothetical bed requirement.",
  ],
  [
    "Samata",
    "The aggregated street graph links adjacent 250 m cells crossed by mapped roads. Multi-source least-time paths to care, school and bus cells respond to flooding and congestion. These access scores cannot establish actual journey times.",
  ],
];
const sections = (arr) =>
  arr
    .map(([n, p]) => `<div class="section"><h3>${n}</h3><p>${p}</p></div>`)
    .join("");
function exportFile(name, data, type) {
  const local = window.webkit?.messageHandlers?.localFile;
  if (local) {
    local.postMessage({ name: "Coimbatore-" + year + "-" + name, data });
    return;
  }
  let a = document.createElement("a");
  a.href = type ? URL.createObjectURL(new Blob([data], { type })) : data;
  a.download = "Coimbatore-" + year + "-" + name;
  a.click();
  if (type) setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function snapshot() {
  const c = document.createElement("canvas"),
    src = world.canvas;
  c.width = src.width;
  c.height = src.height;
  const a = c.getContext("2d"),
    size = Math.max(11, Math.round(c.width * 0.011));
  a.drawImage(src, 0, 0);
  a.font = size + "px system-ui";
  a.fillStyle = "rgba(9,15,29,.93)";
  a.fillRect(0, c.height - size * 3.5, c.width, size * 3.5);
  a.fillStyle = "#EDF4FF";
  const title = compare
    ? "A " + s.year + "   /   B " + other.year
    : String(s.year);
  a.fillText(
    "BHARAT 2050   ·   Coimbatore, Tamil Nadu   ·   " +
      title +
      "   ·   " +
      (layer
        ? layers[layer][0] + " (" + layers[layer][1] + ")"
        : views[styleID]) +
      "   ·   Scenario estimates",
    size,
    c.height - size * 2.1,
    c.width - 2 * size,
  );
  a.fillText(
    "© OpenStreetMap contributors   ·   OpenFreeMap / OpenMapTiles   ·   Overture Maps   ·   ESA WorldCover / Copernicus   ·   WorldPop   ·   DataMeet",
    size,
    c.height - size * 0.65,
    c.width - 2 * size,
  );
  return c.toDataURL();
}
function report(csv) {
  const keys = Object.keys(s.history[0]).filter((k) => k !== "outbreak");
  if (csv)
    return exportFile(
      "simulation.csv",
      [
        keys.join(","),
        ...projection.history.map((row) => keys.map((k) => row[k]).join(",")),
      ].join("\n"),
      "text/csv",
    );
  let markup = `<!doctype html><meta charset="utf-8"><title>Coimbatore · ${year}</title><style>body{font:15px/1.55 system-ui;max-width:960px;margin:4% auto;padding:15px;background:#090F1D;color:#EDF4FF}img{max-width:100%}table{width:100%;font-size:13px;text-align:right;border-collapse:collapse}td,th{padding:6px;border-bottom:1px solid #25354B}h1,h3{color:#59B9FF}table{background:#131E30}tr.sel{background:#25354B;color:#59B9FF}@media print{body,table,tr.sel{color:#090F1D;background:white}h1,h3{color:#131E30}tr.sel{font-weight:bold}}</style><h1>BHARAT 2050 · Coimbatore, Tamil Nadu</h1><h2>${optionName()} · ${year}</h2><p>WorldPop study area · model estimates, 400 km². Scenarios are hypothetical. Growth ${(s.rate * 100).toFixed(3)}% per year. Signal adaptation ${options.signals ? "on" : "off"}. Failure cascade ${options.cascade === false ? "off" : "on"}. Base storm intensity is ${options.rain} mm/h.</p><p>Plan (${cost(options.plan)} credits) · ${
    Object.entries(options.plan)
      .map(([i, t]) => policies[i][0] + " (" + t + ")")
      .join(", ") || "No investments"
  }</p><img src="${snapshot()}" alt="Selected city view"><h2>Annual results</h2><table><tr><th>Year</th>${metrics.map(([n, , , , u]) => `<th>${n} ${u}</th>`).join("")}</tr>${projection.history.map((row) => `<tr class="${year === row.year ? "sel" : ""}"><td>${row.year}</td>${metrics.map(([, , , k, , f]) => "<td>" + f(row[k]) + "</td>").join("")}</tr>`).join("")}</table><h2>Districts · ${year}</h2>${s.zones.map((d) => `<p>${d.name} · ${fmt(d.pop)} people · ${dec(d.heat)} °C · ${pct(d.access)} access</p>`).join("")}${photo ? `<h2>Reference image</h2><img src="${photo}" alt="Local reference">` : ""}<h2>Model notes</h2>${sections(methods)}<h2>Sources</h2>${sections(sources)}`;
  exportFile("report.html", markup, "text/html");
}

function cancelOpt() {
  worker?.terminate();
  worker = null;
  optim = null;
}
function optimize() {
  cancelOpt();
  worker = new Worker(
    URL.createObjectURL(
      new Blob([window.workerJS], { type: "text/javascript" }),
    ),
  );
  worker.onmessage = (e) => {
    optim = e.data;
    worker.terminate();
    worker = null;
    draw();
    notice("Policy evaluation complete");
  };
  worker.postMessage({ options, activeYear, goal });
  draw();
}
const scenes = [
  ["Valankulam · Golden hour", 2, "Orbit"],
  ["Coimbatore Junction · Dusk", 5, "Station"],
  ["Gandhipuram · Morning", 0, "Street", "Gandhipuram"],
  ["Vadavalli · Night", 6, "Street", "Vadavalli"],
  ["Ukkadam · Flyover", 1, "Flyover", "Ukkadam Periyakulam"],
];
const modes = ["Orbit", "Map", "Flyover", "Street"];
const pins = places
  .map(([name, x, z], i) => [
    i,
    x,
    ground(x, z) + (i < districts.length ? 21 : 6),
    z,
    /Lake|kulam|River/.test(name)
      ? "waves"
      : name.includes("Junction")
        ? "train-front"
        : name.includes("Road")
          ? "route"
          : name.includes("Ghats")
            ? "mountain"
            : "building-2",
    /Lake|kulam|River/.test(name)
      ? "#59B9FF"
      : name.includes("Junction")
        ? "#ffd373"
        : "#59B9FF",
  ])
  .sort(
    (a, b) =>
      Number(places[b[0]][0].includes("Ghats")) -
        Number(places[a[0]][0].includes("Ghats")) ||
      Math.hypot(a[1] + 1400, a[3] - 2600) -
        Math.hypot(b[1] + 1400, b[3] - 2600),
  );
html(
  "pins",
  pins
    .map(
      ([i, x, y, z, ic, c]) =>
        `<button class="pin" style="--c:${c}" data-do="pin-${i}">${icon(ic)}${places[i][0]}</button>`,
    )
    .join(""),
);
import streetNames from "./roadlabels.json";
const streetTags = streetNames.map(([name]) => {
  const tag = document.createElement("span");
  tag.className = "roadName";
  tag.textContent = name;
  tag.hidden = true;
  $("map").appendChild(tag);
  return tag;
});
function updatePins() {
  let rects = [],
    w = $("map").clientWidth,
    h = $("map").clientHeight;
  const span = world.span;
  const budget =
    span > 10500
      ? 3
      : span > 4000
        ? 5
        : span > 1700
          ? 7
          : span > 750
            ? 4
            : span > 230
              ? 3
              : 1;
  Array.from($("pins").children).forEach((b, i) => {
    let [place, x, y, z] = pins[i],
      [u, v, d] = world.project(x, y, z);
    let ok =
      labels &&
      (span < 4600 || place >= districts.length || place % 3 === 0) &&
      (span > 560 ||
        Math.hypot(u - w / 2, v - h / 2) < Math.min(w, h) * 0.32) &&
      !compare &&
      !layer &&
      !["Street", "Building"].includes(world.mode) &&
      d <= 1 &&
      d >= -1 &&
      u > 88 &&
      u < w - 100 &&
      v > 126 &&
      v < h - 60 &&
      !rects.some(([a, b]) => Math.abs(a - u) < 218 && Math.abs(b - v) < 80) &&
      rects.length < Math.min(budget, w < 630 ? 2 : w < 850 ? 3 : 8);
    b.style.display = ok ? "flex" : "none";
    if (ok) {
      b.style.left = u + "px";
      b.style.top = v + "px";
      rects.push([u, v]);
    }
  });
  streetTags.forEach((tag, i) => {
    if (
      span > 8500 ||
      (span > 4300 && i % 3) ||
      styleID !== 2 ||
      !labels ||
      compare ||
      world.mode !== "Map"
    ) {
      if (!tag.hidden) tag.hidden = true;
      return;
    }
    const [name, x, z, angle] = streetNames[i],
      [u, v] = world.project(x, 0, z);
    const r = Math.min(175, name.length * 4 + 28);
    if (
      u < r ||
      v < r + 50 ||
      w - u < r ||
      h - v < r + 20 ||
      rects.some(
        ([a, b]) => Math.abs(u - a) < r + 65 && Math.abs(v - b) < r + 26,
      )
    ) {
      if (!tag.hidden) tag.hidden = true;
      return;
    }
    tag.hidden = false;
    tag.style.transform =
      "translate(" +
      u +
      "px," +
      v +
      "px) translate(-50%,-50%) rotate(" +
      angle +
      "rad)";
    rects.push([u, v]);
  });
}
function focus(street = false) {
  let d = s.zones[selected],
    x = building?.x ?? anchor?.[1] ?? d.x,
    z = building?.z ?? anchor?.[2] ?? d.z;
  if (street || styleID === 2 || (building?.f && styleID !== 4)) setStyle(0);
  if (innerWidth <= 840) $("panel").classList.remove("open");
  world.view(
    street ? "Street" : building?.f ? "Building" : "District",
    x,
    z,
    building?.h / 2 || 0,
  );
}
function tour(i) {
  clearTimeout(tourTimer);
  play(false);
  if (i === 0) {
    backup = {
      options,
      year,
      scenarioB,
      light,
      layer,
      labels,
      styleID,
      camera: world.remember(),
      targetCell,
    };
    cancelOpt();
  }
  if (i >= 8 || i < 0) {
    ({ options, year, scenarioB, light, layer, labels } = backup);
    tourStep = -1;
    html("tour", "");
    world.lighting(light);
    setStyle(backup.styleID);
    setLayer(layer);
    world.restore(backup.camera);
    targetCell = backup.targetCell;
    html("lightName", lights[light]);
    show("city");
    $("panel").classList.remove("open");
    recalc();
    return;
  }
  tourStep = i;
  options = base(i < 2 ? 0 : i === 4 ? 1 : 2);
  year = [2026, 2026, 2038, 2050, 2050, 2050, 2050, 2050][i];
  scenarioB = 1;
  light = i === 2 ? 4 : 2;
  world.lighting(light);
  html("lightName", lights[light]);
  setLayer(i === 2 ? 2 : i === 3 ? 3 : 0);
  if (!i) {
    setStyle(0);
    world.view("Flyover");
  }
  if (i === 4) setStyle(4);
  if (i === 5) setStyle(0);
  if (i === 1 || i === 5) world.view("Orbit");
  if (i === 4) world.view("District", -1336, 191);
  labels = i === 1;
  show(i >= 5 ? "compare" : i === 4 ? "policy" : "city");
  $("panel").classList.remove("open");
  recalc();
  let [t, p] = [
    [
      "Coimbatore, Tamil Nadu",
      "Follow the railway from Valankulam towards Coimbatore Junction and the Western Ghats.",
    ],
    [
      "The 2026 baseline",
      "WorldPop estimates 19.3 lakh residents in the study area. We assume 74% starting storage.",
    ],
    [
      "Resource stress · 2038",
      "Intense rain collects in low areas. Link closures change the routes to essential services.",
    ],
    [
      "A hotter 2050",
      "Surface heat reaches " +
        dec(s.temp) +
        " °C. Higher cooling demand puts pressure on the grid.",
    ],
    [
      "A different investment plan",
      "Solar roofs, planting and transit investment change the scenario. Amber in Planning marks hypothetical growth.",
    ],
    [
      "One city, two futures",
      "Both cameras share the same year and position. Compare tree cover, storage and electricity demand.",
    ],
    [
      "Inside the model",
      "Daily solar output equals panel area × efficiency × irradiation. Reservoir depth varies with the square root of storage.",
    ],
    [
      "2050 findings",
      "The sustainable scenario scores " +
        fmt(other?.score) +
        " versus " +
        fmt(s.score) +
        " under stress. The climate assumptions also differ, so the gap cannot be attributed solely to policies.",
    ],
  ][i];
  html(
    "tour",
    `<div class="spread"><h3>${i + 1} / 8 · ${t}</h3><div class="row">${btn("stop", "Exit")}${btn("next", i === 7 ? "Finish" : "Next")}</div></div>${p}`,
  );
  if (i < 7) tourTimer = setTimeout(() => tour(i + 1), 8000);
}
function settings() {
  modal(
    "Display settings",
    `<div class="section stack"><label>Graphics quality</label>${select("quality", ["Low", "Medium", "High", "Ultra"], quality)}<label>Flyover speed</label><input aria-label="Flyover speed" id="fly" type="range" min=".01" max=".2" step=".005" value="${fly}"><label><input style="width:auto" id="perf" type="checkbox" ${stats ? "checked" : ""}> Show performance</label><p>Press C to hide the interface for a cinematic view. Press Esc to return. Lighting presets affect the view. Change the storm intensity in Scenarios to test rainfall.</p></div>`,
  );
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-do]");
  $("menu").style.display = "none";
  if (!b) return;
  if (!b.closest("#tour")) html("toast", "");
  let [key, arg] = b.dataset.do.split("-"),
    i = Number(arg);
  if (tourStep >= 0 && !["stop", "next", "full"].includes(key)) tour(-1);
  switch (key) {
    case "lab":
      play(false);
      if (compare) show("city");
      decision.open();
      break;
    case "drawer":
      document.body.classList.remove("collapsed");
      $("panel").inert = false;
      $("panel").classList.toggle("open");
      break;
    case "rail": {
      const hidden = document.body.classList.toggle("noRail");
      $("nav").inert = hidden;
      b.title = hidden ? "Show navigation" : "Hide navigation";
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-expanded", String(!hidden));
      html(
        "railToggle",
        icon(hidden ? "panel-right-open" : "panel-right-close"),
      );
      break;
    }
    case "fold":
      document.body.classList.toggle("collapsed");
      $("panel").inert = document.body.classList.contains("collapsed");
      b.title = $("panel").inert ? "Show inspector" : "Hide inspector";
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-expanded", String(!$("panel").inert));
      html(
        "fold",
        icon(
          document.body.classList.contains("collapsed")
            ? "panel-right-open"
            : "panel-right-close",
        ),
      );
      break;
    case "freeze":
      freeze = !freeze;
      recalc(false);
      break;
    case "sources":
      modal("Sources & limitations", sections(sources));
      break;
    case "basemap":
      panelMenu(b, views, styleID, "baseview");
      break;
    case "baseview":
      setStyle(i);
      draw();
      break;
    case "back":
      show("city");
      $("panel").classList.remove("open");
      break;
    case "city":
      if (
        page === "city" &&
        $("panel").classList.contains("open") &&
        innerWidth <= 840
      )
        $("panel").classList.remove("open");
      else show("city");
      break;
    case "policy":
    case "scenario":
    case "charts":
    case "report":
      show(key);
      break;
    case "layers":
      if (b.closest("nav")) show(key);
      else
        panelMenu(
          b,
          layers.map((l) => l[0]),
          layer,
          "layer",
        );
      break;
    case "layer":
      setLayer(i);
      draw();
      break;
    case "show":
      setLayer(i);
      show("layers");
      break;
    case "camera":
      panelMenu(b, modes, modes.indexOf(world.mode), "cam");
      break;
    case "cam":
      if (i === 3 || (i !== 1 && styleID === 2)) setStyle(0);
      if (i === 3 && page === "inspect") focus(true);
      else world.view(modes[i]);
      break;
    case "home":
      setStyle(0);
      if (page === "inspect") show("city");
      world.home();
      break;
    case "plus":
      world.zoom(1.26);
      break;
    case "minus":
      world.zoom(0.8);
      break;
    case "north":
      world.north();
      break;
    case "scenes":
      panelMenu(
        b,
        scenes.map((row) => row[0]),
        -1,
        "scene",
      );
      break;
    case "scene": {
      const [, lighting, mode, name] = scenes[i];
      light = lighting;
      world.lighting(light);
      html("lightName", lights[light]);
      const place = places.find((row) => row[0] === name);
      if (page === "inspect") show("city");
      if (mode === "Orbit") world.home();
      else world.view(mode, place?.[1], place?.[2]);
      break;
    }
    case "cinema": {
      $("scenes").hidden = styleID !== 0 || compare;
      const enabled = document.body.classList.toggle("cinema");
      world.resize();
      $(enabled ? "leaveCinema" : "cinema").focus({ preventScroll: true });
      break;
    }
    case "labels":
      labels = !labels;
      break;
    case "weather":
      panelMenu(b, lights, light, "light");
      break;
    case "light":
      light = i;
      world.lighting(i);
      html("lightName", lights[i]);
      break;
    case "play":
      if (year === 2050) setYear(2026);
      play(!playing);
      break;
    case "reset":
      play(false);
      if (compare) $("panel").scrollTop = 0;
      setYear(2026);
      break;
    case "future":
      setYear(2050);
      break;
    case "year":
      setYear(i);
      break;
    case "speed":
      panelMenu(b, ["1×", "2×", "4×", "8×"], Math.log2(speed), "rate");
      break;
    case "rate":
      speed = 2 ** i;
      html("speed", speed + "×" + icon("chevron-down"));
      break;
    case "places":
      panelMenu(
        b,
        places.map((d) => d[0]),
        -1,
        "pin",
      );
      break;
    case "pin":
      anchor = places[i];
      selected = district(anchor[1], anchor[2]);
      building = null;
      show("inspect");
      focus();
      break;
    case "focus":
      focus();
      break;
    case "street":
      focus(true);
      break;
    case "metric":
      metric = i;
      show("charts");
      break;
    case "compare":
      if (compare) {
        show("city");
      } else {
        if (scenarioB === options.sc && !optionName().endsWith("*"))
          scenarioB = options.sc === 1 ? 0 : 1;
        play(false);
        if (year === 2026) year = 2050;
        show("compare");
      }
      break;
    case "choose":
      panelMenu(b, scenarios, options.sc, "preset");
      break;
    case "preset":
    case "defaults":
      cancelOpt();
      options = base(key === "preset" ? i : options.sc);
      recalc();
      break;
    case "storm":
      setLayer(2);
      break;
    case "clear":
      options.plan = {};
      cancelOpt();
      recalc();
      break;
    case "optimize":
      if (!worker) optimize();
      break;
    case "apply":
      options.plan = optim.plan;
      cancelOpt();
      recalc();
      notice("Plan applied · Advance to 2050 to see the full effect");
      break;
    case "reportHTML":
    case "csv":
      report(key === "csv");
      break;
    case "capture":
    case "snapshot":
      exportFile("city.png", snapshot());
      break;
    case "remove":
      photo = "";
      draw();
      break;
    case "tour":
      tour(0);
      break;
    case "next":
      tour(tourStep + 1);
      break;
    case "stop":
      tour(-1);
      break;
    case "full":
      if (window.webkit?.messageHandlers?.fullScreen)
        window.webkit.messageHandlers.fullScreen.postMessage(true);
      else if (document.fullscreenElement) document.exitFullscreen();
      else
        document.documentElement
          .requestFullscreen()
          .catch(() => notice("Use the browser fullscreen control"));
      break;
    case "close":
      $("modal").close();
      break;
    case "settings":
      settings();
      break;
    case "models":
      modal("Seven connected models", sections(methods));
      break;
    case "help":
      modal(
        "Explore Coimbatore",
        sections([
          [
            "Navigate",
            "Drag to orbit, right-drag to pan and scroll to zoom. Select a building or place label for details. The location menu lists all districts. Use the lower-left camera menu for map, flyover and street views. Move with W, A, S and D in Street mode.",
          ],
          [
            "Test a plan",
            "Space or K plays and pauses. Use the arrow keys to step one year, Shift plus an arrow to step five, and Home or End to jump to 2026 or 2050. Open Policies to invest up to 100 credits, then advance to 2050. Switching scenario resets the current investments. An asterisk marks a custom plan.",
          ],
          [
            "Read the results",
            "Trend lines run from 2026 through 2050. Hover a line for yearly values. The dot marks the selected year. Open Sources for data dates and uncertainty. Compare opens at 2050 from the baseline. Drag the divider, or focus it and use the arrow keys. Double-click it to centre. Change is Plan B minus Plan A. The inspector scrolls independently.",
          ],
          [
            "About",
            "MIST 2026 STEM Innovation Expo · Geographic Coimbatore study area with hypothetical scenarios. The city is a teaching model. Its numbers cannot predict real events or guide planning. Reports and images are generated locally.",
          ],
        ]),
      );
      break;
  }
});
document.addEventListener("input", (e) => {
  let { id, value } = e.target;
  if (id === "time") {
    if (tourStep >= 0) tour(-1);
    play(false);
    setYear(+value);
  }
  if (id === "opacity") {
    opacity = value / 100;
    html("alpha", value + "%");
    setLayer(layer);
  }
  if (id === "fly") {
    fly = +value;
    world.speed(fly);
  }
  if (id === "rain")
    e.target.previousElementSibling.lastElementChild.textContent =
      value + " mm/h";
});
document.addEventListener("change", (e) => {
  let { id, value, checked, dataset } = e.target;
  if (dataset.policy !== undefined) {
    let i = +dataset.policy;
    if (checked && cost(options.plan) + policies[i][1] > 100) {
      e.target.checked = false;
      notice("Not enough credits. Remove another investment first.");
      return;
    }
    if (checked) options.plan[i] = activeYear;
    else delete options.plan[i];
    cancelOpt();
    recalc();
  }
  if (id === "rain") {
    options.rain = +value;
    cancelOpt();
    recalc();
  }
  if (id === "quality") {
    quality = +value;
    world.profile(quality);
  }
  if (id === "perf") stats = checked;
  if (id === "planA") {
    cancelOpt();
    options = base(+value);
    recalc();
  }
  if (id === "alternative") {
    scenarioB = +value;
    recalc(false);
  }
  if (id === "activation") {
    activeYear = +value;
    cancelOpt();
    draw();
  }
  if (id === "goal") {
    goal = +value;
    cancelOpt();
    draw();
  }
  if (id === "measure") {
    metric = +value;
    draw();
  }
  if (id === "upload") {
    let file = e.target.files[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png"].includes(file.type) ||
      file.size > 10000000
    ) {
      notice("Use a PNG or JPEG up to 10 MB");
      return;
    }
    let reader = new FileReader();
    reader.onload = () => {
      photo = reader.result;
      draw();
    };
    reader.readAsDataURL(file);
  }
});
let start;
world.canvas.onpointerdown = (e) => (start = [e.clientX, e.clientY]);
world.canvas.onpointerup = (e) => {
  if (
    !start ||
    document.body.classList.contains("cinema") ||
    e.button !== 0 ||
    compare ||
    tourStep >= 0 ||
    Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5
  )
    return;
  let b = world.inspect(
    e.offsetX / world.canvas.clientWidth,
    e.offsetY / world.canvas.clientHeight,
  );
  if (b) {
    building = b;
    anchor = null;
    selected = district(b.x, b.z);
    show("inspect");
  }
};
world.canvas.onpointermove = (e) => {
  if (!layer || compare || e.buttons) {
    $("tooltip").style.display = "none";
    return;
  }
  let { offsetX: x, offsetY: y } = e,
    b = world.inspect(
      x / world.canvas.clientWidth,
      y / world.canvas.clientHeight,
    );
  $("tooltip").style.display = b ? "block" : "none";
  if (b) {
    let v = read(s, layer, b.x, b.z);
    if ((!Number.isFinite(v) && layer !== 19) || Number.isNaN(v)) {
      $("tooltip").style.display = "none";
      return;
    }
    html(
      "tooltip",
      districts[district(b.x, b.z)][0] +
        " · " +
        (v === Infinity
          ? "No route"
          : v.toFixed(layer === 2 || layer === 17 ? 3 : 1)) +
        " " +
        (v === Infinity ? "" : layers[layer][1]),
    );
    $("tooltip").style.left =
      Math.min(x + 12, world.canvas.clientWidth - 200) + "px";
    $("tooltip").style.top = y + 14 + "px";
  }
};
world.canvas.onpointerleave = () => ($("tooltip").style.display = "none");
document.addEventListener("keydown", (e) => {
  if (
    !document.querySelector("dialog[open]") &&
    !e.repeat &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.target.closest("input,select,textarea,[contenteditable]") &&
    e.code === "KeyC"
  ) {
    $("cinema").click();
  }
  if (e.key === "Escape") {
    if (
      document.body.classList.contains("cinema") &&
      !document.querySelector("dialog[open]")
    )
      $("leaveCinema").click();
    $("menu").style.display = "none";
    if (tourStep >= 0) tour(-1);
  }
  if (
    document.querySelector("dialog[open]") ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest("select,input:not(#time),textarea,[contenteditable]")
  )
    return;
  if (e.target.closest("#divider") && e.code !== "KeyK") return;
  if (e.target.id === "time" && !["Space", "KeyK"].includes(e.code)) return;
  if (
    e.code === "KeyK" ||
    (e.code === "Space" && !e.target.closest("button"))
  ) {
    e.preventDefault();
    if (!e.repeat) $("play").click();
  } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.code)) {
    e.preventDefault();
    if (tourStep >= 0) tour(-1);
    play(false);
    setYear(
      e.code === "Home"
        ? 2026
        : e.code === "End"
          ? 2050
          : year + (e.code === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1),
    );
  }
});
for (let j = 0; j < 25; j++) {
  let left = 'style="left:' + (j / 24) * 100 + '%"',
    major = !j || j % 4 === 0;
  $("ticks").insertAdjacentHTML(
    "beforeend",
    `<span ${left} class="${major ? "big" : ""}"></span>`,
  );
  if (major)
    $("dates").insertAdjacentHTML(
      "beforeend",
      `<button ${left} data-do="year-${j + 2026}">${j + 2026}</button>`,
    );
}
import { createLab } from "./lab.js";
const decision = createLab({
  get: () => ({ s, o: options, projection, name: optionName() }),
  update: (mod, t = year) => {
    cancelOpt();
    options = { ...options, ...mod };
    year = t;
    recalc();
  },
  locate: (layer, id, t = year) => {
    if (t !== year) setYear(t);
    setLayer(layer);
    show("layers");
    if (id !== undefined) {
      let x = (id % 80) * 250 - 9875,
        z = Math.floor(id / 80) * 250 - 9875;
      targetCell = [x, z];
      world.view("Map", x, z);
      notice("Centred on study cell " + id + " · " + latlon(x, z));
    } else if ([18, 19, 20, 21].includes(layer)) world.view("Map");
  },
  exportFile,
});
function drawerStatus() {
  const el = $("mobileInspector"),
    open = $("panel").classList.contains("open");
  el.title = open ? "Hide inspector" : "Show inspector";
  el.setAttribute("aria-label", el.title);
  el.setAttribute("aria-expanded", String(open));
  html(
    "mobileInspector",
    icon(open ? "panel-right-close" : "panel-right-open"),
  );
}
new MutationObserver(drawerStatus).observe($("panel"), {
  attributeFilter: ["class"],
});
const divider = $("divider");
let portion = 50;
function splitAt(percent) {
  portion = clamp(Math.round(percent), 22, 78);
  $("split").style.setProperty("--cut", portion + "%");
  divider.setAttribute("aria-valuenow", portion);
  world.splitAt(portion / 100);
}
function resizeSplit(e) {
  const rect = $("map").getBoundingClientRect();
  splitAt(((e.clientX - rect.left) * 100) / rect.width);
}
divider.onpointerdown = (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  divider.focus({ preventScroll: true });
  divider.setPointerCapture(e.pointerId);
};
divider.onpointermove = (e) => {
  if (divider.hasPointerCapture(e.pointerId)) resizeSplit(e);
};
divider.ondblclick = () => splitAt(50);
divider.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight", "Home", "End", "Enter"].includes(e.key)) {
    e.preventDefault();
    splitAt(
      e.key === "Home"
        ? 22
        : e.key === "End"
          ? 78
          : e.key === "Enter"
            ? 50
            : portion + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1),
    );
  }
};
const tip = $("pointTip");
let lastLine = null;
function clearPoint() {
  tip.hidden = true;
  lastLine?.setAttribute("opacity", "0");
  lastLine = null;
}
$("panel").addEventListener("pointermove", (e) => {
  const svg = e.target.closest("svg[data-chart]");
  if (!svg) {
    clearPoint();
    return;
  }
  const i = +svg.dataset.chart;
  const [name, , , key, unit] = metrics[i];
  const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  );
  const w = svg.viewBox.baseVal.width,
    g = w === 80 ? 3 : 7;
  const j = clamp(Math.round(((pos.x - g) * 24) / (w - 2 * g)), 0, 24);
  const val = (hist) => {
    const n = hist[j][key];
    const amount =
      unit === "%"
        ? (100 * n).toFixed(1)
        : [0, 2, 8, 7].includes(i)
          ? fmt(n)
          : dec(n);
    return (
      amount + (unit === "%" || unit === "°C" ? unit : unit ? " " + unit : "")
    );
  };
  const line = svg.querySelector(".cursorLine");
  if (lastLine !== line) clearPoint();
  lastLine = line;
  for (const a of ["x1", "x2"])
    line.setAttribute(a, g + ((w - 2 * g) * j) / 24);
  line.setAttribute("opacity", ".7");
  tip.textContent =
    2026 +
    j +
    " · " +
    name +
    "   " +
    (svg.dataset.lines === "2"
      ? "A " +
        val(projection.history) +
        "   B " +
        val(cachedAlternative.data.history)
      : val(projection.history));
  tip.hidden = false;
  tip.style.left =
    clamp(
      e.clientX - tip.offsetWidth / 2,
      8,
      innerWidth - tip.offsetWidth - 8,
    ) + "px";
  tip.style.top = Math.max(5, e.clientY - tip.offsetHeight - 15) + "px";
});
$("panel").addEventListener("pointerleave", clearPoint);
$("panel").addEventListener("scroll", clearPoint);
for (const b of document.querySelectorAll("button[title]"))
  if (!b.textContent.trim()) b.setAttribute("aria-label", b.title);

new ResizeObserver(() => world.resize()).observe($("map"));
setLayer(0);
play(false);
recalc();
let now = performance.now(),
  timer = 0;
function frame(t) {
  let dt = Math.max(0.001, Math.min((t - now) / 1000, 1));
  now = t;
  if (playing) {
    timer += dt * speed;
    if (timer >= 1.45) {
      timer %= 1.45;
      setYear(year + 1);
    }
  } else timer = 0;
  let a = world.render(dt, s, other);
  updatePins();
  const marker = $("selection");
  let selectionVisible = false;
  if (page === "inspect" && !compare && !["Street"].includes(world.mode)) {
    const x = building?.x ?? anchor?.[1],
      z = building?.z ?? anchor?.[2];
    if (Number.isFinite(x) && Number.isFinite(z)) {
      const [u, v, d] = world.project(
        x,
        (building?.y ?? ground(x, z)) +
          (building?.h || 2) +
          Math.max(0, (s.build - (building?.id ?? 1)) * (building?.rate || 0)),
        z,
      );
      if (d > -1 && d < 1) {
        selectionVisible = true;
        marker.style.left = u + "px";
        marker.style.top = v + "px";
      }
    }
  }
  if (marker.hidden === selectionVisible) marker.hidden = !selectionVisible;
  const focusMark = $("focusMark");
  if (targetCell && !compare && world.mode === "Map" && layer) {
    let [x, z] = targetCell,
      [u, v] = world.project(x, ground(x, z), z),
      [u2] = world.project(x + 250, ground(x, z), z);
    focusMark.hidden = false;
    focusMark.style.width = focusMark.style.height = Math.abs(u2 - u) + "px";
    focusMark.style.left = u + "px";
    focusMark.style.top = v + "px";
  } else if (!focusMark.hidden) focusMark.hidden = true;
  $("labels").classList.toggle("on", labels);
  $("compass").lastElementChild.style.transform =
    "rotate(" + world.angle + "rad)";
  if ($("mode").textContent !== world.mode) html("mode", world.mode);
  $("stats").style.display = stats ? "block" : "none";
  if (stats)
    html(
      "stats",
      `${a.fps.toFixed(1)} FPS · ${(dt * 1000).toFixed(1)} ms · ${a.calls} calls<br>${fmt(a.tris)} triangles · ${a.active} active tiles<br>Simulation ${s.ms.toFixed(1)} ms`,
    );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
