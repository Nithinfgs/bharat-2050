import {
  cells,
  edges,
  baseline,
  clamp,
  cellFields,
  districts,
} from "./engine.mjs";
import form from "./form.json" with { type: "json" };
import { rng } from "./research.mjs";
const cache = new WeakMap();
export function clusters(mask) {
  const tags = new Uint16Array(cells.length),
    groups = [];
  for (const c of cells) {
    if (tags[c.id] || !mask[c.id]) continue;
    let q = [c.id],
      id = groups.length + 1;
    tags[c.id] = id;
    for (let i = 0; i < q.length; i++)
      for (let j of cells[q[i]].nb) {
        if (!tags[j] && mask[j]) {
          tags[j] = id;
          q.push(j);
        }
      }
    groups.push(q);
  }
  return groups.sort((a, b) => b.length - a.length);
}
// Finite-volume donor-cell flux, zero incoming background at open edges.
export function spatial(s) {
  if (cache.has(s)) return cache.get(s);
  const n = cells.length,
    arr = () => new Float64Array(n);
  let wind = arr(),
    u = arr(),
    v = arr(),
    source = arr(),
    pm = arr(),
    next = arr(),
    tree = arr(),
    heat = arr(),
    risk = arr(),
    iso = arr(),
    gap = arr();
  let connected = 0,
    totalSource = 0,
    loss = 0,
    out = 0,
    travel10 = 0,
    noRoute = 0;
  for (const c of cells) {
    const i = c.id,
      [ax, az, industry] = form[i],
      built = s.builtMap[i];
    const f = cellFields(
      c,
      s.year,
      s.stress,
      s.storage,
      s.health,
      s.build,
      s.p,
      s.builtMap,
      s.warming,
    );
    tree[i] = f.trees;
    heat[i] = f.temp;
    const rough = 0.45 * f.trees + Math.max(0, built - c.built);
    u[i] = 3.2 / (1 + 2 * ax + rough);
    v[i] = -0.95 / (1 + 2 * az + rough);
    wind[i] = Math.hypot(u[i], v[i]);
    const road =
      ((c.links.length *
        0.045 *
        (1 + s.field[4 * i + 3]) *
        (1 - 0.42 * s.p[2]) *
        s.pop) /
        baseline) *
      (s.water[i] >= 0.24 ? 0 : 1);
    const mass = road + 0.19 * industry;
    totalSource += mass;
    source[i] = (mass * 1e9) / (86400 * 62500 * 65);
    const time = s.travelTimes[i] / 60;
    iso[i] = Number.isFinite(time) ? time : Infinity;
    if (time <= 10) travel10 += c.pop / baseline;
    if (!Number.isFinite(time)) noRoute += c.pop / baseline;
    gap[i] = 100 * (1 - s.field[i * 4 + 1]);
  }
  // 60 x 20 s with 10 m²/s horizontal diffusivity. Fluxes use the donor cell velocity.
  for (let t = 0; t < 60; t++) {
    next.fill(0);
    for (let i = 0; i < n; i++) {
      const a = pm[i],
        x = u[i] * 0.08,
        z = -v[i] * 0.08,
        d = 0.0032,
        sink = 0.004 + 0.004 * tree[i];
      next[i] += 20 * source[i] + a * (1 - x - z - 4 * d - sink);
      loss += a * sink;
      if (i % 80 < 79) next[i + 1] += a * (x + d);
      else out += a * (x + d);
      if (i % 80 > 0) next[i - 1] += a * d;
      else out += a * d;
      if (i >= 80) next[i - 80] += a * (z + d);
      else out += a * (z + d);
      if (i < n - 80) next[i + 80] += a * d;
      else out += a * d;
    }
    [pm, next] = [next, pm];
  }
  let exposure = 0,
    habitat = clusters(tree.map((x) => (x >= 0.3 ? 1 : 0)));
  const greenCount = habitat.reduce((a, g) => a + g.length, 0);
  connected = greenCount ? habitat[0].length / greenCount : 0;
  for (let c of cells) {
    const i = c.id;
    exposure += (pm[i] * c.pop) / baseline;
    risk[i] =
      100 *
      (0.28 * clamp((heat[i] - 30) / 10) +
        0.24 * clamp(s.water[i] / 0.3) +
        0.23 * clamp(pm[i] / 2) +
        (0.25 * gap[i]) / 100);
  }
  const hot = clusters(risk.map((x) => (x >= 55 ? 1 : 0)));
  const highest = hot.slice(0, 5).map((group) => {
    let id = group.reduce((a, b) => (risk[a] > risk[b] ? a : b));
    return {
      id,
      area: group.length * 0.0625,
      name: districts[cells[id].d][0],
      score: risk[id],
    };
  });
  const massError =
    (totalSource * 1200) / 86400 -
    ((pm.reduce((a, b) => a + b, 0) + loss + out) * 62500 * 65) / 1e9;
  const result = {
    wind,
    u,
    v,
    pm,
    iso,
    gap,
    risk,
    tree,
    heat,
    highest,
    totalSource,
    exposure,
    massError,
    travel10,
    noRoute,
    connected,
    patches: habitat.length,
  };
  cache.set(s, result);
  return result;
}
export function agents(s, count = 1200) {
  // One synthetic trip request per household. Movement follows the least-time care field.
  const random = rng(205026),
    cdf = [],
    people = [];
  let total = 0,
    arrived = 0,
    stranded = 0,
    byBus = 0;
  for (let c of cells) cdf.push((total += c.pop));
  for (let i = 0; i < count; i++) {
    let z = random() * total,
      lo = 0,
      hi = cdf.length - 1;
    while (lo < hi) {
      let mid = (lo + hi) >> 1;
      if (cdf[mid] < z) lo = mid + 1;
      else hi = mid;
    }
    let bus = random() < 0.7 * s.field[lo * 4 + 2];
    if (bus) byBus++;
    people.push({ id: lo, bus, until: bus ? Math.round(random() * 8) : 0 });
  }
  let occupied = new Float32Array(edges.length),
    flow = new Float32Array(edges.length);
  let ticks = 0;
  for (let minute = 0; minute <= 30; minute++) {
    occupied.fill(0);
    for (let h of people)
      if (!h.done && h.until > minute && h.link !== undefined)
        occupied[h.link] += h.bus ? 0.1 : 1;
    for (let h of people) {
      if (h.done || h.until > minute) continue;
      let t = s.travelTimes[h.id],
        chosen = null,
        cost = Infinity,
        target;
      if (!Number.isFinite(t)) {
        stranded++;
        h.done = true;
        continue;
      }
      if (t === 0) {
        arrived++;
        h.done = true;
        ticks += minute;
        continue;
      }
      for (let e of cells[h.id].links) {
        let r = s.roads[e.id],
          j = e.a === h.id ? e.b : e.a;
        if (!r.isAvailable || s.travelTimes[j] >= t) continue;
        const sec =
          ((((e.lengthMeters * 3.6) / e.speedLimit) *
            (1 + r.congestion + (occupied[e.id] * 60) / e.capacity)) /
            r.accessibility) *
          (h.bus ? 1.15 : 1);
        if (sec + s.travelTimes[j] < cost) {
          cost = sec + s.travelTimes[j];
          target = j;
          chosen = e;
        }
      }
      if (!chosen) {
        stranded++;
        h.done = true;
        continue;
      }
      h.link = chosen.id;
      h.id = target;
      h.until =
        minute + Math.max(1, Math.ceil((cost - s.travelTimes[target]) / 60));
      occupied[h.link] += h.bus ? 0.1 : 1;
      flow[h.link]++;
    }
  }
  return {
    count,
    arrived,
    stranded,
    byBus,
    inProgress: count - arrived - stranded,
    mean: arrived ? ticks / arrived : null,
    peak: Math.max(...flow),
  };
}
export function priority(s, policy) {
  const a = spatial(s);
  const score = (c) => {
    let i = c.id;
    return (
      [
        clamp((a.heat[i] - 30) / 10) * (1 - a.tree[i]),
        s.builtMap[i] * (1 - s.supply + 0.2),
        s.field[4 * i + 3] * (1 - s.field[4 * i + 2]),
        1 - s.field[4 * i],
        a.gap[i] / 100,
        (1 - s.delivered) * c.built,
        c.built * (1 - c.wet),
        clamp(s.water[i] / 0.24) * Math.min(1, c.links.length / 3),
        ((1 - c.built) * a.gap[i]) / 100,
      ][policy] * Math.sqrt(c.pop)
    );
  };
  let best = cells
    .filter((c) => !c.lake && c.links.length)
    .reduce((a, b) => (score(b) > score(a) ? b : a));
  return score(best) > 0 ? { id: best.id, name: districts[best.d][0] } : null;
}
