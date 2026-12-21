export const seed = 205026,
  clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x));
export const policies = [
  ["Urban forestry", 15, "Plant street trees and green roofs."],
  ["Solar installation", 22, "Expand rooftop solar and battery capacity."],
  ["Public transport", 20, "Add frequent buses on mapped arterial roads."],
  ["Hospitals", 20, "Increase beds and local care access."],
  ["Schools", 12, "Increase local education access."],
  ["Water conservation", 12, "Cut household demand by 16%."],
  ["Rainwater harvesting", 13, "Capture runoff for the regional reserve."],
  ["Drainage upgrades", 16, "Add 36 mm/h of storm drainage."],
  ["Rural connections", 10, "Increase road capacity and rural access."],
];
export const scenarios = [
  "Business as Usual",
  "Sustainable Development",
  "Resource Stress",
];
export const sustainable = [0, 1, 2, 5, 6, 7];
import geo from "./stats.json" with { type: "json" };
export const N = 80,
  step = 250,
  index = (x, z) =>
    clamp(Math.floor(x / step) + 40, 0, 79) +
    80 * clamp(Math.floor(z / step) + 40, 0, 79);
export const landmarks = geo.land,
  facilities = geo.fac;
export const districts = Object.entries(geo.points).map(([name, [x, z]]) => [
  name,
  "Approximate catchment",
  x,
  z,
  0,
  0,
  0,
]);
export function district(x, z) {
  let d = Infinity,
    k = 0;
  districts.forEach(([, , a, b], i) => {
    let l = (x - a) ** 2 + (z - b) ** 2;
    if (l < d) {
      d = l;
      k = i;
    }
  });
  return k;
}
export const baseline = geo.grid.reduce((a, b) => a + b[0], 0),
  scale = baseline / 184000;
export const cells = geo.grid.map(([pop, tree, built, wet, ndvi, y], i) => {
  let x = (i % N) * 250 - 9875,
    z = Math.floor(i / N) * 250 - 9875,
    d = district(x, z);
  let distances = facilities.map((a) => {
    let m = Infinity;
    for (let [u, v] of a) m = Math.min(m, (u - x) ** 2 + (v - z) ** 2);
    return Math.sqrt(m);
  });
  let c = districts[d];
  c[4] += built;
  c[5] += tree;
  c[6] += pop;
  c[7] = (c[7] || 0) + 1;
  c[8] = (c[8] || 0) + wet;
  return {
    x,
    z,
    d,
    y,
    wet,
    lake: wet > 0.5,
    pop,
    tree,
    built,
    ndvi,
    distances,
    links: [],
    id: i,
    nb: [i - 1, i + 1, i - N, i + N].filter(
      (j) => j >= 0 && j < N * N && Math.abs((j % N) - (i % N)) < 2,
    ),
  };
});
for (let c of districts) {
  c[4] /= c[7];
  c[5] /= c[7];
  c[6] *= 100 / baseline;
  c[8] /= c[7];
}
export const nodes = cells,
  edges = geo.links.map(([a, b, speedLimit], id) => {
    let e = {
      a,
      b,
      id,
      speedLimit,
      lengthMeters: Math.hypot(
        cells[a].x - cells[b].x,
        cells[a].z - cells[b].z,
      ),
      capacity: speedLimit * 30,
      indices: [a, b],
    };
    cells[a].links.push(e);
    cells[b].links.push(e);
    return e;
  });
export const nearest = (x, z) =>
  nodes.reduce((a, b) =>
    b.links.length &&
    (!a.links.length || distance(b, { x, z }) < distance(a, { x, z }))
      ? b
      : a,
  ).id;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const travel = (e, r) =>
  r.isAvailable
    ? (((e.lengthMeters * 3.6) / e.speedLimit) * (1 + r.congestion)) /
      r.accessibility
    : Infinity;
