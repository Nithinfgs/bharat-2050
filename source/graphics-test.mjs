import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
    errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 1400));
    }
  });
  p.on("request", (q) => {
    if (/^https?:/.test(q.url())) errors.push("Network access");
  });
  await p.context().setOffline(true);
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  const click = (k) =>
      p
        .locator('[data-do="' + k + '"]')
        .first()
        .click({ timeout: 9000 }),
    shot = async (s, t = 1200) => {
      await p.waitForTimeout(t);
      await p.screenshot({ path: "render-" + s + ".jpg", quality: 94 });
    },
    light = async (i) => {
      await click("weather");
      await click("light-" + i);
    };
  await shot("city", 2900);
  await click("settings");
  await p.check("#perf");
  await click("close");
  await p.waitForTimeout(1750);
  console.log(await p.locator("#stats").innerText());
  await click("settings");
  await p.uncheck("#perf");
  await click("close");
  await click("cinema");
  await shot("cinema", 1050);
  assert.equal(await p.locator("#map").evaluate((el) => el.clientWidth), 1440);
  assert.equal(await p.locator("#leaveCinema").isVisible(), true);
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("capture"),
  ]);
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /city.png$/);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("#cinema").isVisible(), true);
  await p.keyboard.press("c");
  for (const [i, view] of [
    "junction",
    "crossing",
    "shops",
    "ukkadam",
    "home",
  ].entries()) {
    await click("scenes");
    await click("scene-" + ((i + 1) % 5));
    await shot(view, 2100);
  }
  await p.click("#leaveCinema");
  await click("labels");
  await light(5);
  await shot("dusk", 550);
  await light(6);
  await shot("night", 550);
  await light(0);
  await shot("morning", 550);
  await light(2);
  await click("places");
  await p.locator("#menu [data-do=pin-0]").click();
  await click("street");
  await shot("street", 1950);
  await light(6);
  await shot("evening", 600);
  await light(0);
  await click("places");
  await p.locator("#menu [data-do=pin-6]").click();
  await click("street");
  await shot("town", 2000);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
