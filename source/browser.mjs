import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  let p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  let errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.context().setOffline(true);
  p.context().on("request", request => {
    if (/^https?:|^wss?:/i.test(request.url())) errors.push("Network request " + request.url());
  });
  await p.goto("file://" + process.cwd() + "/../outputs/Bharat 2050.html");
  const click = async (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .first()
      .click();
  const shot = async (name) => {
    await p.waitForTimeout(1300);
    await p.screenshot({ path: name + ".jpg" });
  };
  await shot("before");
  await click("policy");
  await p.locator('[data-policy="0"]').check();
  await click("future");
  await click("optimize");
  await p.locator('[data-do="apply"]').waitFor({ timeout: 60000 });
  console.log(await p.locator(".section .block").innerText());
  await click("apply");
  await click("compare");
  await shot("compare");
  await click("back");
  await click("scenario");
  await p.locator("#rain").fill("105");
  await click("storm");
  await shot("storm");
  await click("home");
  await click("layers");
  await p.locator('#panel [data-do="layer-0"]').click();
  await click("reset");
  await click("camera");
  await click("cam-1");
  await shot("map");
  await click("home");
  await click("weather");
  await click("light-6");
  await shot("night");
  await click("places");
  await p.locator('#menu [data-do="pin-0"]').click();
  await click("street");
  await shot("street");
  await click("report");
  for (let key of ["reportHTML", "csv", "snapshot"]) {
    let [d] = await Promise.all([p.waitForEvent("download"), click(key)]);
    assert(!(await d.failure()));
    console.log(d.suggestedFilename());
  }
  await click("tour");
  await click("next");
  await click("stop");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
