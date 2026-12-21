import { inflateSync } from "node:zlib";
import fs from "node:fs";
import { index, cells } from "./engine.mjs";
const out = cells.map(() => [0, 0, 0]);
for (const [u, v, data] of JSON.parse(fs.readFileSync("footprints.json"))
  .tiles) {
  const b = inflateSync(Buffer.from(data, "base64"));
  let off = 0;
  const u16 = () => b.readUInt16LE((off += 2) - 2),
    point = () => b.readInt16LE((off += 2) - 2) / 5;
  while (off < b.length) {
    const h = u16() / 10,
      f = b[off++],
      type = b[off++],
      rings = b[off++];
    let l = Infinity,
      r = -Infinity,
      t = Infinity,
      m = -Infinity;
    for (let j = 0; j < rings; j++) {
      let n = u16();
      for (let i = 0; i < n; i++) {
        let x = u * 500 + point(),
          z = v * 500 + point();
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, z);
        m = Math.max(m, z);
      }
    }
    const a = out[index((r + l) / 2, (m + t) / 2)],
      height = h || (f ? 3.2 * f : type === 1 ? 6.4 : 5.5);
    a[0] += ((m - t) * height) / 62500;
    a[1] += ((r - l) * height) / 62500;
    if (type === 1) a[2]++;
  }
}
fs.writeFileSync(
  "form.json",
  JSON.stringify(out.map((row) => row.map((x) => +x.toFixed(4)))),
);
