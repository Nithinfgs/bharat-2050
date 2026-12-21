import {
  run,
  storm,
  policies,
  cells,
  baseline,
  scale,
  clamp,
} from "./engine.mjs";
export function errors(rows) {
  if (!rows.length) throw Error("No comparison years");
  const d = rows.map((r) => r.pred - r.pop);
  const mean = (a) => a.reduce((s, n) => s + n, 0) / a.length;
  return {
    n: d.length,
    mae: mean(d.map(Math.abs)),
    rmse: Math.sqrt(mean(d.map((x) => x * x))),
    bias: mean(d),
  };
}
export function hindcast(data, rate = 0.018, split = 3) {
  if (
    split < 2 ||
    split >= data.length ||
    data.some((x, i) => !(x.pop > 0) || (i && x.year <= data[i - 1].year))
  )
    throw Error("Check reference data");
  const a = data[0],
    train = data.slice(0, split);
  const fitted = Math.expm1(
    train.reduce((p, x) => p + (x.year - a.year) * Math.log(x.pop / a.pop), 0) /
      train.reduce((p, x) => p + (x.year - a.year) ** 2, 0),
  );
  const prediction = (r) =>
    data.map((x) => ({ ...x, pred: a.pop * (1 + r) ** (x.year - a.year) }));
  let fit = prediction(fitted),
    prior = prediction(rate);
  return {
    fit,
    prior,
    fitted,
    split,
    before: errors(prior.slice(split)),
    after: errors(fit.slice(split)),
  };
}
export function audit(o, s) {
  const sim = run(o, s.year);
  const repeat =
    JSON.stringify(sim.history) === JSON.stringify(s.history) &&
    sim.water.every((v, i) => v === s.water[i]) &&
    sim.field.every((v, i) => v === s.field[i]);
  const v = storm(s.intensity, 36 * s.p[7], 0.18 * s.p[0]);
  const massError =
    Math.abs(v.input - v.loss - v.h.reduce((a, b) => a + b, 0)) * 62500;
  const h = s.history;
  const peak = (k) => Math.max(...h.map((x) => Math.abs(x[k])));
  const checks = [
    ["Storm volume", massError, 0.001, "m³"],
    ["Reserve balance", peak("stockError") * 1e6, 0.001, "m³"],
    ["Grid & battery", peak("energyError"), 1e-6, "MWh"],
    ["Repeat run", repeat ? 0 : 1, 0, "differences"],
  ];
  const partition = s.zones.reduce((p, z) => p + z.pop, 0);
  checks.push(["Rounded population", Math.abs(s.pop - partition), 8, "people"]);
  return checks;
}
export function rng(seed) {
  let v = seed >>> 0;
  return () => {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
    return v / 4294967296;
  };
}
export const measures = [
  ["score", "Resilience", "pts"],
  ["temp", "Heat", "°C"],
  ["delivered", "Water service", "%"],
  ["care", "Care access", "%"],
  ["supply", "Power served", "%"],
  ["emissions", "CO₂e", "kt/yr"],
  ["closed", "Closed links", "links"],
];
const sample = (s) =>
  Object.fromEntries(
    measures.map(([k, , unit]) => [k, s[k] * (unit === "%" ? 100 : 1)]),
  );
