import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.context().setOffline(true);
  p.context().on("request", request => {
    if (/^https?:|^wss?:/i.test(request.url())) errors.push("Network request " + request.url());
  });
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  let click = (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .first()
      .click({ timeout: 5000 });
  await click("settings");
  for (let q of ["0", "1", "3", "2"]) {
    await p.selectOption("#quality", q);
    await p.waitForTimeout(150);
  }
  await click("close");
  await click("layers");
  for (let j = 1; j < 10; j++) await click("layer-" + j);
  await click("layer-0");
  for (let j = 0; j < 7; j++) {
    await click("weather");
    await click("light-" + j);
  }
  await click("weather");
  await click("light-2");
  await click("city");
  await click("tour");
  for (let i = 0; i < 7; i++) await click("next");
  assert((await p.locator("#tour").innerText()).includes("2050 findings"));
  await click("stop");
  assert.equal(await p.locator("#year").innerText(), "2026");
  await click("charts");
  await p.selectOption("#measure", "5");
  await click("models");
  await click("close");
  await click("scenario");
  await click("choose");
  await click("preset-2");
  await click("year-2050");
  await click("compare");
  await p.waitForTimeout(1400);
  await p.screenshot({ path: "stress.jpg" });
  await click("back");
  await click("report");
  await p.setInputFiles("#upload", "stress.jpg");
  await p.locator("#panel img").waitFor({ timeout: 5000 });
  await click("remove");
  await click("reset");
  await click("city");
  await p.setViewportSize({ width: 390, height: 800 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: "phone.jpg" });
  assert.deepEqual(errors, []);
  console.log("Extended checks passed");
} finally {
  await b.close();
}
