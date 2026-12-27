import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { boardFor, Key, Config, color, specs } from "./board";

import { hardware } from "./hardware";
import { printing } from "./legends";
// A continuous loft, with a rounded skirt, a bevel and a cylindrical dish.
function keycap(width: number, profile: Config["profile"], row: number) {
  const [lift, taper, depth, tilt] = {
    Cherry: [1, 0, 0.026, 0.032],
    OEM: [1.15, 0.012, 0.038, 0.055],
    SA: [1.44, 0.027, 0.062, 0.081],
    XDA: [0.94, -0.046, 0.017, 0],
    DSA: [0.86, 0.015, 0.048, 0],
  }[profile];
  const angle = tilt * (row - 3),
    bowl = profile === "SA" || profile === "DSA" || profile === "XDA";
  const pos: number[] = [],
    shade: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const ring = (
    inset: number,
    y: number,
    r: number,
    ao: number,
    scale = 1,
    dish = 0,
  ) => {
    const w = (width * 0.5 - inset) * scale,
      d = (0.5 - inset) * scale,
      rad = r * scale;
    for (let side = 0; side < 4; side++) {
      const sx = side === 1 || side === 2 ? -1 : 1,
        sz = side > 1 ? -1 : 1;
      for (let i = 0; i <= 6; i++) {
        const a = ((side + i / 6) * Math.PI) / 2;
        add(
          sx * (w - rad) + rad * Math.cos(a),
          sz * (d - rad) + rad * Math.sin(a),
        );
      }
      for (let i = 1; i <= 8; i++) {
        const t = 1 - (2 * i) / 9;
        if (side % 2 === 0) add((w - rad) * t * sx, sz * d);
        else add(sx * w, (d - rad) * t * sz);
      }
    }
    function add(x: number, z: number) {
      const v = pos.length / 3;
      const dip = width > 5 ? -0.025 : depth;
      const radius =
        (z / 0.36) ** 2 +
        (bowl && width < 5 ? (x / (width * 0.5 - 0.125)) ** 2 : 0);
      const h = y / 0.434;
      pos.push(
        x * (1 - (taper * h) / (width * 0.5)),
        y * lift + h * z * angle - dish * dip * (1 - radius),
        z * (1 - taper * h * 2) - 0.025 * y,
      );
      uv.push(0.5 + x / (width - 0.27), 0.5 - z / 0.73);
      shade.push(ao, ao, ao);
      if (v >= 60) {
        const next = v % 60 === 59 ? v - 59 : v + 1;
        indices.push(v - 60, v, next - 60, next - 60, v, next);
      }
    }
  };
  ring(0.045, 0, 0.076, 0.27);
  ring(0.026, 0.028, 0.082, 0.34);
  ring(0.026, 0.078, 0.085, 0.46);
  ring(0.094, 0.353, 0.102, 0.7);
  ring(0.106, 0.395, 0.108, 0.9);
  ring(0.119, 0.418, 0.101, 0.96, 1, 0.3);
  ring(0.14, 0.433, 0.091, 1, 1, 1);
  ring(0.158, 0.434, 0.08, 1, 1, 1);
  if (bowl) for (let n = 9; n >= 1; n--) ring(0.158, 0.434, 0.08, 1, n / 10, 1);
  else ring(0.158, 0.434, 0.08, 1, 0.9, 1);
  const last = pos.length / 3 - 60;
  const at = (n: number) => last + (n % 60);
  for (let i = 45; i < 66; i++) {
    const right = at(i),
      left = at(81 - i);
    if (i === 45) {
      for (let j = 45; j > 36; j--) indices.push(at(j), at(j - 1), at(46));
    } else indices.push(right, left, at(i + 1));
    if (i === 65) {
      for (let j = 15; j > 6; j--) indices.push(left, at(j), at(j - 1));
    } else indices.push(left, at(80 - i), at(i + 1));
  }
  for (let i = 1; i < 59; i++) indices.push(0, i, i + 1);
  const g = new T.BufferGeometry();
  for (const [attr, array, size] of [
    ["position", pos, 3],
    ["uv", uv, 2],
    ["color", shade, 3],
  ] as const)
    g.setAttribute(attr, new T.Float32BufferAttribute(array, size));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Exact slope of the curved face, independent of triangle aspect ratio.
  const normals = g.getAttribute("normal");
  const slope = (2 * (width > 5 ? -0.025 : depth)) / (0.36 * 0.36);
  if (!bowl)
    for (let i = last; i < last + 60; i++) {
      const dz = angle + slope * (pos[3 * i + 2] + 0.025 * 0.434);
      const length = Math.hypot(1, dz);
      normals.setXYZ(i, 0, 1 / length, -dz / length);
    }
  return g;
}
function texture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const cols = 11,
  cell = 176;