// Multi-source shortest paths on the aggregated road grid.
const origins = facilities.map((group) => [
  ...new Set(group.map(([x, z]) => nearest(x, z))),
]);
function accessTimes(roads, k) {
  let cost = new Float64Array(cells.length).fill(Infinity),
    q = origins[k].slice();
  for (let a of q) cost[a] = 0;
  for (let i = 0; i < q.length; i++) {
    let a = q[i];
    for (let e of cells[a].links) {
      let b = e.a === a ? e.b : e.a,
        v = cost[a] + travel(e, roads[e.id]);
      if (v < cost[b]) {
        cost[b] = v;
        q.push(b);
      }
    }
  }
  return cost;
}
export function storm(rain, drain, trees) {
  let h = new Float64Array(cells.length),
    diff = h.slice(),
    input = 0,
    loss = 0;
  for (let k = 0; k < 24; k++) {
    diff.fill(0);
    for (let i = 0; i < h.length; i++) {
      let c = cells[i];
      if (c.lake) continue;
      let v = rain / 12000,
        drop = Math.min(h[i] + v, (8 + drain + 30 * (c.tree + trees)) / 12000);
      h[i] += v - drop;
      input += v;
      loss += drop;
    }
    for (let i = 0; i < h.length; i++) {
      let c = cells[i];
      if (c.lake || h[i] <= 0) continue;
      for (let j of c.nb) {
        let flow = Math.min(
          0.22 * h[i],
          0.09 * Math.max(0, c.y + h[i] - cells[j].y - h[j]),
        );
        diff[i] -= flow;
        if (cells[j].lake) loss += flow;
        else diff[j] += flow;
      }
    }
    for (let i = 0; i < h.length; i++) h[i] += diff[i];
  }
  return { h, input, loss };
}
export function route(roads, from, to) {
  let open = new Set([from]),
    g = { [from]: 0 },
    f = { [from]: 0 },
    prev = {};
  while (open.size) {
    let a;
    for (let i of open) if (a == null || f[i] < f[a]) a = i;
    if (a === to) {
      let path = [a];
      while (a !== from) path.unshift((a = prev[a]));
      return { path, cost: g[to] };
    }
    open.delete(a);
    for (let e of nodes[a].links) {
      let r = roads[e.id];
      if (!r.isAvailable) continue;
      let b = e.a === a ? e.b : e.a,
        v =
          g[a] +
          (((e.lengthMeters * 3.6) / e.speedLimit) * (1 + r.congestion)) /
            r.accessibility;
      if (v < (g[b] ?? Infinity)) {
        prev[b] = a;
        g[b] = v;
        f[b] = v + (distance(nodes[b], nodes[to]) * 3.6) / 55;
        open.add(b);
      }
    }
  }
  return { path: [], cost: Infinity };
}
export function sir(pop, beds) {
  let i = pop * 0.001,
    s = pop - i,
    r = 0,
    peak = i;
  for (let t = 0; t < 120; t++) {
    let n = (0.19 * s * i) / pop,
      rec = 0.125 * i;
    s -= n;
    i += n - rec;
    r += rec;
    peak = Math.max(i, peak);
  }
  return { peak, patients: Math.ceil(0.035 * peak), beds, s, i, r };
}
// Cell fields drive both the map and the weighted annual summaries.
export function cellFields(
  c,
  year,
  stress,
  storage,
  health,
  build,
  p,
  builtMap,
  warming,
) {
  let trees = clamp(
    (c.tree + p[0] * 0.18 * (1 - c.wet - c.tree) - 0.055 * build * c.built) *
      health,
  );
  const urban = builtMap?.[c.id] ?? c.built;
  let temp =
    31.8 +
    (year - 2026) * (warming ?? (stress ? 0.115 : 0.052)) +
    4.45 * urban +
    1.2 * (1 - trees) -
    4.7 * trees -
    2.7 * c.wet * storage -
    0.64 * storage;
  return { trees, urban, temp, usage: 3.25 + 0.245 * Math.max(0, temp - 31) };
}
// Fractional cellular automaton, synchronous von Neumann neighbours.
// Keep the annual trajectories only for recent parameter combinations.
const growthPaths = new Map(),
  climateMemo = new Map();
