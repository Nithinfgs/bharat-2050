import fs from "node:fs";
let icons = {};
for (let name of "layers map-pin chevron-down columns-2 settings maximize presentation sun plus minus scan orbit tags rotate-ccw play pause building-2 sliders-horizontal chart-no-axes-combined book-open circle-help trees droplet zap thermometer users heart-pulse activity arrow-right x waypoints waves hospital university factory sprout mountain snowflake cloud-rain wind camera map video footprints sun-medium cloud moon sunset train-front download file-text locate-fixed route graduation-cap leaf house boxes chart-line circle-check cloud-sun info arrow-left images gauge shield-check landmark focus crosshair binoculars chevron-right circle-play filter compass globe refresh-cw panel-right-close panel-right-open triangle-alert".split(
  " ",
)) {
  let path = "node_modules/lucide-react/dist/esm/icons/" + name + ".js";
  if (!fs.existsSync(path)) continue;
  let data = fs
    .readFileSync(path, "utf8")
    .split("const __iconNode = ")[1]
    ?.split(";")[0];
  if (!data) continue;
  icons[name] = JSON.parse(data.replace(/([a-zA-Z0-9]+): /g, '"$1": '))
    .map(
      ([tag, { key, ...at }]) =>
        "<" +
        tag +
        " " +
        Object.entries(at)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("");
}
fs.writeFileSync("icons.json", JSON.stringify(icons));
