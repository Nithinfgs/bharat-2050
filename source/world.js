import { traffic, crown, palm, streetGlow, asphalt } from "./streets.js";
import {
  skyColor,
  groundLight,
  landFog,
  facade,
  signs,
  lakeMirror,
} from "./look.js";
import { spatial } from "./spatial.mjs";
import * as T from "three";

import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { unzipSync, unzlibSync, strFromU8 } from "fflate";
import terrain from "./terrain.json";
import lines from "./lines.json";
import wards from "./wards.json";
import footprints from "./footprints.json";
import {
  cellFields,
  seed,
  cells,
  districts,
  district,
  clamp,
  baseline,
  index,
  landmarks,
  facilities,
} from "./engine.mjs";
const V = T.Vector3,
  C = T.Color,
  pi = Math.PI;
export const lights = [
  "Clear morning",
  "Bright midday",
  "Golden hour",
  "Overcast",
  "Rain",
  "Dusk",
  "Night",
];
export const views = [
  "3D city",
  "Satellite",
  "Street map",
  "Terrain",
  "Planning",
  "Data",
];
const blue = ["#e7f5ff", "#9bdfef", "#4394cf", "#333192", "#22104e"],
  viridis = ["#3d2675", "#295e8a", "#278c89", "#78c866", "#f5e663"],
  heat = ["#303c93", "#5aaad8", "#fcf1aa", "#f49237", "#982348"];