function urbanSeries(rate, transit) {
  const k = rate + "|" + transit;
  if (growthPaths.has(k)) return growthPaths.get(k);
  let maps = [Float32Array.from(cells, (c) => c.built)];
  for (let i = 1; i <= 24; i++) {
    const last = maps[i - 1],
      next = last.slice(),
      compact = transit ? clamp((2027 + i - transit) / 4) : 0;
    for (const c of cells) {
      let n = 0;
      for (let j of c.nb) n += last[j];
      const b = last[c.id],
        free = Math.max(0, 1 - b - c.wet - c.tree);
      const near = n / c.nb.length;
      next[c.id] =
        b +
        Math.min(
          free,
          free *
            rate *
            1.7 *
            (0.58 * b + 0.42 * near) *
            (0.45 + 0.55 * clamp(c.links.length / 3)) *
            (1 - 0.36 * compact),
        );
    }
    maps.push(next);
  }
  if (growthPaths.size >= 10)
    growthPaths.delete(growthPaths.keys().next().value);
  growthPaths.set(k, maps);
  return maps;
}
export function cascade(wet, blocked, solar, on = true) {
  // Share of service lost in one storm event. No local utility topology assumed.
  const electric = on
    ? clamp((0.48 * wet + 0.22 * blocked) * (1 - 0.32 * solar))
    : 0;
  const transit = on ? clamp(blocked + (1 - blocked) * 0.3 * electric) : 0;
  const pumps = on ? clamp(0.63 * electric + 0.14 * transit) : 0;
  return {
    electric,
    transit,
    pumps,
    careLoss: on ? clamp(0.25 * electric + 0.2 * pumps) : 0,
  };
}
let cache = new Map(),
  accessCache = new Map();
