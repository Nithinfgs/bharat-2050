import fs from "node:fs";
import assert from "node:assert/strict";
import { run } from "./engine.mjs";
import { ensemble, search, hindcast } from "./research.mjs";
import refs from "./history.json" with { type: "json" };
import { spatial, agents } from "./spatial.mjs";
const src = JSON.parse(fs.readFileSync(process.argv[2] ?? "lab-export.json"));
assert.equal(src.version, 3);
function match(saved, computed, path = "record") {
  if (typeof saved === "number") {
    assert(
      Math.abs(saved - computed) <= 1e-7 + Math.abs(saved) * 1e-8,
      path + " differs",
    );
  } else if (saved && typeof saved === "object") {
    assert.deepEqual(
      Object.keys(computed).sort(),
      Object.keys(saved).sort(),
      path,
    );
    for (const k of Object.keys(saved))
      match(saved[k], computed[k], path + "." + k);
  } else assert.equal(saved, computed, path);
}
match(src.history, run(src.options, 2050).history, "history");
match(
  src.reference,
  hindcast(refs, src.options.sc === 2 ? 0.022 : 0.018),
  "backtest",
);
const s = run(src.options, src.year),
  a = spatial(s);
match(
  src.systems,
  {
    households: agents(s),
    pmIncrement: a.exposure,
    connectivity: a.connected,
    hotspots: a.highest,
  },
  "systems",
);
console.log(
  "Replayed annual results, historical benchmark and spatial summary",
);
if (src.planner) {
  const p = search(src.options, src.planner.budget);
  match(src.planner.results, p.all, "planner");
  console.log("Replayed", p.all.length, "schedules");
}
if (src.monteCarlo) {
  const { options, reference, seed, n } = src.monteCarlo;
  assert.equal(n, 200);
  const result = ensemble(options, reference, seed, n);
  // Absent optional keys are omitted during JSON serialization.
  match(src.monteCarlo, JSON.parse(JSON.stringify(result)), "ensemble");
  console.log("Replayed", n, "paired samples");
}
