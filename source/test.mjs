import assert from "node:assert/strict";
import * as m from "./engine.mjs";
let a = { sc: 0, plan: {}, rain: 20 },
  b = {
    sc: 1,
    plan: Object.fromEntries(m.sustainable.map((i) => [i, 2027])),
    rain: 20,
  };
let x = m.run(a, 2050),
  y = m.run(b, 2050);
assert.deepEqual(x.history[0], y.history[0]);
for (let t = 2026; t <= 2050; t++) {
  let z = m.run(b, t);
  assert.deepEqual(z.history.at(-1), y.history[t - 2026]);
  assert(z.storage >= 0 && z.storage <= 1 && z.score <= 100 && z.score >= 0);
  assert(Math.abs(z.outbreak.s + z.outbreak.i + z.outbreak.r - z.pop) < 1);
  assert(Math.abs(z.solar * 1000 - z.area * 0.205 * 5.2) < 1e-5);
  assert(Math.abs(((z.level + 12) / 12) ** 2 - z.storage) < 1e-6);
}
assert(
  y.solar > x.solar &&
    y.temp < x.temp &&
    y.cover > x.cover &&
    y.score > x.score &&
    y.storage > x.storage &&
    y.supply > x.supply,
);
for (let rain of [0, 50, 100, 200]) {
  let v = m.storm(rain, 0, 0);
  assert(Math.min(...v.h) >= 0);
  assert(Math.abs(v.h.reduce((s, e) => s + e, 0) + v.loss - v.input) < 1e-7);
  let d = m.storm(rain, 36, 0);
  assert(d.h.reduce((s, e) => s + e, 0) <= v.h.reduce((s, e) => s + e, 0));
}
let f = m.run({ ...a, rain: 110 }, 2050),
  g = m.run({ ...a, rain: 110, plan: { 7: 2027 } }, 2050);
console.log("Flood closures", f.closed, g.closed);
assert(g.closed < f.closed && g.access > f.access);
let path = m.route(x.roads, m.nearest(0, 0), m.nearest(1000, 1500));
assert(path.cost > 0 && path.cost < Infinity);
assert(
  !m.route(
    x.roads.map((r) => ({ ...r, isAvailable: false })),
    0,
    200,
  ).path.length,
);
assert(m.run({ ...a, plan: { 3: 2027 } }, 2050).care > x.care);
console.log("Model checks passed");
// Independently re-aggregate the displayed cell fields and test the worker shortcut.
for (const opt of [a, b, { sc: 2, plan: { 0: 2029, 7: 2032 }, rain: 75 }]) {
  const s = m.run(opt, 2050),
    last = m.run(opt, 2050, true);
  assert.equal(last.score, s.score);
  let temp = 0,
    trees = 0,
    energy = 0;
  for (const c of m.cells) {
    const v = m.cellFields(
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
    const people = (c.pop * s.pop) / m.baseline;
    temp += (v.temp * people) / s.pop;
    trees += v.trees / m.cells.length;
    energy += (people * v.usage) / 1000 + (180 * m.scale) / m.cells.length;
  }
  assert(Math.abs(temp - s.temp) < 1e-7);
  assert(Math.abs(trees - s.cover) < 1e-7);
  assert(Math.abs(energy - s.power) < 0.01);
}
console.log("Map aggregation checks passed");
