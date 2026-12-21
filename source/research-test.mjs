import assert from "node:assert/strict";
import { run, cells, cascade, seed } from "./engine.mjs";
import {
  ensemble,
  search,
  rank,
  hindcast,
  errors,
  audit,
  dominates,
} from "./research.mjs";
import { spatial, agents, clusters } from "./spatial.mjs";
import refs from "./history.json" with { type: "json" };
const a = { plan: {}, sc: 0, rain: 110 },
  b = { ...a, plan: { 0: 2027, 7: 2027 } };
const h = hindcast(refs);
assert(h.after.n === 3 && h.after.mae < h.before.mae);
assert.equal(
  hindcast(refs.map((v, i) => (i < 3 ? v : { ...v, pop: v.pop * 2 }))).fitted,
  h.fitted,
);
assert.deepEqual(
  errors([
    { pred: 1, pop: 2 },
    { pred: 7, pop: 4 },
  ]),
  { mae: 2, rmse: Math.sqrt(5), n: 2, bias: 1 },
);
const opt = { ...b, params: { rate: h.fitted }, signals: true };
for (let o of [
  a,
  b,
  opt,
  { ...a, sc: 2, rain: 200 },
  { ...b, sc: 2, rain: 0 },
  { ...b, rain: 0 },
]) {
  const s = run(o, 2050),
    shortcut = run(o, 2050, true);
  assert.deepEqual(shortcut.history.at(-1), s.history.at(-1));
  for (let [k, v, t] of audit(o, s)) assert(v <= t, k + " residual " + v);
  assert(s.builtMap.every((x, i) => x + 1e-6 >= cells[i].built && x <= 1));
  assert(
    s.history.every(
      (x) =>
        x.wasteRemaining >= 0 &&
        x.aquifer >= 0 &&
        x.aquifer <= 200 &&
        x.supply <= x.normalSupply &&
        x.delivered <= x.storage,
    ),
  );
  const f = spatial(s),
    p = agents(s);
  assert(
    f.pm.every((v) => v >= 0 && Number.isFinite(v)) &&
      Math.abs(f.massError) < 1e-6,
  );
  assert(p.count === p.inProgress + p.arrived + p.stranded);
  assert.deepEqual(p, agents(s));
}
const direct = run({ ...a, cascade: false }, 2050),
  link = run(a, 2050);
assert(
  direct.score > link.score &&
    link.closed === direct.closed &&
    link.storage === direct.storage &&
    link.care < direct.care,
);
const control = ensemble(a, a, seed, 12);
assert(control.bands.every((d) => d.delta.every((n) => n === 0)));
assert.deepEqual(control, ensemble(a, a, seed, 12));
assert.notDeepEqual(control.rows, ensemble(a, a, seed + 1, 12).rows);
const frontier = search(a, 30);
for (const x of frontier.all)
  assert.equal(x.front, !frontier.all.some((y) => dominates(y, x)));
assert(rank(frontier, 0).every((d) => d.cost <= 30));
assert.equal(rank(frontier, 0, 101).length, 0);
console.log("Research checks passed", h.before.mae, h.after.mae);