export function run(o, year, finalOnly = false) {
  let start = performance.now(),
    stress = o.sc === 2,
    years = year - 2026;
  const {
    rate = stress ? 0.022 : 0.018,
    warming = stress ? 0.115 : 0.052,
    inflow = 1,
    sun = 1,
    stormFactor = 1,
  } = o.params || {};
  const landSeries = urbanSeries(rate, o.plan[2]);
  let wasteRemaining = 6e6,
    wasteOverflow = 0,
    aquifer = 120,
    operations = 0;
  const level = (i, t) => (o.plan[i] ? clamp((t - o.plan[i] + 1) / 4) : 0);
  let pop = baseline,
    storage = 0.74,
    battery = 22 * scale,
    health = 1,
    history = [],
    result;
  for (let t = 2026; t <= year; t++) {
    let y = t - 2026,
      p = policies.map((_, i) => level(i, t));
    if (y) pop *= 1 + rate;
    let demand = ((pop * 0.115 * 365) / 1e6) * (1 - 0.16 * p[5]),
      rain = 1 - (stress ? 0.019 : 0.004) * y + 0.065 * Math.sin(y * 1.4);
    const incoming = y ? (9.4 + 1.6 * p[6]) * rain * inflow * scale : 0,
      withdrawn = y ? demand + (0.8 + storage * 1.35) * scale : 0;
    const previous = storage * 15 * scale,
      raw = previous + incoming - withdrawn;
    storage = clamp(raw / (15 * scale), 0.015, 1);
    const spill = Math.max(0, raw - 15 * scale),
      shortfall = Math.max(0, 0.015 * 15 * scale - raw);
    const stockError =
      previous +
      incoming -
      withdrawn +
      shortfall -
      spill -
      storage * 15 * scale;
    const recharge = (11 + 5 * p[6] + 2 * p[0]) * rain * inflow,
      pump = 0.14 * demand + 0.2 * shortfall;
    if (y) aquifer = clamp(aquifer + recharge - pump, 0, 200);
    const waste = (pop * 0.48 * 365) / 1000,
      disposal = waste * 0.65;
    if (y) {
      wasteOverflow += Math.max(0, disposal - wasteRemaining);
      wasteRemaining = Math.max(0, wasteRemaining - disposal);
    }
    let capital = 0;
    for (let i = 0; i < 9; i++) capital += policies[i][1] * p[i];
    if (y) operations += capital * 0.035;
    health += 0.22 * (clamp(storage * 2.2, 0.32, 1) - health);
    let growth = pop / baseline - 1,
      build = clamp(growth * 1.43 + 0.13 * p[2]),
      green = p[0] * 0.18;
    let temp = 0,
      cover = 0,
      power = 180 * scale;
    const builtMap = landSeries[y];
    let zones;
    const cmKey =
      finalOnly && t !== year
        ? [t, rate, warming, o.plan[2], storage, health, p[0]].join()
        : null;
    if (cmKey && climateMemo.has(cmKey)) {
      [temp, cover, power] = climateMemo.get(cmKey);
    } else {
      zones = districts.map(([name, type, x, z, d, b, w]) => ({
        name,
        type,
        x,
        z,
        trees: 0,
        heat: 0,
        density: 0,
        pop: Math.round((pop * w) / 100),
        water: 0,
        access: 0,
        care: 0,
      }));
      for (let c of cells) {
        let v = cellFields(
          c,
          t,
          stress,
          storage,
          health,
          build,
          p,
          builtMap,
          warming,
        );
        let weight = c.pop / baseline,
          z = zones[c.d],
          d = districts[c.d];
        temp += weight * v.temp;
        power += (weight * pop * v.usage) / 1000;
        cover += v.trees / cells.length;
        z.heat += ((weight * 100) / d[6]) * v.temp;
        z.trees += v.trees / d[7];
        z.density += v.urban / d[7];
        z.water += clamp(storage + 0.12 - 0.16 * v.urban) / d[7];
      }

      if (cmKey) {
        if (climateMemo.size > 8000) climateMemo.clear();
        climateMemo.set(cmKey, [temp, cover, power]);
      }
    }
    let area = (140000 + 710000 * p[1] + 3500 * y) * scale,
      solar = (area * 0.205 * 5.2 * sun) / 1000,
      grid = scale * (815 + 4 * y) * (1 - (stress ? 0.009 : 0) * y);
    let net = grid + solar - power,
      dispatch = Math.min(battery, Math.max(0, -net));
    const before = battery;
    battery = clamp(battery + net, 0, scale * (60 + 120 * p[1]));
    let supply = clamp((grid + solar + dispatch) / power);
    const curtailed = Math.max(0, net - (battery - before)),
      unmet = Math.max(0, power - grid - solar - dispatch);
    const energyError =
      grid + solar + before - (power - unmet) - battery - curtailed;
    if (finalOnly && t !== year) continue;
    let beds = Math.round((382 + 275 * p[3] + 3 * y) * scale),
      outbreak = sir(pop, beds);
    let intensity = (o.rain + (stress ? y * 2 : 0)) * stormFactor,
      key = [intensity, p[7], green].join();
    if (!cache.has(key)) {
      if (cache.size > 150) cache.clear();
      cache.set(key, storm(intensity, p[7] * 36, green).h);
    }
    let water = cache.get(key),
      closed = 0,
      ak = [key, y, rate, p[8], p[2], o.signals].join();
    if (!accessCache.has(ak)) {
      if (accessCache.size > 36) accessCache.clear();
      const roads = edges.map((e) => {
        let floodDepth = Math.max(water[e.a], water[e.b]);
        let local = (cells[e.a].pop + cells[e.b].pop) / 900;
        const volume =
          (0.2 + local) * 450 * (pop / baseline) * (1 - 0.48 * p[2]);
        const pressure = volume / (e.capacity * (1 + 0.35 * p[8]));
        const green =
          o.signals &&
          Math.max(cells[e.a].links.length, cells[e.b].links.length) >= 3
            ? clamp(0.4 + 0.16 * pressure, 0.4, 0.68)
            : 0.5;
        return {
          green,
          floodDepth,
          isAvailable: floodDepth < 0.24,
          accessibility: clamp(1 - floodDepth * 2, 0.25, 1),
          congestion: (pressure * 0.5) / green,
        };
      });
      let et = [0, 1, 2].map((k) => accessTimes(roads, k));
      accessCache.set(ak, { roads, et });
    }
    let { roads, et } = accessCache.get(ak);
    for (let r of roads) if (!r.isAvailable) closed++;
    let wet = 0;
    for (let c of cells)
      wet += (c.pop / baseline) * clamp((water[c.id] - 0.08) / 0.42);
    const failed = cascade(
      wet,
      closed / edges.length,
      p[1],
      o.cascade !== false,
    );
    const normalSupply = supply;
    supply *= 1 - failed.electric;
    const delivered = storage * (1 - failed.pumps);
    const eventUnserved = (normalSupply - supply) * power;
    let access = 0,
      care = 0,
      field = new Float32Array(cells.length * 4);
    for (let c of cells) {
      let i = c.id,
        d = zones[c.d],
        weight = c.pop / baseline;
      let service = (k, boost) =>
        clamp(
          Math.exp(
            -et[k][i] / [480, 540, 360][k] -
              c.distances[k] / [1800, 1500, 720][k],
          ) +
            boost * (water[i] < 0.24 ? 1 : 0.1),
        );
      let clinic =
          clamp(beds / outbreak.patients) *
          service(0, 0.2 * p[3]) *
          (1 - failed.careLoss),
        school = service(1, 0.14 * p[4]),
        bus = service(2, 0.25 * p[2]) * (1 - failed.transit);
      let a = clamp(
        0.4 * clinic + 0.35 * school + 0.25 * bus + p[8] * (1 - c.built) * 0.19,
      );
      let vol = 0;
      for (let e of c.links)
        vol += roads[e.id].isAvailable ? clamp(roads[e.id].congestion) : 1;
      field[i * 4] = clinic;
      field[i * 4 + 1] = a;
      field[i * 4 + 2] = bus;
      field[i * 4 + 3] = vol / Math.max(c.links.length, 1);
      care += clinic * weight;
      access += a * weight;
      d.care += (clinic * weight * 100) / districts[c.d][6];
      d.access += (a * weight * 100) / districts[c.d][6];
      d.power = clamp(supply * (1 - 0.07 * d.density * (1 - supply)));
    }
    for (let z of zones) z.water *= 1 - failed.pumps;
    const gridCO2 = Math.min(grid, Math.max(0, power - solar)) * 365 * 0.65;
    const travelCO2 = (pop * 7 * 365 * 0.105 * (1 - 0.42 * p[2])) / 1000;
    const constructionCO2 = y ? ((pop * rate) / (1 + rate)) * 17 * 0.32 : 0;
    const emissions = (gridCO2 + travelCO2 + constructionCO2) / 1000;
    let score =
      100 *
      (0.22 * delivered +
        0.2 * supply +
        0.18 * clamp((42 - temp) / 10) +
        0.2 * access +
        0.1 * clamp(cover * 2) +
        0.1 * (1 - closed / edges.length));
    result = {
      year: t,
      rate,
      warming,
      capital,
      operations,
      waste,
      wasteRemaining,
      wasteOverflow,
      aquifer,
      recharge,
      pump,
      gridCO2,
      travelCO2,
      constructionCO2,
      emissions,
      stockError,
      spill,
      shortfall,
      energyError,
      curtailed,
      unmet,
      normalSupply,
      eventUnserved,
      wet,
      gridLoss: failed.electric,
      transitLoss: failed.transit,
      pumpLoss: failed.pumps,
      careLoss: failed.careLoss,
      delivered,
      pop: Math.round(pop),
      storage,
      health,
      agriculture: clamp(storage * 1.42),
      demand,
      temp,
      cover,
      power,
      solar,
      grid,
      area,
      supply,
      battery,
      beds,
      outbreak,
      care,
      access,
      score,
      closed,
      intensity,
    };
    history.push({ ...result });
    Object.assign(result, {
      p,
      build,
      zones,
      builtMap,
      travelTimes: et[0],
      signals: !!o.signals,
      field,
      stress,
      roads,
      water,
      level: 12 * Math.sqrt(storage) - 12,
    });
  }
  return { ...result, history, ms: performance.now() - start };
}
