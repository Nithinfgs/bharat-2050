import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
  const errs = [];
  p.on("pageerror", (e) => {
    errs.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errs.push(m.text());
      console.log(m.text().slice(0, 400));
    }
  });
  await p.context().setOffline(true);
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errs.push("external request");
  });
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  const click = (k) =>
      p
        .locator('[data-l="' + k + '"]')
        .first()
        .click({ timeout: 5000 }),
    open = () => p.locator("#decision").click(),
    shot = async (f) => {
      await p.waitForTimeout(400);
      await p.screenshot({ path: "lab-" + f + ".jpg" });
    };
  await open();
  await shot("check");
  assert.equal(await p.locator("#lab .labrow .accent").count(), 6);
  await click("fit");
  await click("fit");
  await click("tab:2");
  await p.fill("#labrain", "110");
  await click("rain");
  await click("cascade");
  await click("cascade");
  await shot("cascade");
  await click("tab:3");
  await click("search");
  await p.locator("[data-l=trial]").waitFor({ timeout: 90000 });
  await shot("plans");
  await click("next");
  await click("trial");
  await p.locator(".sens").first().waitFor({ timeout: 90000 });
  await shot("mc");
  let [d] = await Promise.all([p.waitForEvent("download"), click("export")]);
  const obj = JSON.parse(fs.readFileSync(await d.path()));
  assert.equal(obj.monteCarlo.rows.length, 200);
  assert.equal(obj.planner.results.length, 2286);
  fs.writeFileSync("lab-export.json", JSON.stringify(obj));
  await click("tab:3");
  await p.locator('[data-l^="target:"]').first().click();
  await p.locator("#focusMark").waitFor({ state: "visible", timeout: 4000 });
  await open();
  await click("choose");
  assert.equal(await p.locator("#year").innerText(), "2050");
  await open();
  await click("tab:5");
  await click("signals");
  await shot("agents");
  await click("map:19");
  await shot("iso");
  for (let i of [3, 17, 18, 20, 21]) {
    await p.locator("nav [data-do=layers]").click();
    await p.locator("#panel [data-do=layer-" + i + "]").click();
    await shot("field" + i);
  }
  await open();
  await click("tab:4");
  await shot("systems");
  await p.setViewportSize({ width: 390, height: 790 });
  await shot("mobile");
  assert.deepEqual(errs, []);
  console.log("Lab passed offline");
} finally {
  await b.close();
}
