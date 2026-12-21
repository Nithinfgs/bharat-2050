import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Build a single reusable mesh for each population of street objects.
function part(g, c, channel = 0) {
  if (g.index) g = g.toNonIndexed();
  const count = g.attributes.position.count,
    colors = new Float32Array(count * 3),
    color = new T.Color(c);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setAttribute(
    "kind",
    new T.BufferAttribute(new Float32Array(count).fill(channel), 1),
  );
  return g;
}
export function traffic(scene, night) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.43,
    metalness: 0.15,
  });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night });
    s.vertexShader =
      "attribute float kind;varying float type;\n" +
      s.vertexShader.replace(
        "#include <color_vertex>",
        `#include <color_vertex>
  if(kind<.5)vColor.xyz=color;
  type=kind;`,
      );
    s.fragmentShader =
      "varying float type;uniform float night;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  if(type>1.5){
   totalEmissiveRadiance+=type>2.5?vec3(3.,.04,.015)*(.25+night):vec3(2.,2.6,3.)*(.16+2.*night);
  }`,
      );
  };
  const fleet = [];
  const contactMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 tex; void main(){vec2 v=abs(tex-.5)*2.;float d=pow(v.x,3.)+pow(v.y,3.); gl_FragColor=vec4(.012,.016,.026,.69*(1.-smoothstep(.09,1.,d)));}`,
  });

  for (let id = 0; id < 3; id++) {
    const bus = id === 1,
      auto = id === 2;
    let arr = [];
    const panel = (x, y, z, w, h, d, c, k = 0) =>
      arr.push(part(new T.BoxGeometry(w, h, d).translate(x, y, z), c, k));
    let W = auto ? 1.38 : bus ? 2.42 : 1.8,
      D = auto ? 2.8 : bus ? 10 : 4.16,
      H = bus ? 3 : auto ? 1.85 : 1.52;

    // Eight vertices around each horizontal slice allow a sloping glasshouse,
    // a curved nose and a narrower roof without subdividing distant surfaces.
    function body(rings, col, kind) {
      let arrV = [],
        prev;
      for (let [y, w, d, mid] of rings) {
        let x = w / 2,
          z = d / 2,
          b = Math.min(0.16, x * 0.23);
        let loop = [
          [-x + b, y, mid + z],
          [x - b, y, mid + z],
          [x, y, mid + z - b],
          [x, y, mid - z + b],
          [x - b, y, mid - z],
          [-x + b, y, mid - z],
          [-x, y, mid - z + b],
          [-x, y, mid + z - b],
        ];
        if (prev)
          for (let i = 0; i < 8; i++) {
            let n = (i + 1) % 8;
            arrV.push(
              ...prev[i],
              ...prev[n],
              ...loop[i],
              ...loop[i],
              ...prev[n],
              ...loop[n],
            );
          }
        prev = loop;
      }
      for (let i = 1; i < 7; i++)
        arrV.push(...prev[0], ...prev[i], ...prev[i + 1]);
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(arrV, 3));
      g.setAttribute(
        "uv",
        new T.Float32BufferAttribute(
          new Float32Array((arrV.length * 2) / 3),
          2,
        ),
      );
      g.computeVertexNormals();
      arr.push(part(g, col, kind));
    }
    if (id === 0) {
      body(
        [
          [0.24, 1.61, 3.91, 0],
          [0.43, 1.8, 4.16, 0],
          [0.71, 1.8, 4.16, 0],
          [0.86, 1.73, 4.04, 0],
          [0.93, 1.71, 3.26, -0.29],
        ],
        "#ffffff",
        1,
      );
      body(
        [
          [0.88, 1.72, 3.2, -0.27],
          [1.42, 1.49, 1.96, -0.3],
        ],
        "#334852",
        0,
      );
      body(
        [
          [1.414, 1.52, 2.02, -0.3],
          [1.49, 1.44, 1.92, -0.32],
          [1.524, 1.24, 1.46, -0.33],
        ],
        "#ffffff",
        1,
      );
      for (let o of [-1, 1]) {
        panel(0.816 * o, 1.16, -0.33, 0.045, 0.56, 0.083, "#161d23");
        panel(0.91 * o, 1.03, 0.9, 0.21, 0.115, 0.14, "#212a31");
        panel(0.832 * o, 0.44, 0, 0.02, 0.07, 2.2, "#242627");
      }
      panel(0, 0.59, 2.086, 0.75, 0.225, 0.03, "#151b1f");
      for (let i = 0; i < 3; i++)
        panel(0, 0.525 + 0.067 * i, 2.108, 0.74, 0.012, 0.014, "#a6b3b3");
      panel(0, 0.35, 2.05, 1.26, 0.086, 0.021, "#131922");
      panel(0, 0.58, -2.087, 0.83, 0.034, 0.03, "#99acb1");
    } else {
      panel(0, 0.43, 0, W, 0.38, D, auto ? "#404040" : "#d6dbd9", auto ? 0 : 1);
      panel(
        0,
        0.7,
        0,
        W * 0.99,
        0.41,
        D * 0.99,
        auto ? "#f5ae2d" : "#ffffff",
        auto ? 0 : 1,
      );
      const cabin = bus ? D - 0.08 : 2.38,
        mid = bus ? 0 : -0.12;
      if (bus) panel(0, 1.01, 0, W, 0.55, D, "#ffffff", 1);
      panel(
        0,
        bus ? 1.98 : (H + 0.79) / 2,
        mid,
        W * 0.918,
        bus ? 1.36 : H - 0.79,
        cabin,
        "#203442",
      );
      panel(
        0,
        H - 0.09,
        mid,
        W * 0.94,
        0.19,
        cabin + 0.015,
        auto ? "#232223" : "#f5f6f7",
        auto ? 0 : 1,
      );
      for (let k = 0; k <= (bus ? 9 : 2); k++)
        panel(
          0,
          bus ? 1.98 : (H + 0.8) / 2,
          mid - cabin * 0.47 + (k * cabin * 0.94) / (bus ? 9 : 2),
          W * 0.93,
          bus ? 1.42 : H - 0.77,
          0.09,
          "#15191c",
        );
    }
    for (let sign of [-1, 1]) {
      panel(
        sign * W * 0.334,
        0.64,
        D * 0.5,
        W * 0.2,
        0.155,
        0.06,
        "#faf2d9",
        2,
      );
      panel(
        sign * W * 0.38,
        0.67,
        -D * 0.5,
        W * 0.16,
        0.21,
        0.055,
        "#d32c19",
        3,
      );
      panel(
        0,
        0.44,
        sign * (D * 0.5 + 0.022),
        0.44,
        0.135,
        0.03,
        auto || bus ? "#ffd442" : "#fff9e8",
      );
      for (let ax of [-1, 1]) {
        if (auto && ax === 1 && sign === 1) continue;
        const x = auto && ax === 1 ? 0 : sign * (W * 0.49 - 0.062),
          R = auto ? 0.245 : bus ? 0.44 : 0.324;
        arr.push(
          part(
            new T.CylinderGeometry(R, R, 0.21, 10)
              .rotateZ(Math.PI / 2)
              .translate(x, R, ax * D * 0.325),
            "#121416",
          ),
        );
        arr.push(
          part(
            new T.CylinderGeometry(R * 0.52, R * 0.52, 0.23, 9)
              .rotateZ(Math.PI / 2)
              .translate(x, R, ax * D * 0.325),
            "#989c9b",
          ),
        );
      }
    }
    let mesh = new T.InstancedMesh(
      mergeGeometries(arr),
      material,
      bus ? 144 : 1000,
    );
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    const shadow = new T.Mesh(
      new T.PlaneGeometry(W * 1.74, D * 1.43)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.078, 0),
      contactMat,
    );
    // The instanced plane shares the traffic transforms and draws in one pass.
    const base = new T.InstancedMesh(
      shadow.geometry,
      contactMat,
      mesh.instanceMatrix.count,
    );
    base.instanceMatrix = mesh.instanceMatrix;
    base.frustumCulled = false;
    mesh.add(base);
    mesh.userData.contact = base;
    fleet.push(mesh);
    scene.add(mesh);
  }
  return fleet;
}

