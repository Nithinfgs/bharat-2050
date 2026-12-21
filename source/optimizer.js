import { run, policies } from "./engine.mjs";
onmessage = ({ data: { options, activeYear, goal } }) => {
  let value = (s) =>
      [s.score, s.storage * 100, -s.temp, s.care * 100, s.supply * 100][goal],
    show = (v) => Math.abs(v).toFixed(1) + [" pts", "%", " °C", "%", "%"][goal];
  let best = -Infinity,
    out,
    count = 0;
  for (let mask = 0; mask < 512; mask++) {
    let plan = {},
      cost = 0;
    policies.forEach(([, c], i) => {
      if ((mask >> i) & 1) {
        plan[i] = activeYear;
        cost += c;
      }
    });
    if (cost > 100) continue;
    count++;
    let v = value(run({ ...options, plan }, 2050, true));
    if (v > best || (v === best && cost < out.cost)) {
      best = v;
      out = { plan, cost, after: show(v) };
    }
  }
  postMessage({ ...out, count, before: show(value(run(options, 2050))) });
};