export const layers = [
  ["3D city", "", 0, 1, []],
  ["Water stress", "%", 0, 100, heat],
  ["Flood depth", "m", 0, 0.5, blue],
  ["Surface heat", "°C", 26, 43, heat],
  ["Power availability", "%", 0, 100, viridis],
  ["Population density", "people/km²", 0, 16000, viridis],
  ["Healthcare access", "%", 0, 100, viridis],
  ["Tree cover", "%", 0, 100, viridis],
  ["Infrastructure access", "%", 0, 100, viridis],
  ["Resilience", "/100", 0, 100, viridis],
  ["Congestion", "%", 0, 100, heat],
  ["Energy demand", "MWh/day/km²", 0, 85, heat],
  ["Transit access", "%", 0, 100, viridis],
  ["Urban expansion", "pp", 0, 25, heat],
  ["Vegetation index", "NDVI", -0.2, 0.9, viridis],
  ["Elevation", "m", 350, 1100, viridis],
  ["Air quality", "AQI", 0, 500, []],
  ["PM₂.₅ increment", "µg/m³", 0, 2.5, heat],
  ["Wind speed", "m/s", 0, 3.5, viridis],
  ["Time to care", "min", 0, 20, heat],
  ["Combined pressure", "/100", 0, 100, heat],
  ["Service gap", "%", 0, 100, heat],
];
export function read(s, i, x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) >= 10000) return NaN;
  let id = index(x, z),
    c = cells[id],
    d = s.zones[c.d],
    a = s.field,
    j = id * 4;
  if (i >= 17)
    return spatial(s)[["pm", "wind", "iso", "risk", "gap"][i - 17]][id];
  let { trees, urban, temp, usage } = cellFields(
    c,
    s.year,
    s.stress,
    s.storage,
    s.health,
    s.build,
    s.p,
    s.builtMap,
    s.warming,
  );
  let density = (c.pop * 16 * s.pop) / baseline;
  return [
    0,
    (1 - (1 - s.pumpLoss) * clamp(s.storage + 0.12 - 0.16 * urban)) * 100,
    s.water[id],
    temp,
    d.power * 100,
    density,
    a[j] * 100,
    trees * 100,
    a[j + 1] * 100,
    clamp(
      s.score + 20 * (a[j + 1] - s.access) + 10 * (trees - s.cover),
      0,
      100,
    ),
    a[j + 3] * 100,
    (density * usage) / 1000 + (180 * (baseline / 184000)) / 400,
    a[j + 2] * 100,
    (urban - c.built) * 100,
    c.ndvi,
    c.y,
    NaN,
  ][i];
}
const decode = (s) =>
  unzlibSync(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
const dem = new Int16Array(decode(terrain.dem).buffer),
  far = new Int16Array(decode(terrain.far).buffer),
  cover = decode(terrain.cover);
function interp(a, x, z, step, m) {
  let u = clamp(x / step + m, 0, 2 * m - 0.0001),
    v = clamp(z / step + m, 0, 2 * m - 0.0001),
    i = Math.floor(u),
    j = Math.floor(v),
    w = 2 * m + 1,
    k = j * w + i;
  u -= i;
  v -= j;
  return (
    (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) +
    (a[k + w] * (1 - u) + a[k + w + 1] * u) * v
  );
}
export function ground(x, z) {
  let k = clamp((Math.max(Math.abs(x), Math.abs(z)) - 9700) / 300);
  return (
    ((1 - k) * interp(dem, x, z, 25, 400)) / 10 +
    (k * interp(far, x, z, 150, 300)) / 2 -
    400
  );
}
export const latlon = (x, z) =>
  (11.02 - z / 110620).toFixed(5) +
  "° N  ·  " +
  (76.98 + x / 109280).toFixed(5) +
  "° E";
let peak = 0;
for (let i = 0; i < far.length; i++)
  if (
    i % 601 < 215 &&
    i % 601 > 90 &&
    Math.abs(Math.floor(i / 601) - 300) < 72 &&
    far[i] > far[peak]
  )
    peak = i;
export const places = [
  ...districts.map(([n, t, x, z]) => [n, x, z]),
  ...Object.entries(landmarks).map(([n, [x, z]]) => [n, x, z]),
  [
    "Western Ghats",
    ((peak % 601) - 300) * 150,
    (Math.floor(peak / 601) - 300) * 150,
  ],
];

const skyNoise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(12.3,67.7)))*47343.1);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return ns(p)*.51+ns(p*2.1)*.26+ns(p*4.4)*.13+ns(p*9.)*.07+ns(p*18.)*.03;}`;
export function createWorld(el) {
  let rng = seed,
    r = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296,
    pick = (a) => a[Math.floor(r() * a.length)];
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  el.prepend(renderer.domElement);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.info.autoReset = false;
  let scene = new T.Scene(),
    cam = new T.PerspectiveCamera(42, 1, 0.7, 94000),
    top = new T.OrthographicCamera(-1, 1, 1, -1, 0.5, 100000),
    camera = cam;
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 7;
  controls.maxDistance = 31000;
  controls.maxPolarAngle = 1.54;
  controls.screenSpacePanning = false;
  let sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight();
  sun.castShadow = true;
  sun.shadow.normalBias = 0.16;
  sun.shadow.bias = -0.00018;
  Object.assign(sun.shadow.camera, {
    left: -750,
    right: 750,
    top: 750,
    bottom: -750,
    near: 2,
    far: 3600,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target, ambient);
  scene.fog = new T.FogExp2(0xffebce, 0.00039);
  const time = { value: 0 },
    night = { value: 0 },
    horizon = { value: new C() },
    zenith = { value: new C() },
    sunDir = { value: new V() },
    dry = { value: 0 },
    weather = { value: 0 },
    board = { value: signs() };
  const sky = new T.Mesh(
    new T.SphereGeometry(78000, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { horizon, zenith, sunDir, night, time, weather },
      vertexShader:
        "varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;uniform vec3 horizon,zenith,sunDir;uniform float night;${skyNoise}
 ${skyColor}
 void main(){vec3 c=dome(normalize(d));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  let env = document.createElement("canvas");
  env.width = 1024;
  env.height = 512;
  let ctx = env.getContext("2d"),
    gradient = ctx.createLinearGradient(0, 0, 0, 512);
  for (let [p, c] of [
    [0, "#27609d"],
    [0.42, "#acd5fc"],
    [0.5, "#ffecd4"],
    [0.54, "#556667"],
    [1, "#172b25"],
  ])
    gradient.addColorStop(p, c);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = pick([
      "#647379",
      "#7593a4",
      "#526672",
      "#435561",
      "#acb8b8",
    ]);
    ctx.fillRect(r() * 1024, 201 + r() * 68, r() * 20 + 3, 91);
  }
  scene.environment = new T.CanvasTexture(env);
  scene.environment.mapping = T.EquirectangularReflectionMapping;
  scene.environment.colorSpace = T.SRGBColorSpace;
  let layer = 0,
    opacity = 0.76,
    comparison = false,
    quality = 2,
    state,
    style = 0;
  const paths = JSON.parse(strFromU8(decode(lines.paths))),
    waters = JSON.parse(strFromU8(decode(lines.waters)));
  const widths = {
    minor: 5,
    service: 3.5,
    tertiary: 8,
    secondary: 10,
    primary: 12,
    trunk: 10,
    motorway: 13,
    rail: 4,
    runway: 45,
    taxiway: 20,
    river: 22,
    canal: 6,
    stream: 3,
  };
  const groups = new Map(),
    routes = [],
    trees = [],
    builds = new Map(),
    objects = [];
  const tileKey = (x, z) => Math.floor(x / 500) * 100 + Math.floor(z / 500);
  const major = new Set([
    "trunk",
    "motorway",
    "primary",
    "secondary",
    "tertiary",
  ]);
  const hydro = new Set(["river", "canal", "stream"]);
  function surface(n) {
    let c = document.createElement("canvas");
    c.width = c.height = n;
    let a = c.getContext("2d");
    a.scale(n / 24000, n / 24000);
    a.translate(12000, 12000);
    a.lineJoin = a.lineCap = "round";
    return a;
  }
  let roadsMap = surface(4096),
    waterMap = surface(4096),
    planMap = surface(2048);
  const drawPath = (a, pts) => {
    a.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) a.lineTo(...pts[i]);
  };
  for (let rings of waters) {
    waterMap.beginPath();
    for (let ring of rings) {
      drawPath(waterMap, ring);
      waterMap.closePath();
    }
    waterMap.fillStyle = "#fff";
    waterMap.fill("evenodd");
  }
  for (let [type, bridge, pts] of paths) {
    let w = widths[type];
    if (!w) continue;
    let isWater = hydro.has(type),
      isMain = major.has(type);
    let ctx = isWater ? waterMap : roadsMap;
    ctx.beginPath();
    drawPath(ctx, pts);
    ctx.lineWidth = isWater ? w : Math.max(isMain ? 16 : 6, w);
    ctx.strokeStyle = isWater
      ? "#fff"
      : type === "rail"
        ? "#4d312b"
        : isMain
          ? "#dfac69"
          : "#d7d7cf";
    ctx.stroke();
    if (isWater) continue;
    let len = 0,
      dist = [0];
    for (let j = 1; j < pts.length; j++) {
      let [x, z] = pts[j - 1],
        [u, v] = pts[j],
        l = Math.hypot(u - x, v - z);
      let key = tileKey((x + u) * 0.5, (z + v) * 0.5);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([x, z, u, v, w, type, bridge]);
      len += l;
      dist.push(len);
    }
    if (isMain && len > 80) routes.push({ pts, len, dist, w, type });
  }
  for (let rings of Object.values(wards))
    for (let ring of rings) {
      planMap.beginPath();
      drawPath(planMap, ring);
      planMap.lineWidth = 17;
      planMap.strokeStyle = "#62ffde";
      planMap.stroke();
    }
  let mask = waterMap.getImageData(0, 0, 4096, 4096).data;
  const onWater = (x, z) =>
    mask[
      4 *
        (Math.floor(((z + 12000) * 4096) / 24000) * 4096 +
          Math.floor(((x + 12000) * 4096) / 24000)) +
        3
    ] > 45;
  // Keep the decorative bank planting off mapped streets and tracks.
  const packedStreets = new Uint8Array((4096 * 4096) / 8);
  for (let row = 0; row < 4096; row += 256) {
    const rgba = roadsMap.getImageData(0, row, 4096, 256).data;
    for (let i = 0; i < rgba.length / 4; i++)
      if (rgba[4 * i + 3] > 12)
        packedStreets[512 * row + (i >> 3)] |= 1 << (i & 7);
  }
  function onRoad(x, z) {
    const i =
      Math.floor(((z + 12000) * 4096) / 24000) * 4096 +
      Math.floor(((x + 12000) * 4096) / 24000);
    return (packedStreets[i >> 3] & (1 << (i & 7))) !== 0;
  }
  const tex = (a) => {
    let t = new T.CanvasTexture(a.canvas);
    t.anisotropy = 4;
    return t;
  };
  let texture = new T.TextureLoader().load(
    "data:image/jpeg;base64," + terrain.sat,
  );
  texture.anisotropy = 4;
  const uniform = {
    science: { value: null },
    alphaMapView: { value: 0 },
    sat: { value: texture },
    streets: { value: tex(roadsMap) },
    hydro: { value: tex(waterMap) },
    plans: { value: tex(planMap) },
    display: { value: 0 },
    time,
    night,
    dry,
    horizon,
    zenith,
    weather,
    sunDir,
  };
  let matGround = new T.MeshStandardMaterial({
    roughness: 1,
    side: T.DoubleSide,
  });
  matGround.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniform);
    s.vertexShader =
      "varying vec3 geo;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n geo=position;",
      );
    s.fragmentShader =
      `uniform sampler2D mirrorMap;uniform mat4 mirrorView;uniform float mirrorLevel,mirrorOn,weather;uniform sampler2D science;uniform float alphaMapView;uniform sampler2D sat,streets,hydro,plans;uniform float display,night,time,dry;uniform vec3 horizon,zenith,sunDir;varying vec3 geo;
 ${skyNoise}
 ` +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec2 uvG=vec2(geo.x,-geo.z)/24000.+.5;
 float edge=max(abs(geo.x),abs(geo.z));float inner=1.-smoothstep(10700.,11980.,edge);
 vec4 st=texture2D(streets,uvG);vec3 rgb=texture2D(sat,uvG).rgb;
 float water=texture2D(hydro,uvG).a*inner;
 float veg=clamp((rgb.g-rgb.r)*6.,0.,1.);
 vec3 photo=pow(rgb,vec3(2.2));
 ${groundLight}
 `,
        )
        .replace(
          "#include <fog_fragment>",
          `${landFog}
 if(alphaMapView>0.&&edge<10000.){
 vec4 viz=texture2D(science,geo.xz/20000.+.5);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(viz).rgb,alphaMapView);
 }
 `,
        );
  };
  function patch(x, z, width, depth, n, m) {
    let g = new T.PlaneGeometry(width, depth, n, m)
        .rotateX(-pi / 2)
        .translate(x, 0, z),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) p.setY(j, ground(p.getX(j), p.getZ(j)));
    g.computeVertexNormals();
    let obj = new T.Mesh(g, matGround);
    obj.receiveShadow = true;
    scene.add(obj);
    return obj;
  }
  const land = [];
  for (let i = -5; i < 5; i++)
    for (let j = -5; j < 5; j++)
      land.push(patch(i * 2000 + 1000, j * 2000 + 1000, 2000, 2000, 80, 80));
  for (let d of [-1, 1]) {
    land.push(patch(0, d * 27500, 90000, 35000, 600, 235));
    land.push(patch(d * 27500, 0, 35000, 20000, 235, 134));
  }
  // Reuse the ground meshes so the water surface rests on the same elevation field.
  const floodMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      depths: { value: null },
      time,
      alphaMapView: uniform.alphaMapView,
    },
    vertexShader: `uniform sampler2D depths;varying vec3 flowPosition;
 void main(){
 vec3 pos=position;
 pos.y+=texture2D(depths,position.xz/20000.+.5).r;
 flowPosition=pos;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
 }`,
    fragmentShader: `uniform sampler2D depths;uniform float time,alphaMapView;varying vec3 flowPosition;
 void main(){
 float depth=texture2D(depths,flowPosition.xz/20000.+.5).r;
 if(depth<.012)discard;
 float glint=.5+.5*sin(flowPosition.z*2.+sin(flowPosition.x*1.4+time)+time*1.8);
 float angle=1.-abs(normalize(cameraPosition-flowPosition).y);
 vec3 c=mix(vec3(.035,.26,.39),vec3(.009,.025,.135),smoothstep(.01,.49,depth));
 gl_FragColor=vec4(c+vec3(.11,.17,.18)*(glint*.25+angle*angle),(.13+.27*angle)*alphaMapView);
 #include <colorspace_fragment>
 }`,
  });
  let floodSheet = new T.Group();
  for (let p of land.slice(0, 100))
    floodSheet.add(new T.Mesh(p.geometry, floodMat));
  scene.add(floodSheet);
  const atrium = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.75,
  });
  const growth = { value: 0 },
    planning = { value: 0 },
    solar = { value: 0 },
    planting = { value: 0 },
    transit = { value: 0 };
  function vertexChange(sh) {
    Object.assign(sh.uniforms, { growth });
    sh.vertexShader =
      "attribute vec3 extra;uniform float growth;\n" +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 transformed.y+=extra.x*max(0.,growth-extra.y)*extra.z;`,
      );
  }
  const reflectCity = lakeMirror(renderer, scene, uniform, sky, land);
  const thermal = { value: 0 };
  atrium.onBeforeCompile = (s) => {
    vertexChange(s);
    Object.assign(s.uniforms, {
      night,
      planning,
      solar,
      planting,
      thermal,
      board,
      sunDir,
      cellsHeat: uniform.science,
    });
    s.vertexShader =
      "varying vec3 wp;varying vec3 detail;varying vec2 coords;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `wp=transformed;coords=uv;detail=extra;
 #include <project_vertex>`,
      );
    s.fragmentShader =
      skyNoise +
      "uniform sampler2D board;uniform vec3 sunDir;uniform sampler2D cellsHeat;uniform float thermal;uniform float night,planning,solar,planting,growth;varying vec3 wp;varying vec3 detail;varying vec2 coords;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 ${facade}
 `,
      );
  };
  const shadowMat = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
  });
  shadowMat.onBeforeCompile = vertexChange;
  const roadMat = asphalt(night, weather, skyNoise),
    makeGlow = streetGlow(night);
  const detailed = crown(),
    palmGeom = palm();
  const leafMat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const treeMat = new T.MeshLambertMaterial({ flatShading: true });
  treeMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { dry });
    s.fragmentShader =
      "uniform float dry;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.33,.18,.046),dry*.72);",
      );
  };
  leafMat.onBeforeCompile = treeMat.onBeforeCompile;
  const bulb = new T.MeshBasicMaterial({ color: 0xffe6a1 }),
    box = new T.BoxGeometry(),
    leaf = new T.IcosahedronGeometry(0.5, 0),
    pole = new T.CylinderGeometry(0.1, 0.14, 1, 5);
  const dummy = new T.Object3D();
  function instances(g, m, rows, group) {
    if (!rows.length) return;
    let mesh = new T.InstancedMesh(g, m, rows.length);
    rows.forEach(([x, y, z, w, h, d, c, rot = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, rot, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new C(c));
    });
    mesh.castShadow = m !== bulb;
    mesh.receiveShadow = m !== bulb;
    group.add(mesh);
    return mesh;
  }
  function makeTile(tile, lod) {
    const [u, v, data] = tile,
      ox = u * 500,
      oz = v * 500,
      bytes = decode(data),
      reader = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let off = 0,
      arr = [],
      uv = [],
      indices = [],
      colors = [],
      extra = [],
      info = [],
      ranges = [],
      group = new T.Group(),
      posts = [],
      lamps = [],
      canopy = [],
      tanks = [],
      gardens = [],
      pavement = [],
      laneUV = [],
      trims = [],
      palms = [],
      close = lod < 0,
      roadcolors = [],
      ri = [];
    let hash = (x, z) => {
      let a = Math.sin(x * 35.1 + z * 79.321) * 7649.1;
      return a - Math.floor(a);
    };
    let u16 = () => {
      let t = reader.getUint16(off, true);
      off += 2;
      return t;
    };
    let point = () => {
      let t = reader.getInt16(off, true);
      off += 2;
      return t / 5;
    };
    const tones = [
      "#d1c8b2",
      "#d5af96",
      "#e5c0bd",
      "#cdc6bc",
      "#d6c7ac",
      "#97c8bc",
      "#dbdbcb",
      "#a3c2d1",
      "#bcb4a4",
      "#e5d7c1",
      "#aed0ca",
      "#d7baa2",
      "#bcb2aa",
    ].map((s) => new C(s));
    while (off < bytes.length) {
      let given = u16() / 10,
        floors = bytes[off++],
        type = bytes[off++],
        rings = bytes[off++],
        pts = [],
        holes = [],
        minX = Infinity,
        minZ = Infinity,
        maxX = -Infinity,
        maxZ = -Infinity;
      for (let j = 0; j < rings; j++) {
        let n = u16();
        if (j) holes.push(pts.length);
        for (let k = 0; k < n; k++) {
          let x = ox + point(),
            z = oz + point();
          minX = Math.min(x, minX);
          maxX = Math.max(x, maxX);
          minZ = Math.min(z, minZ);
          maxZ = Math.max(z, maxZ);
          pts.push(new T.Vector2(x, z));
        }
      }
      let w = maxX - minX,
        d = maxZ - minZ,
        x = (maxX + minX) / 2,
        z = (maxZ + minZ) / 2;
      if (
        w < 0.4 ||
        d < 0.4 ||
        (lod === 1 && w * d < 75) ||
        (lod === 2 && w * d < 305)
      )
        continue;
      let id = hash(x, z),
        c = cells[index(x, z)],
        y = ground(x, z);
      let area = Math.abs(
        T.ShapeUtils.area(pts.slice(0, holes[0] || pts.length)),
      );
      for (let j = 0; j < holes.length; j++)
        area -= Math.abs(
          T.ShapeUtils.area(pts.slice(holes[j], holes[j + 1] || pts.length)),
        );
      let f = floors || Math.max(1, Math.round(given / 3.2));
      if (!given && !floors)
        f =
          type === 1
            ? 2
            : area < 55
              ? 1
              : area < 140
                ? 1 + (c.pop > 210 ? 1 : 0)
                : area < 380
                  ? 2 + (c.pop > 400 ? 1 : 0)
                  : type === 2
                    ? 4
                    : 3;
      let h = given || f * 3.2,
        topY = y + h,
        shade = tones[Math.floor(id * tones.length)],
        rate =
          type === 1 || area < 40 || area > 900 || c.wet > 0.4
            ? 0
            : Math.min(10, 3.4 + 7 * c.built);
      function vertex(p, py, a, b, high) {
        arr.push(p.x, py, p.y);
        colors.push(shade.r, shade.g, shade.b);
        uv.push(a, b);
        extra.push(high, id, rate);
      }
      let first = arr.length / 3;
      for (let p of pts) vertex(p, topY, p.x, p.y, 1);
      if (pts.length === 4 && !holes.length)
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      else {
        let ends = [0, ...holes, pts.length],
          rs = ends.slice(1).map((e, k) => pts.slice(ends[k], e));
        for (let tri of T.ShapeUtils.triangulateShape(rs[0], rs.slice(1)))
          indices.push(...tri.map((a) => a + first));
      }
      let at = 0;
      for (let end of [...holes, pts.length]) {
        for (let j = at; j < end; j++) {
          let p = pts[j],
            q = pts[j + 1 === end ? at : j + 1],
            width = q.distanceTo(p),
            k = arr.length / 3;
          let a = Math.min(y, ground(p.x, p.y)) - 0.6,
            b = Math.min(y, ground(q.x, q.y)) - 0.6;
          vertex(p, a, 0, (a - y) / 3.2, 0);
          let span =
            width < 4 ? -width : Math.max(1, Math.round(width / 4.8)) * 4.8;
          vertex(q, b, span, (b - y) / 3.2, 0);
          vertex(q, topY, span, h / 3.2, 1);
          vertex(p, topY, 0, h / 3.2, 1);
          indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
          if (close && width > 3.2 && area > 32) {
            const angle = -Math.atan2(q.y - p.y, q.x - p.x);
            const edge = (Y, L, H, D, col) =>
              trims.push([
                (p.x + q.x) * 0.5,
                Y,
                (p.y + q.y) * 0.5,
                L,
                H,
                D,
                col,
                angle,
              ]);
            edge(topY + 0.105, width + 0.13, 0.26, 0.24, "#efe4cc");
            if (h > 2.7)
              edge(
                y + 2.36,
                width + 0.05,
                0.13,
                id > 0.42 ? 1.34 : 0.42,
                id > 0.72 ? "#6b493b" : "#d1ccbc",
              );
            for (let Y = y + 3.2; Y < topY - 0.45; Y += 3.2) {
              const balcony = id < 0.46 && width > 5 && width < 23;
              edge(Y, width + 0.15, 0.18, balcony ? 1.76 : 0.39, "#ede0cb");
              if (balcony) {
                edge(Y + 0.43, width - 0.14, 0.68, 1.6, "#678089");
                edge(Y + 0.79, width, 0.07, 1.67, "#c8c9bc");
              }
            }
          }
        }
        at = end;
      }
      if (
        lod <= 0 &&
        id > 0.79 &&
        area > 65 &&
        w < 35 &&
        d < 35 &&
        pts.length === 4
      )
        tanks.push([x, topY + 0.66, z, 1.52, 1.32, 1.52, "#42464c"]);
      ranges.push(indices.length / 3);
      info.push({
        x,
        z,
        h,
        w,
        d,
        f,
        area,
        y,
        type: ["Building", "Industry", "Commercial", "Education", "Health"][
          type
        ],
        basis: given
          ? "Overture height"
          : floors
            ? "Derived from floors"
            : "Estimated height",
        rate,
        id,
      });
    }
    function geometry(pos, col, ind, mat) {
      let g = new T.BufferGeometry();
      for (let [name, a, stride] of [
        ["position", pos, 3],
        ["color", col, 3],
        ...(mat === roadMat ? [["uv", laneUV, 2]] : []),
        ...(mat === atrium
          ? [
              ["uv", uv, 2],
              ["extra", extra, 3],
            ]
          : []),
      ])
        g.setAttribute(name, new T.Float32BufferAttribute(a, stride));
      g.setIndex(ind);
      g.computeVertexNormals();
      let mesh = new T.Mesh(g, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }
    let buildings = geometry(arr, colors, indices, atrium);
    buildings.castShadow = true;
    buildings.customDepthMaterial = shadowMat;
    buildings.userData = { ranges, info };
    const kerb = new C("#adaba3"),
      road = new C("#525559"),
      stripe = new C("#e8e5d8"),
      track = new C("#635e56");
    for (let [x, z, a, b, w, k, bridge] of groups.get(u * 100 + v) || []) {
      let len = Math.hypot(a - x, b - z);
      if (len < 0.1 || (lod === 2 && !major.has(k))) continue;
      let dx = (a - x) / len,
        dz = (b - z) / len;
      function strip(t, r, side, width, h, color) {
        let i = pavement.length / 3;
        for (let [l, o] of [
          [t, -1],
          [t, 1],
          [r, 1],
          [r, -1],
        ]) {
          let X = x + l * dx - (side + (o * width) / 2) * dz,
            Z = z + l * dz + (side + (o * width) / 2) * dx;
          pavement.push(X, ground(X, Z) + h + (bridge ? 0.24 : 0), Z);
          laneUV.push(
            Math.abs(side) > w * 0.5
              ? 2 + Math.abs(side + (o * width) / 2)
              : ((side + (o * width) / 2) * 2) / w,
            l,
          );
          roadcolors.push(color.r, color.g, color.b);
        }
        ri.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
      for (let t = 0; t < len; t += 24)
        strip(
          t - 0.34,
          Math.min(t + 24, len) + 0.34,
          0,
          w,
          0.25,
          k === "rail" ? track : road,
        );
      if (k === "rail" && lod <= 0)
        for (let t = 0; t < len; t += 10)
          for (let side of [-0.8, 0.8])
            strip(t, Math.min(len, t + 10), side, 0.24, 0.32, kerb);
      if (major.has(k) && lod <= 0) {
        for (let t = 0; t < len; t += 10)
          strip(t, Math.min(len, t + 4), 0, 0.2, 0.32, stripe);
        if (len > 10) {
          for (let sign of [-1, 1]) {
            for (let t = 2; t < len - 2; t += 12) {
              const next = Math.min(t + 12, len - 2);
              strip(t, next, sign * w * 0.452, 0.12, 0.301, stripe);
              if (close)
                strip(t, next, sign * (w * 0.5 + 0.58), 1.16, 0.4, kerb);
            }
            if (close)
              for (let t = 2; t < len - 2; t += 2)
                strip(
                  t,
                  Math.min(len - 2, t + 2),
                  sign * w * 0.501,
                  0.19,
                  0.43,
                  t % 4 ? road : stripe,
                );
          }
          if (close && len > 48 && hash(x, z) > 0.73) {
            for (let side = -w * 0.42; side < w * 0.42; side += 1)
              strip(4, 6.4, side, 0.53, 0.33, stripe);
          }
        }
        for (let t = 10; t < len; t += 28) {
          let X = x + t * dx - dz * (w / 2 + 0.18),
            Z = z + t * dz + dx * (w / 2 + 0.18),
            y = ground(X, Z);
          posts.push([X, y + 3.5, Z, 1, 7, 1, "#444645"]);
          trims.push([
            X + dz * 0.72,
            y + 7,
            Z - dx * 0.72,
            1.59,
            0.11,
            0.11,
            "#41464e",
            Math.atan2(dx, dz),
          ]);
          lamps.push([
            X + dz * 1.46,
            y + 7,
            Z - dx * 1.46,
            0.66,
            0.18,
            0.55,
            "#ffffff",
          ]);
          if (!bridge) {
            const seed = hash(X, Z),
              sign = seed < 0.61 ? -1 : 1;
            let tx = x + dx * (t - 5.8) - dz * sign * (w * 0.5 + 1.19),
              tz = z + dz * (t - 5.8) + dx * sign * (w * 0.5 + 1.19),
              H = ground(tx, tz),
              size = 0.8 + 0.43 * hash(Z, X);
            if (!onWater(tx, tz)) {
              if (seed > 0.62 || seed < 0.21)
                palms.push([tx, H, tz, size, size, size, "#ffffff", seed * 11]);
              else {
                posts.push([tx, H + 2, tz, 1.6, 4, 1.6, "#6c5440"]);
                canopy.push([
                  tx,
                  H + 4.45 * size,
                  tz,
                  6 * size,
                  4.8 * size,
                  5.8 * size,
                  seed > 0.42 ? "#83ac47" : "#719044",
                  seed * 9,
                ]);
              }
            }
          }
          if (
            !onWater(X, Z) &&
            cover[
              Math.floor((Z + 10000) / 10) * 2000 + Math.floor((X + 10000) / 10)
            ] !== 80
          )
            gardens.push([
              X + dz * -0.96,
              y + 3.4,
              Z + dx * 0.96,
              4,
              5.7,
              4,
              "#4c892d",
            ]);
        }
      }
    }
    if (ri.length) geometry(pavement, roadcolors, ri, roadMat);
    let delta = lod <= 0 ? 10 : lod === 1 ? 20 : 40;
    for (let x = ox + 5; x < ox + 500; x += delta)
      for (let z = oz + 5; z < oz + 500; z += delta) {
        let h = hash(x, z);
        if (
          onWater(x, z) ||
          cover[
            Math.floor((z + 10000) / 10) * 2000 + Math.floor((x + 10000) / 10)
          ] !== 10
        )
          continue;
        let tx = x + (hash(z, x) - 0.5) * 8.9,
          tz = z + (hash(x + 15, z + 8) - 0.5) * 8.9;
        if (onWater(tx, tz) || onRoad(tx, tz)) continue;
        let y = ground(tx, tz),
          w = 4.7 + h * 5.25,
          kind = hash(z + 22, x - 7);
        canopy.push([
          tx,
          y + w * 0.57,
          tz,
          w,
          w * (0.64 + kind * 0.33),
          w * (1.09 - 0.32 * kind),
          kind < 0.4 ? "#588033" : kind < 0.8 ? "#80a54b" : "#498445",
          h * 9,
        ]);
        if (lod <= 0) posts.push([tx, y + 1.65, tz, 2, 3.3, 2, "#654c33"]);
      }
    if (lod <= 0)
      for (let x = ox + 3; x < ox + 500; x += 6)
        for (let z = oz + 3; z < oz + 500; z += 6) {
          if (
            onWater(x, z) ||
            !(
              onWater(x + 7, z) ||
              onWater(x - 7, z) ||
              onWater(x, z + 7) ||
              onWater(x, z - 7)
            ) ||
            onRoad(x, z)
          )
            continue;
          const seed = hash(x, z),
            w = 1.6 + seed * 3.4,
            y = ground(x, z);
          if (seed < 0.22) continue;
          canopy.push([
            x,
            y + 0.19 * w,
            z,
            w * 1.32,
            w * 0.53,
            w * 1.32,
            seed > 0.55 ? "#94aa52" : "#667c32",
            seed * 5,
          ]);
          if (seed > 0.957)
            palms.push([x, y, z, 0.87, 0.87, 0.87, "#ffffff", seed * 121]);
        }
    instances(pole, treeMat, posts, group);
    instances(
      lod <= 0 ? detailed : leaf,
      lod <= 0 ? leafMat : treeMat,
      canopy,
      group,
    );
    instances(palmGeom, leafMat, palms, group);
    instances(box, treeMat, trims, group);
    const halo = makeGlow(lamps, group);
    let lamp = instances(box, bulb, lamps, group),
      green = instances(leaf, treeMat, gardens, group);
    let tank = instances(box, treeMat, tanks, group);
    group.userData = { lod, halo, lamp, green, tank, buildings };
    scene.add(group);
    renderer.shadowMap.needsUpdate = true;
    return group;
  }

  const drops = new T.BufferGeometry(),
    rainArray = [];
  for (let i = 0; i < 4200; i++) {
    let x = r() * 900 - 450,
      z = r() * 900 - 450,
      y = r() * 600 - 300;
    rainArray.push(x, y, z, x + 0.6, y - 6, z);
  }
  drops.setAttribute("position", new T.Float32BufferAttribute(rainArray, 3));
  let rain = new T.LineSegments(
    drops,
    new T.LineBasicMaterial({
      color: 0xdeefff,
      transparent: true,
      opacity: 0.36,
    }),
  );
  scene.add(rain);
  let lightID = 1;
  function lighting(i) {
    lightID = i;
    let [dir, power, hemi, hor, sky, ex, fog, lit] = [
      [[-1, 0.76, 0.35], 2.45, 1.85, 0xfff3dd, 0x5ea5e4, 1, 0.00038, 0],
      [[0.4, 1, -0.3], 2.9, 1.8, 0xe0f2ff, 0x438bcf, 1, 0.00033, 0],
      [
        [-0.51, 0.081, -1],
        6.15,
        1.8,
        0xffd7aa,
        0x558bd1,
        1.04,
        0.000345,
        0.055,
      ],
      [[-1, 0.9, -0.4], 0.8, 2, 0xd4dedf, 0x859aa9, 1, 0.00055, 0.12],
      [[-1, 0.9, -0.4], 0.45, 1.45, 0xb0c5ce, 0x627886, 1, 0.00077, 0.43],
      [[-0.63, 0.04, -1], 3.66, 1.18, 0xf69a6b, 0x293c82, 1.04, 0.00048, 0.79],
      [[1, 0.4, 1], 0.42, 0.57, 0x35476a, 0x060d24, 1, 0.00045, 1],
    ][i];
    night.value = lit;
    weather.value = i === 3 ? 0.62 : i === 4 ? 1 : 0;
    rain.visible = i === 4;
    sunDir.value.set(...dir).normalize();
    sun.position.copy(sunDir.value).multiplyScalar(1550);
    sun.intensity = power;
    sun.color.set(
      i === 2 ? 0xffcb8f : i === 5 ? 0xff965d : i === 6 ? 0x87b4ff : 0xfff3df,
    );
    ambient.color.set(
      i === 2 ? 0xb8d6ff : i === 5 ? 0x929be7 : i === 6 ? 0x6597ef : 0xdbeaff,
    );
    ambient.groundColor.set(i === 6 ? 0x747194 : 0xb1a488);
    ambient.intensity = hemi;
    scene.environmentIntensity = 0.48 - lit * 0.44;
    scene.fog.color.set(
      i === 2 ? 0xd7b8a4 : i === 5 ? 0xb68a8c : i === 6 ? 0x364e83 : hor,
    );
    scene.fog.density = fog;
    horizon.value.set(hor);
    zenith.value.set(sky);
    renderer.toneMappingExposure = ex;
    renderer.shadowMap.needsUpdate = true;
  }
  let W,
    H,
    adaptive = 1,
    slow = 0,
    fast = 0;
  let dividerRatio = 0.5;
  // Both passes share the pose, zoom and vertical field of view. Only
  // horizontal coverage varies so a narrower viewport never squeezes the map.
  function projectWidth(width) {
    let aspect = width / H;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    top.left = -1100 * aspect;
    top.right = 1100 * aspect;
    top.updateProjectionMatrix();
  }
  function resize() {
    W = el.clientWidth;
    H = el.clientHeight;
    if (!W || !H) return;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, [0.8, 1, 1.45, 2][quality]) * adaptive,
    );
    renderer.setSize(W, H);
    cam.fov = comparison ? 55 : mode === "Street" ? 59 : 42;
    top.top = 1100;
    top.bottom = -1100;
    projectWidth(
      W * (comparison ? Math.max(dividerRatio, 1 - dividerRatio) : 1),
    );
  }
  function profile(q) {
    adaptive = 1;
    quality = q;
    renderer.shadowMap.enabled = q > 0;
    sun.shadow.mapSize.setScalar([512, 1024, 2048, 4096][q]);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    renderer.shadowMap.needsUpdate = true;
    resize();
  }
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (
      !document.querySelector("dialog[open]") &&
      ["w", "a", "s", "d"].includes(e.key) &&
      !e.metaKey &&
      !e.ctrlKey
    )
      keys.add(e.key);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key));
  window.addEventListener("blur", () => keys.clear());
  let mode = "Orbit",
    transition = null,
    flySpeed = 0.065;
  function move(p, t, instant = false) {
    transition = {
      p,
      t,
      arc: Math.min(
        440,
        Math.max(0, (p.distanceTo(cam.position) - 170) * 0.071),
      ),
      a: cam.position.clone(),
      b: controls.target.clone(),
      u:
        instant || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : 0,
    };
  }
  const fleet = traffic(scene, night);
  let movers = routes.flatMap((a, i) => {
    let n = Math.ceil(a.len / 76);
    return Array.from({ length: n }, (_, j) => ({
      len: a.len,
      dist: a.dist,
      pts: a.pts,
      w: a.w,
      type: a.type,
      i: i * 19 + j,
      t: a.len * ((j + ((i * 0.618) % 1)) / n),
      speed: 0,
      segment: 1,
    }));
  });
  let busColor = new C("#1ee7c0"),
    carColors = [
      "#d9dfdf",
      "#cbd0d4",
      "#eff4ed",
      "#bc4b34",
      "#3e688d",
      "#ecb63c",
    ].map((v) => new C(v));
  function tick(dt) {
    for (let v of movers) {
      let t = v.i % 2 ? v.t : v.len - v.t,
        j = v.segment;
      while (j > 1 && v.dist[j - 1] > t) j--;
      while (j < v.dist.length - 1 && v.dist[j] < t) j++;
      v.segment = j;
      let [x, z] = v.pts[j - 1],
        [a, b] = v.pts[j],
        q = Math.max(0.01, v.dist[j] - v.dist[j - 1]),
        dx = (a - x) / q,
        dz = (b - z) / q;
      let side = (v.i % 2 ? 1 : -1) * v.w * 0.22;
      v.x = x + dx * (t - v.dist[j - 1]) + dz * side;
      v.z = z + dz * (t - v.dist[j - 1]) - dx * side;
      v.rot = Math.atan2(dx, dz) + (v.i % 2 ? 0 : pi);
      let k = index(v.x, v.z);
      v.k = k;
      let limit =
        state.water[k] >= 0.24
          ? 0
          : (v.type === "trunk" ? 13 : 9) / (1 + state.field[k * 4 + 3]);
      v.speed += clamp(limit - v.speed, -6 * dt, 3 * dt);
      v.t = (v.t + dt * v.speed) % v.len;
    }
  }
  function vehicles(s) {
    const counts = [0, 0, 0];
    for (let pass = 0; pass < 2; pass++)
      for (let v of movers) {
        const d =
          Math.abs(v.x - cam.position.x) + Math.abs(v.z - cam.position.z);
        if (
          (pass === 0) !== d < 650 ||
          d > 2450 ||
          v.k == null ||
          s.water[v.k] >= 0.24
        )
          continue;
        let bus = v.i % 13 === 0 || (v.i % 9 === 0 && s.p[2] > 0.4);
        if (!bus && v.i % 20 < 8 * s.p[2]) continue;
        let type = bus ? 1 : v.i % 5 === 0 ? 2 : 0,
          cars = fleet[type],
          n = counts[type];
        if (n >= cars.instanceMatrix.count) continue;
        dummy.position.set(v.x, ground(v.x, v.z) + 0.28, v.z);
        dummy.rotation.set(0, v.rot, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        cars.setMatrixAt(n, dummy.matrix);
        cars.setColorAt(n, bus ? busColor : carColors[v.i % 6]);
        counts[type]++;
      }
    for (let [i, cars] of fleet.entries()) {
      cars.count = counts[i];
      cars.userData.contact.count = cars.count;
      cars.instanceMatrix.needsUpdate = true;
    }
    for (let cars of fleet)
      if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
  }
  const edgeMark = new T.InstancedMesh(
    box,
    new T.MeshBasicMaterial({ color: 0xff654b }),
    cells.length,
  );
  edgeMark.frustumCulled = false;
  scene.add(edgeMark);
  const cache = new Map(),
    frustum = new T.Frustum(),
    clip = new T.Matrix4();
  let serial = 0;
  function updateTiles() {
    serial++;
    let active = 0,
      queue = [];
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const target = controls.target,
      range = cam.position.distanceTo(target);
    for (let group of cache.values()) group.visible = false;
    if (
      (style === 0 || style === 4 || style === 5) &&
      camera === cam &&
      range < 8800
    ) {
      for (let tile of footprints.tiles) {
        let [u, v] = tile,
          x = u * 500 + 250,
          z = v * 500 + 250,
          d = Math.hypot(x - target.x, z - target.z);
        if (d > [1900, 2850, 3800, 4700][quality] + range * 0.1) continue;
        if (
          !frustum.intersectsSphere(
            new T.Sphere(new V(x, ground(x, z) + 10, z), 390),
          )
        )
          continue;
        let id = u * 100 + v,
          g = cache.get(id),
          lod =
            d < [520, 850, 1350, 1750][quality] && range < 3000
              ? 0
              : d < 2300 && range < 4700
                ? 1
                : 2;
        if (
          lod === 0 &&
          quality >= 1 &&
          Math.hypot(x - cam.position.x, z - cam.position.z) < 680
        )
          lod = -1;
        if (g) {
          g.visible = true;
          g.userData.last = serial;
          active++;
        }
        if (!g || g.userData.lod !== lod)
          queue.push({ tile, lod, id, d: d + (g ? 550 : 0) });
      }
    }
    queue.sort((a, b) => a.d - b.d);
    function evict(k) {
      let g = cache.get(k);
      scene.remove(g);
      for (let mesh of g.children) {
        if (mesh.isInstancedMesh) mesh.dispose();
        else mesh.geometry.dispose();
      }
      cache.delete(k);
    }
    let start = performance.now();
    for (let a of queue.slice(0, 6)) {
      if (cache.has(a.id)) evict(a.id);
      let g = makeTile(a.tile, a.lod);
      g.userData.last = serial;
      cache.set(a.id, g);
      if (performance.now() - start > 10) break;
    }
    if (cache.size > 165)
      for (let [k, g] of cache) {
        if (g.userData.last < serial - 8) evict(k);
      }
    return active;
  }
  const layerMaps = new Map();
  function surfaceData(s) {
    let item = layerMaps.get(s);
    if (item && item.layer === layer) return item.tex;
    if (item) {
      item.tex.dispose();
      item.depth?.dispose();
    }
    let [, , lo, hi, pal] = layers[layer],
      colors = pal.map((c) => new C(c)),
      data = new Uint8Array(6400 * 4);
    for (let c of cells) {
      let a =
          clamp((read(s, layer, c.x, c.z) - lo) / (hi - lo)) *
          (colors.length - 1),
        i = Math.floor(a);
      let color = colors[i]
        .clone()
        .lerp(colors[Math.min(i + 1, colors.length - 1)], a - i);
      if (layer === 19) {
        const t = spatial(s).iso[c.id];
        color = Number.isFinite(t)
          ? colors[Math.min(4, Math.floor(t / 5))]
          : new C("#22242b");
      }
      data.set([color.r * 255, color.g * 255, color.b * 255, 255], c.id * 4);
    }
    let tex = new T.DataTexture(data, 80, 80, T.RGBAFormat);
    tex.magFilter = tex.minFilter = [2, 3, 5, 15, 19, 20, 21].includes(layer)
      ? T.NearestFilter
      : T.LinearFilter;
    tex.needsUpdate = true;
    let depth;
    if (layer === 2) {
      depth = new T.DataTexture(
        new Float32Array(s.water),
        80,
        80,
        T.RedFormat,
        T.FloatType,
      );
      depth.needsUpdate = true;
    }
    if (layerMaps.size >= 4) {
      let k = layerMaps.keys().next().value;
      layerMaps.get(k).tex.dispose();
      layerMaps.get(k).depth?.dispose();
      layerMaps.delete(k);
    }
    layerMaps.set(s, { tex, layer, depth });
    return tex;
  }
  const arrowShape = new T.Shape();
  arrowShape.moveTo(-0.55, -0.045);
  for (const [x, y] of [
    [0.08, -0.045],
    [0.08, -0.17],
    [0.49, 0],
    [0.08, 0.17],
    [0.08, 0.045],
    [-0.55, 0.045],
  ])
    arrowShape.lineTo(x, y);
  arrowShape.closePath();
  const arrows = new T.InstancedMesh(
    new T.ShapeGeometry(arrowShape).rotateX(-pi / 2),
    new T.MeshBasicMaterial({
      color: 0x101c30,
      side: T.DoubleSide,
      depthTest: false,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
    cells.length,
  );
  scene.add(arrows);
  arrows.frustumCulled = false;
  arrows.renderOrder = 10;
  let previousWind = null;
  function apply(s) {
    thermal.value = layer === 3 ? opacity : 0;
    arrows.visible = layer === 18;
    if (arrows.visible && previousWind !== s) {
      const f = spatial(s);
      for (let c of cells) {
        const i = c.id;
        dummy.position.set(c.x, c.y - 389, c.z);
        dummy.rotation.set(0, -Math.atan2(f.v[i], f.u[i]), 0);
        dummy.scale.setScalar(40 + f.wind[i] * 32);
        dummy.updateMatrix();
        arrows.setMatrixAt(i, dummy.matrix);
      }
      arrows.instanceMatrix.needsUpdate = true;
      previousWind = s;
    }
    state = s;
    growth.value = s.build;
    planning.value = style === 4 ? 1 : 0;
    solar.value = s.p[1];
    planting.value = s.p[0];
    dry.value = 1 - s.health;
    uniform.display.value = style;
    uniform.alphaMapView.value = layer > 0 && layer !== 16 ? opacity : 0;
    if (layer > 0 && layer !== 16) uniform.science.value = surfaceData(s);
    for (let g of cache.values())
      if (g.visible) {
        let { halo, lamp, green, tank } = g.userData;
        if (halo) halo.visible = night.value > 0.17;
        if (lamp) lamp.visible = night.value > 0.38;
        if (green)
          green.count = Math.round(green.instanceMatrix.count * s.p[0]);
        if (tank) tank.visible = s.build < 0.04;
      }
    for (let mesh of fleet)
      mesh.visible = (style === 0 || style === 4) && camera === cam;
    if (fleet[0].visible) vehicles(s);
    floodSheet.visible = edgeMark.visible = layer === 2;
    if (layer === 2) floodMat.uniforms.depths.value = layerMaps.get(s).depth;
    if (layer === 2) {
      let n = 0;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(21, 7, 21);
      for (let c of cells)
        if (s.water[c.id] >= 0.24 && c.links.length) {
          dummy.position.set(c.x, c.y - 396, c.z);
          dummy.updateMatrix();
          edgeMark.setMatrixAt(n++, dummy.matrix);
        }
      edgeMark.count = n;
      edgeMark.instanceMatrix.needsUpdate = true;
    }
  }
  function view(m, x = controls.target.x, z = controls.target.z, y = 0) {
    let wasTop = camera === top;
    mode = m;
    cam.fov = comparison ? 55 : m === "Street" ? 59 : 42;
    cam.updateProjectionMatrix();
    camera = m === "Map" ? top : cam;
    controls.object = camera;
    controls.enableRotate = m !== "Map";
    controls.maxPolarAngle = m === "Street" ? 1.71 : 1.535;
    if (m === "Map") {
      let dist = Math.max(3400, cam.position.distanceTo(controls.target));
      top.position.set(x, 25000, z + 0.01);
      controls.target.set(x, ground(x, z), z);
      top.zoom = clamp(2200 / (dist * 1.35), 0.09, 6);
      top.updateProjectionMatrix();
      transition = null;
    } else if (m === "Street") {
      let best = Infinity,
        choice;
      for (let a of routes)
        for (let j = 1; j < a.pts.length; j++) {
          let [u, v] = a.pts[j - 1],
            [b, c] = a.pts[j],
            len = Math.hypot(b - u, c - v),
            d = (x - u) ** 2 + (z - v) ** 2;
          if (d < best && len > 18) {
            best = d;
            choice = [u, v, (b - u) / len, (c - v) / len];
          }
        }
      let [u, v, a, b] = choice,
        h = ground(u, v);
      move(new V(u, h + 2.35, v), new V(u + a * 52, h + 6, v + b * 52));
    } else if (m === "Building")
      move(
        new V(x + 34, ground(x, z) + y + 23, z + 42),
        new V(x, ground(x, z) + y, z),
      );
    else if (m === "District") {
      let span = x < -10000 ? 2800 : 760,
        ht = ground(x, z);
      move(
        new V(x + span * 0.52, ht + span * 0.56, z + span * 0.85),
        new V(x, ht + 12, z),
      );
    } else if (m === "Station") {
      mode = "Orbit";
      let [ax, az] = landmarks["Coimbatore Junction"];
      move(
        new V(ax + 405, ground(ax, az) + 106, az + 575),
        new V(ax, ground(ax, az) + 11, az),
      );
    } else if (m === "Orbit" && !wasTop && !preserve) {
      move(
        new V(-650, 305, 3690),
        new V(-1590, ground(-1590, 2460) + 12, 2460),
      );
    } else if (m === "Flyover" || wasTop || preserve) {
      let span = wasTop ? clamp(2200 / top.zoom, 700, 6200) : 1550;
      move(
        new V(x + span * 0.65, ground(x, z) + span * 0.38, z + span * 0.73),
        new V(x, ground(x, z) + 25, z),
      );
    }
    preserve = false;
  }
  let preserve = false;
  function mapStyle(i) {
    style = i;
    preserve = true;
    if (i === 2) view("Map");
    else if (camera === top && (i === 0 || i === 4)) view("Orbit");
    preserve = false;
  }
  controls.addEventListener("start", () => {
    transition = null;
    if (mode === "Flyover") mode = "Orbit";
  });
  cam.position.set(-540, 381, 3760);
  controls.target.set(-1590, 36, 2460);
  view("Orbit");

  lighting(1);
  profile(2);
  let accum = 0,
    frames = 0,
    fps = 0,
    elapsed = 0;
  function render(dt, s, other) {
    let split = !!other;
    if (split !== comparison) {
      comparison = split;
      resize();
      state = null;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.info.reset();
    state = s;
    time.value += dt;
    accum += Math.min(0.16, dt);
    while (accum >= 1 / 30) {
      tick(1 / 30);
      accum -= 1 / 30;
    }
    if (transition) {
      let v = transition;
      v.u = Math.min(1, v.u + dt * 0.87);
      let k = v.u * v.u * (3 - 2 * v.u);
      cam.position.lerpVectors(v.a, v.p, k);
      controls.target.lerpVectors(v.b, v.t, k);
      cam.position.y += 4 * k * (1 - k) * v.arc;
      if (k === 1) transition = null;
    } else if (mode === "Flyover")
      cam.position
        .sub(controls.target)
        .applyAxisAngle(new V(0, 1, 0), dt * flySpeed)
        .add(controls.target);
    if (mode === "Street" && !transition && keys.size) {
      let front = cam.getWorldDirection(new V());
      front.y = 0;
      front.normalize();
      let offset = front
        .clone()
        .multiplyScalar(keys.has("w") - keys.has("s"))
        .addScaledVector(front.cross(cam.up), keys.has("d") - keys.has("a"))
        .multiplyScalar(dt * 13);
      let p = cam.position.clone().add(offset);

      if (Math.max(Math.abs(p.x), Math.abs(p.z)) < 10000) {
        offset.y = ground(p.x, p.z) + 2.35 - cam.position.y;
        cam.position.add(offset);
        controls.target.add(offset);
      }
    }
    controls.update();
    if (!transition && camera === cam && mode !== "Street") {
      let t = controls.target,
        h = ground(t.x, t.z);
      if (Math.abs(t.y - h) > 100) t.y = h + 16;
      cam.position.y = Math.max(
        cam.position.y,
        ground(cam.position.x, cam.position.z) + 3,
      );
    }
    const distance = cam.position.distanceTo(controls.target);
    scene.fog.density =
      camera === top
        ? 0
        : [0.000101, 0.000089, 0.000159, 0.00014, 0.00025, 0.000137, 0.000148][
            lightID
          ] * clamp(2200 / distance, 0.32, 1);
    const cut = Math.round(W * dividerRatio);
    if (split) projectWidth(Math.max(cut, W - cut));
    let active = updateTiles();
    if (
      sun.target.position.distanceTo(controls.target) >
        (distance < 270 ? 36 : 150) ||
      Math.abs(
        sun.shadow.camera.right -
          (distance < 270 ? 145 : distance < 790 ? 470 : 1100),
      ) > 0.1 ||
      renderer.shadowMap.needsUpdate
    ) {
      sun.target.position.copy(controls.target);
      const focus = distance < 270 ? 145 : distance < 790 ? 470 : 1100;
      Object.assign(sun.shadow.camera, {
        left: -focus,
        right: focus,
        top: focus,
        bottom: -focus,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = focus / 2600;
      sun.position.copy(sunDir.value);
      sun.position.y = Math.max(0.24, sun.position.y);
      sun.position.normalize().multiplyScalar(1550).add(controls.target);
      renderer.shadowMap.needsUpdate = true;
    }
    sky.position.copy(camera.position);
    rain.position.copy(camera.position);
    rain.position.y -= (time.value * 86) % 100;
    renderer.setScissorTest(split);

    for (let j = 0; j <= (split ? 1 : 0); j++) {
      apply(j ? other : s);
      if (!j)
        reflectCity(
          cam,
          quality >= 2 &&
            camera === cam &&
            style === 0 &&
            !split &&
            distance < 6100 &&
            distance > 120,
          ground(
            cam.position.x * 0.35 + controls.target.x * 0.65,
            cam.position.z * 0.35 + controls.target.z * 0.65,
          ),
          renderer.shadowMap.needsUpdate,
        );
      const left = j ? cut : 0,
        w = split ? (j ? W - cut : cut) : W;
      if (split) projectWidth(w);
      renderer.setScissor(left, 0, w, H);
      renderer.setViewport(left, 0, w, H);
      renderer.render(scene, camera);
    }
    frames++;
    elapsed += dt;
    if (elapsed >= 1) {
      fps = frames / elapsed;
      frames = elapsed = 0;
      slow = fps < 23 ? slow + 1 : 0;
      fast = fps > 50 ? fast + 1 : 0;
      if (slow >= 3 && adaptive > 0.66) {
        adaptive -= 0.12;
        slow = 0;
        resize();
      }
      if (fast >= 8 && adaptive < 1) {
        adaptive = Math.min(1, adaptive + 0.12);
        fast = 0;
        resize();
      }
    }
    return {
      fps,
      calls: renderer.info.render.calls,
      tris: renderer.info.render.triangles,
      active,
    };
  }
  function project(x, y, z) {
    let v = new V(x, y, z).project(camera);
    return [(W * (1 + v.x)) / 2, (H * (1 - v.y)) / 2, v.z];
  }

  function inspect(x, y) {
    let ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - 2 * y), camera);
    let hits = ray.intersectObjects(
      [...cache.values()]
        .filter((g) => g.visible)
        .map((g) => g.userData.buildings),
      false,
    );
    if (hits.length) {
      let hit = hits[0],
        { ranges, info } = hit.object.userData,
        id = ranges.findIndex((f) => hit.faceIndex < f);
      let b = info[id];
      if (b) return { ...b, added: Math.max(0, state.build - b.id) * b.rate };
    }
    let p = ray.intersectObjects(land, false)[0]?.point;
    if (p && Math.max(Math.abs(p.x), Math.abs(p.z)) < 10000)
      return { x: p.x, z: p.z };
  }
  return {
    view,
    mapStyle,
    home() {
      camera = cam;
      controls.object = cam;
      view("Orbit");
    },
    lighting,
    render,
    profile,
    inspect,
    project,
    resize,
    splitAt(fraction) {
      dividerRatio = clamp(fraction, 0.22, 0.78);
    },
    get span() {
      return camera === top
        ? 2200 / top.zoom
        : 2 *
            Math.tan((cam.fov * pi) / 360) *
            cam.position.distanceTo(controls.target);
    },
    remember() {
      return {
        mode,
        pos: camera.position.clone(),
        target: controls.target.clone(),
        zoom: top.zoom,
      };
    },
    restore(saved) {
      mode = saved.mode;
      camera = mode === "Map" ? top : cam;
      controls.object = camera;
      controls.enableRotate = mode !== "Map";
      controls.maxPolarAngle = mode === "Street" ? 1.71 : 1.535;
      transition = null;
      top.zoom = saved.zoom;
      camera.position.copy(saved.pos);
      controls.target.copy(saved.target);
      resize();
      controls.update();
      renderer.shadowMap.needsUpdate = true;
    },
    get mode() {
      return mode;
    },
    get angle() {
      return controls.getAzimuthalAngle();
    },
    zoom(k) {
      if (camera === top) {
        top.zoom = clamp(top.zoom * k, 0.09, 10);
        top.updateProjectionMatrix();
      } else
        cam.position
          .sub(controls.target)
          .multiplyScalar(1 / k)
          .add(controls.target);
    },
    speed(k) {
      flySpeed = k;
    },
    layer(i, o) {
      layer = i;
      opacity = o;

      state = null;
    },
    north() {
      if (camera !== top)
        move(
          controls.target.clone().add(new V(0, 320, 530)),
          controls.target.clone(),
        );
    },
    canvas: renderer.domElement,
  };
}
