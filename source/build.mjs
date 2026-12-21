import fs from "node:fs";
import { build } from "esbuild";
let bundle = async (entry) =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      minify: true,
      legalComments: "inline",
    })
  ).outputFiles[0].text;
let js = await bundle("app.js"),
  worker = await bundle("optimizer.js"),
  research = await bundle("research-worker.js");
let font = fs.readFileSync(
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  "base64",
);
const licenses = [
  "three",
  "fflate",
  "lucide-react",
  "@fontsource-variable/inter",
]
  .map(
    (name) =>
      name +
      "\n" +
      fs.readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n\n");
fs.mkdirSync("../outputs", { recursive: true });
fs.writeFileSync(
  "../outputs/Bharat 2050.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace(
      "</body>",
      () =>
        '<script type="text/plain" id="attribution">' +
        licenses +
        "</script></body>",
    )
    .replace("/*CSS*/", () =>
      fs.readFileSync("style.css", "utf8").replace("FONTDATA", font),
    )
    .replace("/*JS*/", () =>
      (
        "window.workerJS=" +
        JSON.stringify(worker) +
        ";window.researchJS=" +
        JSON.stringify(research) +
        ";" +
        js
      ).replaceAll("</script", "<\\/script"),
    ),
);