export const drivers = [
  "Growth",
  "Warming",
  "Inflow",
  "Solar yield",
  "Rain intensity",
];
function q(a, p) {
  let b = a.toSorted((x, y) => x - y),
    i = (b.length - 1) * p,
    j = Math.floor(i);
  return b[j] + (i - j) * (b[Math.ceil(i)] - b[j]);
}
const band = (a) => [0.05, 0.5, 0.95].map((p) => q(a, p));
function corr(x, y) {
  let a = x.reduce((u, v) => u + v) / x.length,
    b = y.reduce((u, v) => u + v) / x.length;
  let s = 0,
    t = 0,
    w = 0;
  x.forEach((n, i) => {
    s += (n - a) * (y[i] - b);
    t += (n - a) ** 2;
    w += (y[i] - b) ** 2;
  });
  return t * w > 1e-16 ? s / Math.sqrt(t * w) : null;
}
export function ensemble(o, other, seed, n = 200, progress = () => {}) {
  const rows = [],
    prng = rng(seed),
    stress = o.sc === 2;
  for (let i = 0; i < n; i++) {
    const z = drivers.map(() => prng() * 2 - 1);
    const params = {
      rate: Math.max(
        0,
        (o.params?.rate ?? (stress ? 0.022 : 0.018)) + 0.004 * z[0],
      ),
      warming: (stress ? 0.115 : 0.052) + 0.03 * z[1],
      inflow: 1 + 0.18 * z[2],
      sun: 1 + 0.15 * z[3],
      stormFactor: 1 + 0.25 * z[4],
    };
    const selected = sample(run({ ...o, params }, 2050, true)),
      reference = sample(run({ ...other, params }, 2050, true));
    rows.push({ params, selected, reference });
    if (i % 4 === 0) progress(i / n);
  }
  const bands = measures.map(([k]) => ({
    range: band(rows.map((r) => r.selected[k])),
    reference: band(rows.map((r) => r.reference[k])),
    delta: band(rows.map((r) => r.selected[k] - r.reference[k])),
  }));
  const effects = Object.keys(rows[0].params)
    .map((k, i) => ({
      name: drivers[i],
      r: corr(
        rows.map((r) => r.params[k]),
        rows.map((r) => r.selected.score),
      ),
    }))
    .sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  return { rows, bands, effects, seed, n, options: o, reference: other };
}
export function dominates(a, b) {
  let better = false;
  for (let k of ["cost", "emissions", "temp", "score", "delivered", "care"]) {
    const d =
      (a[k] - b[k]) *
      (k === "cost" || k === "emissions" || k === "temp" ? -1 : 1);
    if (d < -1e-8) return false;
    if (d > 1e-8) better = true;
  }
  return better;
}
export function search(o, budget = 100, progress = () => {}) {
  let all = [],
    front = [];
  const years = [2027, 2031, 2037, 2043, 2049];
  for (let year of years) {
    for (let mask = 0; mask < 512; mask++) {
      if (!mask && year !== 2027) continue;
      let plan = {},
        cost = 0;
      for (let i = 0; i < 9; i++)
        if ((mask >> i) & 1) {
          plan[i] = year;
          cost += policies[i][1];
        }
      if (cost > budget) continue;
      const s = run({ ...o, plan }, 2050, true);
      const a = {
        ...sample(s),
        cost,
        year,
        mask,
        plan,
        operations: s.operations,
      };
      all.push(a);
      if (!front.some((b) => dominates(b, a))) {
        front = front.filter((b) => !dominates(a, b));
        front.push(a);
      }
      if (mask % 16 === 0) progress((years.indexOf(year) * 512 + mask) / 2560);
    }
  }
  const chosen = new Set(front);
  for (const a of all) a.front = chosen.has(a);
  return {
    all,
    front,
    budget,
    options: o,
    current: sample(run(o, 2050, true)),
  };
}
export const preferenceWeights = [
  [25, 20, 20, 20, 10, 5],
  [10, 40, 20, 20, 5, 5],
  [15, 10, 40, 20, 10, 5],
  [15, 10, 10, 40, 15, 10],
  [15, 10, 10, 10, 15, 40],
];
export function rank(result, goal, minCare = 0) {
  const keys = ["score", "temp", "delivered", "care", "emissions", "cost"];
  const weights = preferenceWeights[goal];
  const span = keys.map((k) => {
    const vals = result.all.map((a) => a[k]);
    return [Math.min(...vals), Math.max(...vals)];
  });
  return result.front
    .filter((a) => a.care + 1e-8 >= minCare)
    .map((a) => {
      let value = 0,
        parts = [];
      keys.forEach((k, i) => {
        const [lo, hi] = span[i];
        if (hi - lo < 1e-8) return;
        parts[i] =
          (weights[i] *
            (["temp", "cost", "emissions"].includes(k)
              ? hi - a[k]
              : a[k] - lo)) /
          (hi - lo);
        value += parts[i];
      });
      return { ...a, value, parts };
    })
    .sort((a, b) => b.value - a.value || a.cost - b.cost || a.year - b.year);
}
