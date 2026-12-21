import { chromium } from "playwright";
import assert from "node:assert/strict";
let b = await chromium.launch({ channel: "chrome" });
try {
  let p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
    errors = [];
  await p.context().setOffline(true);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  let click = (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .first()
      .click({ timeout: 9000 });
  async function shot(s) {
    await p.waitForTimeout(1250);
    await p.screenshot({ path: s + ".jpg" });
  }
  await click("fold");
  for (let i of [1, 2, 3, 4, 5, 0]) {
    await click("basemap");
    await click("baseview-" + i);
    if (i === 4) await click("year-2050");
    await shot("v" + i);
  }
  await click("home");
  await click("reset");
  await click("sources");
  await click("close");
  await click("places");
  await p.locator("#menu [data-do=pin-0]").click();
  await shot("dest");
  await click("street");
  await shot("road");
  await click("home");
  await click("compare");
  await click("freeze");
  await click("year-2050");
  assert((await p.locator("#split").innerText()).includes("2026"));
  await shot("fixed");
  await click("back");
  await click("layers");
  for (let j = 10; j <= 16; j++) await click("layer-" + j);
  await click("close");
  console.log(errors.slice(0, 2));
  assert.equal(errors.length, 0);
  console.log("Geographic checks passed");
} finally {
  await b.close();
}