export function crown() {
  const pieces = [];
  for (let i = 0; i < 9; i++) {
    let a = i * 2.4,
      r = i < 7 ? 0.28 : 0.08,
      h = i < 7 ? Math.sin(i * 4) * 0.085 : 0.2;
    let g = new T.IcosahedronGeometry(0.24 + 0.05 * Math.sin(i), 0);
    g.scale(1, 0.92, 1).translate(Math.cos(a) * r, h, Math.sin(a) * r);
    pieces.push(part(g, i > 6 ? "#eeffb5" : i % 2 ? "#c3da99" : "#a4c493"));
  }
  return mergeGeometries(pieces);
}
export function palm() {
  const parts = [
    part(
      new T.CylinderGeometry(0.094, 0.205, 7.8, 7).translate(0, 3.86, 0),
      "#796147",
    ),
  ];
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4,
      reach = 2.5 + (j % 4) * 0.27,
      rise = 1.4 + (j % 5) * 0.6;
    const positions = [];
    for (let k = 0; k < 9; k++) {
      const point = (k, s) => {
        let t = k / 9,
          x = t * reach,
          z = s * 0.54 * Math.pow(Math.sin(t * Math.PI), 0.6);
        return [
          x * Math.cos(a) - z * Math.sin(a),
          7.72 + rise * t - 3.56 * t * t - 0.13 * Math.abs(s),
          x * Math.sin(a) + z * Math.cos(a),
        ];
      };
      for (let sign of [-1, 1])
        positions.push(
          ...point(k, 0),
          ...point(k, sign),
          ...point(k + 1, 0),
          ...point(k + 1, 0),
          ...point(k, sign),
          ...point(k + 0.7, sign),
        );
    }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        new Float32Array((positions.length * 2) / 3),
        2,
      ),
    );
    g.computeVertexNormals();
    parts.push(part(g, ["#65813a", "#4d6f29", "#809243", "#487235"][j % 4]));
  }
  return mergeGeometries(parts);
}
export function streetGlow(night) {
  const mat = new T.ShaderMaterial({
    uniforms: { night },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying float power;void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_Position.z-=.46;gl_PointSize=clamp(1650./-p.z,6.,192.);
    power=(1.-smoothstep(550.,2450.,-p.z));
  }`,
    fragmentShader: `varying float power;uniform float night;
  void main(){
   float r=length(gl_PointCoord-.5)*2.;
   float a=(exp(-r*5.7)+1.9*exp(-r*18.))*(1.-smoothstep(.5,1.,r));
   gl_FragColor=vec4(1.,.63,.29,night*night*power*a);
  }`,
  });
  return (lights, group) => {
    if (!lights.length) return;
    let g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        lights.flatMap(([x, y, z]) => [x, y, z]),
        3,
      ),
    );
    let obj = new T.Points(g, mat);
    group.add(obj);
    return obj;
  };
}
export function asphalt(night, weather, noise) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.86,
    side: T.DoubleSide,
    vertexColors: true,
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, weather });
    s.vertexShader =
      "varying vec3 roadP; varying vec2 lane;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 roadP=position;lane=uv;`,
      );
    s.fragmentShader =
      noise +
      "uniform float night,weather; varying vec3 roadP;varying vec2 lane;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float close=1.-smoothstep(45.,300.,distance(cameraPosition,roadP));
 vec2 p=roadP.xz;
 float speck=hash(floor(p*49.));
 float variation=ns(p*2.);
 float curb=step(1.2,lane.x);
 vec2 pavement=fract(vec2(lane.y*.86,lane.x*1.9));
 float joint=step(min(pavement.x,pavement.y),.036);
 float tire=.87+.13*cos(27.*lane.x);
 diffuseColor.rgb*=mix(1.,(.6+.26*speck+.24*variation+.19*ns(p*.16))*mix(tire,1.-.6*joint,curb),close);
 float pool=pow(.5+.5*cos((lane.y-10.)*.2244),3.)*(1.-curb);
 totalEmissiveRadiance=vec3(1.,.4,.095)*(.005+pool*.115*(1.-.48*abs(lane.x))+curb*.016)*night*night;
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=mix(.89,.32,weather*.93);`,
        );
  };
  return mat;
}
