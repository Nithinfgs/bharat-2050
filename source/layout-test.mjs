import { chromium } from "playwright";
import assert from "node:assert/strict";
import { run, sustainable } from "./engine.mjs";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("request", (q) => {
    if (/^https?:|^wss?:/.test(q.url())) errors.push(q.url());
  });
  await p.context().setOffline(true);
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  const pick = (k) => p.locator('[data-do="' + k + '"]').first();
  const click = (k) => pick(k).click({ timeout: 6000 }),
    shot = async (n, t = 350) => {
      await p.waitForTimeout(t);
      await p.screenshot({ path: "render-" + n + ".jpg", quality: 95 });
    };
  const txt = (k) => p.locator(k).innerText(),
    key = (k) => p.keyboard.press(k);
  const box = (k) => p.locator(k).boundingBox();
  const map = () => box("#map");
  const year = () => txt("#year");
  await shot("overview", 2450);
  assert.equal(await txt("#lightName"), "Bright midday");
  const r = await map();
  assert.equal(r.y, 62);
  assert.equal(r.x, 76);
  assert.equal(r.height, 762);
  const chart = p.locator(".spark").first();
  await chart.hover({ position: { x: 37, y: 14 } });
  assert.match(await txt("#pointTip"), /2038.*Population/);
  await shot("value", 75);
  await click("rail");
  await click("fold");
  await p.waitForTimeout(360);
  assert.equal((await map()).width, 1440);
  await click("rail");
  await click("fold");
  await p.waitForTimeout(330);
  assert.equal((await map()).width, r.width);
  await click("compare");
  assert.equal(await year(), "2050");
  await shot("compare", 1350);
  const a = run({ sc: 0, plan: {}, rain: 20 }, 2050),
    c = run(
      {
        sc: 1,
        rain: 20,
        plan: Object.fromEntries(sustainable.map((k) => [k, 2027])),
      },
      2050,
    );
  const delta = (k) => txt("tr[data-stat=" + k + "] td:last-child");
  assert.equal(
    await delta("score"),
    "+" + (c.score - a.score).toFixed(1) + " pts",
  );
  assert.equal(
    await delta("storage"),
    "+" + ((c.storage - a.storage) * 100).toFixed(1) + " pp",
  );
  assert.equal(await delta("temp"), "−" + (a.temp - c.temp).toFixed(1) + "°C");
  const handle = await box("#divider");
  const cy = handle.y + handle.height / 2;
  await p.mouse.move(handle.x + handle.width / 2, cy);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.63, cy, { steps: 10 });
  await p.mouse.up();
  const split = () => p.locator("#divider").getAttribute("aria-valuenow");
  assert.equal(await split(), "63");
  await shot("resize");
  await key("ArrowLeft");
  assert.equal(await split(), "62");
  await key("Enter");
  assert.equal(await split(), "50");
  await click("reset");
  assert.equal(await year(), "2026");
  assert.match(await txt(".baseNote"), /baseline/);
  await shot("baseline");
  await click("future");
  await click("freeze");
  assert.match(await txt("#tagA"), /2026/);
  await click("freeze");
  await p.selectOption("#alternative", "2");
  assert.match(await delta("score"), /−/);
  await p.selectOption("#planA", "2");
  assert.equal(Number(await delta("score")), 0);
  await p.selectOption("#planA", "0");
  await p.selectOption("#alternative", "1");
  await p.setViewportSize({ width: 880, height: 590 });
  await shot("short");
  const panel = p.locator("#panel");
  assert.equal(
    await panel.evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  await panel.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await shot("scroll");
  const cb = await box(".compareChart .chart");
  assert(cb.y + cb.height <= (await map()).height + 62);
  await click("back");
  await p.setViewportSize({ width: 1280, height: 800 });
  await key("ArrowLeft");
  assert.equal(await year(), "2049");
  await key("Shift+ArrowLeft");
  assert.equal(await year(), "2044");
  await key("Home");
  assert.equal(await year(), "2026");
  await key("k");
  assert.match(await p.locator("#play").getAttribute("title"), /Pause/);
  await key("k");
  assert.match(await p.locator("#play").getAttribute("title"), /Play/);
  await click("camera");
  await click("cam-1");
  await click("layers");
  await p.locator("#panel [data-do=layer-3]").click();
  await click("policy");
  await click("charts");
  await click("city");
  assert.equal(await txt("#mode"), "Map");
  assert.equal(await txt("#layerName"), "Surface heat");
  await click("tour");
  await click("next");
  await click("stop");
  await p.waitForTimeout(350);
  assert.equal(await txt("#mode"), "Map");
  assert.equal(await txt("#layerName"), "Surface heat");
  await click("home");
  await p.waitForTimeout(1400);
  for (const width of [1080, 960, 880, 840, 735, 600, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 780 });
    await p.waitForTimeout(270);
    const issues = await p.evaluate(() => {
      let issues = [];
      const h = document.querySelector("header");
      if (h.scrollWidth > innerWidth + 1)
        issues.push("header overflow " + h.scrollWidth);
      for (let a of h.querySelectorAll("button"))
        if (
          !a.getAttribute("title") ||
          (a.getBoundingClientRect().width < 8 &&
            getComputedStyle(a).display !== "none")
        )
          issues.push(a.outerHTML.slice(0, 80));
      return issues;
    });
    assert.deepEqual(issues, [], "width " + width + " " + issues);
  }
  await p.setViewportSize({ width: 390, height: 800 });
  await shot("mobile");
  await click("compare");
  await shot("narrow");
  await click("drawer");
  await shot("smallSplit");
  assert.equal(await p.locator("#divider").isVisible(), true);
  await click("drawer");
  await click("back");
  assert.deepEqual(errors, []);
  console.log(
    "Offline layout, divider, simulations, timeline, chart, mobile and camera checks passed",
  );
} finally {
  await b.close();
}