function plastic(opts: T.MeshStandardMaterialParameters = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.62, ...opts });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>
 gl_FragColor.rgb += (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.024;`,
    );
  };
  return m;
}
function caps(keys: Key[], c: Config) {
  const result = new Map<string, T.InstancedMesh>();
  const atlas = texture(cols * cell, cols * cell, () => {});
  const [roughness, metalness, transmission, ior, clearcoat] = {
    "ABS Plastic": [0.58, 0.025, 0, 1.46, 0.06],
    "Textured PBT": [0.83, 0.01, 0, 1.46, 0],
    "Transparent Acrylic": [0.17, 0, 0.64, 1.49, 0.55],
    "Frosted Glass": [0.46, 0, 0.56, 1.52, 0.24],
    "Crystal Clear": [0.075, 0, 0.84, 1.54, 0.78],
    Metallic: [0.27, 0.76, 0, 1.46, 0.29],
  }[c.cap];
  const glass = transmission > 0;
  const lite =
    glass &&
    (innerWidth < 760 ||
      navigator.hardwareConcurrency <= 4 ||
      matchMedia("(pointer:coarse)").matches);
  const material = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness,
    metalness,
    transmission: lite ? 0 : transmission,
    ior,
    thickness: 0.18,
    clearcoat,
    transparent: lite,
    opacity: lite ? 1 - transmission * 0.76 : 1,
    depthWrite: !lite,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.atlas = { value: atlas };
    shader.vertexShader =
      "attribute vec2 tile; attribute vec3 ink; varying vec2 fontUv; varying vec3 printColor;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 fontUv=(tile+clamp(uv,.01,.99))/11.;printColor=ink;`,
      );
    shader.fragmentShader =
      "uniform sampler2D atlas; varying vec2 fontUv; varying vec3 printColor;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec4 glyph=texture2D(atlas,fontUv);
 diffuseColor.rgb=mix(diffuseColor.rgb,printColor*glyph.rgb,glyph.a);
 diffuseColor.a=mix(diffuseColor.a,1.,glyph.a);`,
        )
        .replace(
          "#include <transmission_fragment>",
          "#include <transmission_fragment>\n#ifdef USE_TRANSMISSION\n totalDiffuse=mix(totalDiffuse,diffuseColor.rgb,glyph.a);\n#endif",
        )
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
 gl_FragColor.rgb += (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*${c.cap === "Textured PBT" ? ".088" : ".022"};`,
        );
  };
  material.customProgramCacheKey = () => c.cap;
  const group = (k: Key) =>
    [k.w, k.h, ["DSA", "XDA"].includes(c.profile) ? 0 : k.row].join("/");
  const matrix = new T.Matrix4();
  const refs = keys.map((k, i) => {
    const kind = group(k);
    if (!result.has(kind)) {
      const count = keys.filter((a) => group(a) === kind).length,
        g = keycap(k.w, c.profile, k.row);
      if (k.h === 2) g.scale(1, 1, 2);
      g.setAttribute(
        "tile",
        new T.InstancedBufferAttribute(new Float32Array(count * 2), 2),
      );
      g.setAttribute(
        "ink",
        new T.InstancedBufferAttribute(new Float32Array(count * 3), 3),
      );
      const mesh = new T.InstancedMesh(g, material, count);
      mesh.userData.keys = [];
      result.set(kind, mesh);
    }
    const m = result.get(kind)!,
      index = m.userData.keys.push(k) - 1;
    m.setMatrixAt(index, matrix.makeTranslation(k.x, 0, k.z));
    m.setColorAt(index, new T.Color());
    m.geometry
      .getAttribute("tile")
      .setXY(index, i % cols, cols - 1 - Math.floor(i / cols));
    return {
      m,
      k,
      index,
      current: new T.Color(),
      goal: new T.Color(),
      down: 0,
      glow: 0,
    };
  });
  return { glass, refs, meshes: Array.from(result.values()), atlas };
}
export function makeBoard(initial: Config) {
  const size = initial.size,
    extra = initial.lcd || initial.knob ? 2.45 : 0;
  const layout = boardFor(size),
    W = layout.width + extra,
    D = layout.depth,
    keys = layout.keys.map((k) => ({ ...k, x: k.x - extra / 2 }));
  const root = new T.Group(),
    layers = Array.from({ length: 6 }, () => new T.Group());
  const [tops, switches, plate, pcb, foam, base] = layers;
  root.add(...layers);
  const cap = caps(keys, initial);
  tops.add(...cap.meshes);
  const dark = plastic({ color: 0x292826 }),
    shell = plastic(),
    rim = plastic(),
    silver = plastic({ color: 0xaaa9a1, metalness: 0.62, roughness: 0.4 }),
    rubber = plastic({ color: 0x343436 }),
    stem = plastic();
  const brushed = { value: 0 };
  shell.onBeforeCompile = (shader) => {
    shader.uniforms.brushed = brushed;
    shader.vertexShader =
      "varying vec3 localCoord;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n localCoord=position;",
      );
    shader.fragmentShader =
      "uniform float brushed; varying vec3 localCoord;\n" +
      shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
 float band=floor(localCoord.y*260.+localCoord.z*234.);
 float grain=fract(sin(band+floor(localCoord.x*2.)*.035)*1345.4)-.5;
 gl_FragColor.rgb+=brushed*.085*grain;`,
      );
  };
  const box = (
    group: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.03,
  ) => {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  box(base, shell, 0, -0.36, 0, W + 0.66, 0.48, D + 0.66, 0.16);
  box(base, rim, 0, -0.161, 0, W + 0.62, 0.045, D + 0.62, 0.019);
  const outline = new T.Shape();
  function rect(
    p: T.Path,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    const l = x - w / 2,
      t = y - h / 2,
      b = y + h / 2,
      a = x + w / 2;
    p.moveTo(l + r, t);
    p.lineTo(a - r, t);
    p.quadraticCurveTo(a, t, a, t + r);
    p.lineTo(a, b - r);
    p.quadraticCurveTo(a, b, a - r, b);
    p.lineTo(l + r, b);
    p.quadraticCurveTo(l, b, l, b - r);
    p.lineTo(l, t + r);
    p.quadraticCurveTo(l, t, l + r, t);
    return p;
  }
  rect(outline, 0, 0, W + 0.56, D + 0.56, 0.18);
  outline.holes.push(rect(new T.Path(), 0, 0, W + 0.22, D + 0.22, 0.1));
  const frame = new T.Mesh(
    new T.ExtrudeGeometry(outline, {
      depth: 0.4,
      bevelSegments: 5,
      bevelSize: 0.049,
      bevelThickness: 0.052,
      curveSegments: 5,
    }),
    shell,
  );
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = -0.082;
  base.add(frame);
  box(
    base,
    dark,
    -W / 2 + 1.05,
    -0.28,
    -D / 2 - 0.325,
    0.61,
    0.21,
    0.04,
    0.018,
  );
  box(base, silver, -W / 2 + 1.05, -0.28, -D / 2 - 0.35, 0.46, 0.055, 0.024);
  // Fill the spaces between key clusters with the case material.
  if (extra || size !== "60%") {
    const field = new T.Shape();
    rect(field, 0, 0, W + 0.21, D + 0.21, 0.09);
    const slots = new Map<number, Key[]>();
    for (const k of keys) {
      if (!slots.has(k.z)) slots.set(k.z, []);
      slots.get(k.z)!.push(k);
    }
    for (const [z, line] of slots) {
      const runs: { l: number; r: number; h: number }[] = [];
      for (const k of line.sort((a, b) => a.x - b.x)) {
        const prev = runs.at(-1),
          l = k.x - k.w / 2,
          r = k.x + k.w / 2;
        if (prev && prev.h === k.h && Math.abs(prev.r - l) < 0.001) prev.r = r;
        else runs.push({ l, r, h: k.h });
      }
      for (const { l, r, h } of runs)
        field.holes.push(
          rect(new T.Path(), (l + r) / 2, -z, r - l - 0.014, h - 0.014, 0.044),
        );
    }
    const cover = new T.Mesh(
      new T.ExtrudeGeometry(field, {
        depth: 0.105,
        bevelEnabled: false,
        curveSegments: 2,
      }),
      shell,
    );
    cover.rotation.x = -Math.PI / 2;
    cover.position.y = 0.168;
    base.add(cover);
  }
  const logoMap = texture(1024, 128, (ctx) => {
    ctx.font = "900 104px Arial";
    ctx.fillStyle = "#fff";
    ctx.fillText("CLACK", 4, 102);
    ctx.font = "58px monospace";
    ctx.fillText("/ MODEL 01", 495, 94);
  });
  const logo = new T.Mesh(
    new T.PlaneGeometry(1.8, 0.225),
    new T.MeshBasicMaterial({ map: logoMap, transparent: true }),
  );
  logo.position.set(W / 2 - 1.12, 0.114, D / 2 + 0.332);
  base.add(logo);
  const underside = new T.Group();
  base.add(underside);
  const accessories = hardware(base, initial, (W - extra) / 2, -D / 2 + 1.04);
  const labels = printing(keys, cap.atlas, logoMap, () =>
    window.dispatchEvent(new Event("clack")),
  );
  for (const x of [-W / 2 + 0.31, W / 2 - 0.31])
    for (const z of [-D / 2 + 0.31, D / 2 - 0.31]) {
      const screw = new T.Mesh(
        new T.CylinderGeometry(0.09, 0.09, 0.02, 18),
        silver,
      );
      screw.position.set(x, -0.6, z);
      underside.add(screw);
      box(underside, dark, x, -0.61, z, 0.128, 0.01, 0.022);
      box(underside, rubber, x * 0.8, -0.61, z, 0.85, 0.07, 0.23);
    }
  box(foam, rubber, 0, 0, 0, W + 0.07, 0.12, D + 0.07);
  box(pcb, plastic({ color: 0x1f5148 }), 0, 0, 0, W + 0.08, 0.083, D + 0.08);
  const trace = texture(2048, 680, (ctx) => {
    ctx.scale(2048 / W, 680 / D);
    keys.forEach(({ x, z }) => {
      const a = x + W / 2,
        b = z + D / 2;
      ctx.strokeStyle = "#c59752";
      ctx.lineWidth = 0.014;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(a + i * 0.07, b);
        ctx.lineTo(a + i * 0.07, b + 0.15);
        ctx.lineTo(a + 0.25 + i * 0.04, b + 0.29 + i * 0.048);
        ctx.lineTo(a + 1, b + 0.29 + i * 0.048);
        ctx.stroke();
      }
      ctx.fillStyle = "#f4c66b";
      for (const v of [-0.2, 0, 0.2]) {
        ctx.beginPath();
        ctx.arc(a + v, b, 0.064, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  });
  const track = new T.Mesh(
    new T.PlaneGeometry(W, D),
    new T.MeshBasicMaterial({ map: trace, transparent: true }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.043;
  pcb.add(track);
  const surface = new T.Shape();
  rect(surface, 0, 0, W + 0.08, D + 0.08, 0.08);
  keys.forEach((k) =>
    surface.holes.push(rect(new T.Path(), k.x, -k.z, 0.69, 0.69, 0.025)),
  );
  const metal = new T.Mesh(
    new T.ExtrudeGeometry(surface, {
      depth: 0.055,
      bevelEnabled: false,
      curveSegments: 2,
    }),
    silver,
  );
  metal.rotation.x = -Math.PI / 2;
  plate.add(metal);
  const dummy = new T.Object3D();
  function clones(
    group: T.Group,
    m: T.Material,
    w: number,
    h: number,
    d: number,
    y: number,
  ) {
    const mesh = new T.InstancedMesh(
      new RoundedBoxGeometry(w, h, d, 1, 0.024),
      m,
      keys.length,
    );
    keys.forEach((k, i) => {
      dummy.position.set(k.x, y, k.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    group.add(mesh);
    return mesh;
  }
  const frosted = plastic({
    color: 0xe3e6e2,
    metalness: 0.19,
    roughness: 0.42,
  });
  clones(switches, dark, 0.656, 0.135, 0.656, 0.025);
  clones(switches, frosted, 0.72, 0.092, 0.72, 0.127);
  clones(switches, frosted, 0.572, 0.129, 0.572, 0.222);
  const stems = [
    clones(switches, stem, 0.28, 0.19, 0.092, 0.32),
    clones(switches, stem, 0.092, 0.19, 0.28, 0.32),
  ];
  const led = new T.InstancedMesh(
    new T.BoxGeometry(1, 0.045, 0.997),
    new T.MeshBasicMaterial(),
    keys.length,
  );
  keys.forEach((k, i) => {
    dummy.position.set(k.x, 0.159, k.z);
    dummy.scale.set(k.w, 1, k.h);
    dummy.updateMatrix();
    led.setMatrixAt(i, dummy.matrix);
    led.setColorAt(i, new T.Color("#252421"));
  });
  plate.add(led);
  const shadowMap = texture(1536, 880, (ctx) => {
    for (const [blur, opacity, dx, dz] of [
      [83, 0.31, 10, 55],
      [38, 0.37, 2, 27],
      [13, 0.38, 0, 7],
      [4, 0.25, 0, 1],
    ]) {
      ctx.filter = "blur(" + blur + "px)";
      ctx.fillStyle = "rgba(34,27,18," + opacity + ")";
      ctx.beginPath();
      ctx.roundRect(220 + dx, 242 + dz, 1096, 396, 16);
      ctx.fill();
    }
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry((1536 * (W + 0.66)) / 1096, (880 * (D + 0.66)) / 396),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.67;
  base.add(shadow);
  const ink = new T.Color(),
    tint = new T.Color(),
    light = new T.Color(),
    off = new T.Color("#232220"),
    hit = new T.Color("#ff743e");
  // Front-to-back opaque passes let depth testing reject covered fragments
  // before the physical material and environment shaders run.
  tops.renderOrder = -3;
  plate.renderOrder = -2;
  led.renderOrder = -1;
  pcb.renderOrder = -1;
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  const shellGoal = new T.Color(),
    logoInk = new T.Color();
  const offsets = [0.32, 0.052, 0.041, -0.02, -0.091, 0];
  const spread = [4.15, 2.47, 1.03, -0.52, -2.03, -3.57];
  let travel = 0.148;
  const customInk = new T.Color();
  let first = true,
    dirty = true,
    lastSplit = -1,
    lastSelection: string | undefined;
  function configure(c: Config) {
    const mat = ["Matte Plastic", "Anodized Aluminum", "Brushed Metal"].indexOf(
      c.finish,
    );
    brushed.value = mat === 2 ? 1 : 0;
    shell.metalness = [0.03, 0.43, 0.59][mat];
    shell.roughness = [0.57, 0.39, 0.28][mat];
    stem.color.set(specs[c.switch][0]);
    travel = parseFloat(specs[c.switch][3]) * 0.037;
    labels.redraw(c);
    accessories.configure(c);
    logo.visible = c.mark;
    logo.material.color.set(c.art.Case ? "#ffffff" : c.logo);
    light.set(c.led);
    ink.set(c.legend);
    logoInk.set(c.spaceInk || c.logo);
    shellGoal.set(c.shell);
    for (const r of cap.refs) {
      r.goal.set(color(c, r.k));
      if (first) r.current.copy(r.goal);
    }
    if (first) shell.color.copy(shellGoal);
    first = false;
    dirty = true;
  }
  function approach(current: T.Color, goal: T.Color, a: number) {
    if (current.equals(goal)) return false;
    current.lerp(goal, a);
    if (
      Math.abs(current.r - goal.r) +
        Math.abs(current.g - goal.g) +
        Math.abs(current.b - goal.b) >
      0.0001
    )
      return true;
    current.copy(goal);
    return false;
  }
  function height(mesh: T.InstancedMesh, index: number, y: number) {
    // Only the Y translation changes during travel. Keep X/Z, scale and rotation.
    mesh.instanceMatrix.array[index * 16 + 13] = y;
    mesh.instanceMatrix.needsUpdate = true;
  }
  const damage = new T.Box3(),
    corner = new T.Vector3();
  function animate(
    c: Config,
    held: Set<string>,
    exp: number,
    t: number,
    dt: number,
    selected?: string,
  ) {
    if (lastSplit !== exp) {
      for (let i = 0; i < layers.length; i++)
        layers[i].position.y = offsets[i] + spread[i] * exp;
      led.visible = exp < 0.07;
      lastSplit = exp;
    }
    // With a closed case the cap skirts and light bed conceal the switches.
    // Restore the actual parts for shallow angles and any separation.
    const pitch = root.rotation.x;
    accessories.update(c);
    switches.visible = cap.glass || exp > 0.0001 || pitch < 0.94;
    underside.visible = pitch < 0.38;
    const a = 1 - Math.exp(-dt * 11);
    let moving = approach(shell.color, shellGoal, a);
    rim.color.copy(shell.color).multiplyScalar(0.37);
    const mode = c.light,
      phase = t * c.speed;
    const cycle =
      led.visible &&
      c.brightness > 0 &&
      (mode === "Wave" || mode === "Breathing" || mode === "Rainbow");
    // Only local key movement can reuse the last frame. Palette transitions,
    // the exploded stack and animated lighting all require a full redraw.
    const local =
      !c.lcd &&
      !c.knob &&
      !cap.glass &&
      !dirty &&
      !cycle &&
      !exp &&
      !moving &&
      lastSelection === selected;
    damage.makeEmpty();
    const pulse = mode === "Breathing" ? 0.52 + 0.48 * Math.sin(phase * 2) : 1;
    const falloff = Math.exp(-dt * 6);
    for (let i = 0; i < cap.refs.length; i++) {
      const r = cap.refs[i],
        { m, k, index, current, goal } = r;
      const down = held.has(k.code);
      const changed =
        dirty ||
        !current.equals(goal) ||
        r.glow !== Number(down) ||
        (lastSelection !== selected &&
          (selected === k.code || lastSelection === k.code));
      if (local && (changed || r.down !== Number(down))) {
        // Enclose the full key travel, moving stem and its light bed.
        damage.expandByPoint(corner.set(k.x - k.w / 2, 0.06, k.z - k.h * 0.52));
        damage.expandByPoint(corner.set(k.x + k.w / 2, 1.05, k.z + k.h * 0.52));
      }
      if (r.down !== Number(down)) {
        r.down = T.MathUtils.damp(r.down, down ? 1 : 0, down ? 47 : 25, dt);
        if (Math.abs(r.down - Number(down)) < 0.0001) r.down = Number(down);
        else moving = true;
        const y = -r.down * travel;
        height(m, index, y);
        height(stems[0], i, 0.32 + y);
        height(stems[1], i, 0.32 + y);
      }
      if (changed) {
        r.glow = down ? 1 : r.glow * falloff;
        if (r.glow < 0.002) r.glow = 0;
        if (!down && r.glow) moving = true;
        if (approach(current, goal, a)) moving = true;
        tint
          .copy(current)
          .lerp(hit, r.glow * 0.28 + (selected === k.code ? 0.43 : 0));
        m.setColorAt(index, tint);
        m.instanceColor!.needsUpdate = true;
        const space = k.code === "Space";
        const print = c.art[k.code]
          ? customInk.set(0xffffff)
          : c.inks[k.code]
            ? customInk.set(c.inks[k.code])
            : space
              ? logoInk
              : ink;
        if (dirty || print === tint) {
          const attr = m.geometry.getAttribute("ink");
          attr.setXYZ(index, print.r, print.g, print.b);
          attr.needsUpdate = true;
        }
      }
      if (cycle || changed) {
        const amount =
          mode === "Off"
            ? 0
            : mode === "Wave"
              ? 0.5 + 0.5 * Math.cos(phase * 3 - k.x * 0.57)
              : mode === "Reactive"
                ? r.glow
                : pulse;
        if (mode === "Rainbow")
          light.setHSL((phase * 0.14 + k.x / 16 + 1) % 1, 0.86, 0.53);
        led.setColorAt(
          i,
          tint
            .copy(off)
            .lerp(
              mode === "Off" ? hit : light,
              Math.max(amount * c.brightness, r.glow * 0.48),
            ),
        );
        led.instanceColor!.needsUpdate = true;
      }
    }
    dirty = false;
    lastSelection = selected;
    return moving || cycle;
  }
  function dispose() {
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
    accessories.dispose();
    labels.dispose();
    [shadowMap, trace, cap.atlas, logoMap].forEach((m) => m.dispose());
  }
  return {
    root,
    layers,
    gear: accessories.gear,
    width: W,
    depth: D,
    targets: cap.meshes,
    animate,
    configure,
    dispose,
    damage,
  };
}
export type PickKey = (key: Key) => void;
