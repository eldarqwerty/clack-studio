import * as T from "three";
import type { Config, Finish, Plate, Quality } from "./board";
// One small tileable texture feeds every material: fine grain, soft blobs,
// long streaks and a second grain. Mipmaps keep it calm at a distance.
let pixels: Uint8Array<ArrayBuffer> | undefined;
const side = 256;
function noise() {
  if (pixels) return pixels;
  let seed = 7919;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lattice = Array.from({ length: 4096 }, rand);
  const at = (x: number, y: number, n: number) =>
    lattice[(((y + n) % n) * 61 + ((x + n) % n) + n * 7) % 4096];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const value = (x: number, y: number, n: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    return (
      (at(i, j, n) * (1 - u) + at(i + 1, j, n) * u) * (1 - v) +
      (at(i, j + 1, n) * (1 - u) + at(i + 1, j + 1, n) * u) * v
    );
  };
  const lines = Array.from({ length: side }, rand);
  const data = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const u = x / side,
        v = y / side,
        i = (y * side + x) * 4;
      const drift = value(u * 4, v * 16, 16) - 0.5;
      data[i] = 255 * rand();
      data[i + 1] =
        255 *
        (0.55 * value(u * 4, v * 4, 4) +
          0.3 * value(u * 8, v * 8, 8) +
          0.15 * value(u * 16, v * 16, 16));
      data[i + 2] = 255 * Math.min(1, Math.max(0, lines[y] + drift * 0.6));
      data[i + 3] = 255 * rand();
    }
  return (pixels = data);
}
export function grainTexture() {
  const t = new T.DataTexture(noise(), side, side);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapNearestFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
// Rolls bright values off smoothly instead of clipping them to flat white.
// Colors below the knee stay exactly as picked.
export const softKnee = `#include <opaque_fragment>
 vec3 over=max(gl_FragColor.rgb-.74,0.);
 gl_FragColor.rgb=min(gl_FragColor.rgb,.74)+.24*(1.-exp(-over/.24));`;
type Look = {
  roughness: number;
  metalness: number;
  // Opacity seen straight on. Edges of a clear case are always denser.
  opacity: number;
  // Color grain, surface relief, brushed streaks, wood.
  detail: [number, number, number, number];
};
export const looks: Record<Finish, Look> = {
  "Matte Plastic": {
    roughness: 0.56,
    metalness: 0,
    opacity: 1,
    detail: [0.07, 0.16, 0, 0],
  },
  "Anodized Aluminum": {
    roughness: 0.4,
    metalness: 0.66,
    opacity: 1,
    detail: [0.2, 0.06, 0, 0],
  },
  "Brushed Metal": {
    roughness: 0.3,
    metalness: 0.72,
    opacity: 1,
    detail: [0.03, 0.02, 0.36, 0],
  },
  Polycarbonate: {
    roughness: 0.44,
    metalness: 0,
    opacity: 0.74,
    detail: [0.03, 0.08, 0, 0],
  },
  Acrylic: {
    roughness: 0.07,
    metalness: 0,
    opacity: 0.3,
    detail: [0, 0, 0, 0],
  },
  Wood: {
    roughness: 0.6,
    metalness: 0,
    opacity: 1,
    detail: [0.04, 0.05, 0, 1],
  },
};
// How each build level is machined, in key units.
export const builds: Record<
  Quality,
  {
    bevel: number;
    segments: number;
    // Gap between the halves and how open their edges are at the joint.
    seam: number;
    joint: number;
    // The upper half of a rough mould sits slightly inside the lower one.
    step: number;
    corner: number;
    gloss: number;
    relief: number;
    grain: number;
    chamfer: number;
  }
> = {
  Basic: {
    bevel: 0.022,
    segments: 1,
    seam: 0.075,
    joint: 1,
    step: 0.034,
    corner: 0.1,
    gloss: 1.28,
    relief: 3,
    grain: 1.9,
    chamfer: 0,
  },
  Premium: {
    bevel: 0.056,
    segments: 6,
    seam: 0.014,
    joint: 0.28,
    step: 0,
    corner: 0.18,
    gloss: 1,
    relief: 1,
    grain: 3.1,
    chamfer: 0,
  },
  Custom: {
    bevel: 0.092,
    segments: 1,
    seam: 0.062,
    joint: 0.05,
    step: 0,
    corner: 0.24,
    gloss: 0.8,
    relief: 0.55,
    grain: 4.3,
    chamfer: 1,
  },
};
// Metalness, roughness and opacity. Colors live in plateInfo.
export const plateLooks: Record<Plate, [number, number, number]> = {
  Aluminum: [0.62, 0.4, 1],
  Brass: [0.72, 0.3, 1],
  FR4: [0, 0.62, 1],
  Polycarbonate: [0, 0.38, 0.5],
  POM: [0, 0.5, 1],
};
export function shellMaterial(grain: T.Texture) {
  const m = new T.MeshStandardMaterial({ vertexColors: true });
  const uniforms = {
    grainMap: { value: grain },
    detail: { value: new T.Vector4() },
    // Texture scale, chamfer polish, clear edges.
    build: { value: new T.Vector3() },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "varying vec3 shellAt; varying vec3 shellNormal;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n shellAt=position; shellNormal=normal;",
      );
    shader.fragmentShader =
      "uniform sampler2D grainMap; uniform vec4 detail; uniform vec3 build; varying vec3 shellAt; varying vec3 shellNormal;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec3 facing=abs(normalize(shellNormal));
 vec2 at=facing.y>.6?shellAt.xz:facing.x>facing.z?shellAt.zy:shellAt.xy;
 vec4 fine=texture2D(grainMap,at*build.x)-.5;
 float streak=texture2D(grainMap,vec2(at.x*.05,at.y*1.3)).b-.5;
 diffuseColor.rgb*=(metalness>.5?.7:1.)*(1.+fine.r*detail.x+streak*detail.z);
 if(detail.w>0.){
  float flow=texture2D(grainMap,vec2(at.x*.021,at.y*.055+.31)).g;
  float ring=.5+.5*sin((at.y*.62+flow*8.5)*6.2832);
  float tone=clamp(.16+.62*ring*ring+.5*(streak+.2)+fine.r*.12,0.,1.);
  diffuseColor.rgb*=1.3*mix(vec3(.25,.115,.05),vec3(.68,.405,.205),tone);
 }
 float cut=build.y*smoothstep(.3,.5,facing.y)*(1.-smoothstep(.84,.95,facing.y));
 // Cutting a chamfer into anodized metal exposes the bare alloy.
 diffuseColor.rgb=mix(diffuseColor.rgb,metalness>.5?vec3(.86,.85,.83):diffuseColor.rgb*1.16,cut);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor*(1.+fine.a*.3+streak*detail.z*.7),roughnessFactor*.45,cut);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 normal=normalize(normal+(vec3(fine.r,fine.a,-fine.r)*detail.y+vec3(0.,streak*detail.z*.22,0.))*(1.-cut));
 if(build.z>0.){
  float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
  float edge=clamp(grazing+cut*.5+smoothstep(.02,.3,1.-max(facing.x,max(facing.y,facing.z)))*.45,0.,1.);
  diffuseColor.a=mix(diffuseColor.a,.9,edge);
  totalEmissiveRadiance+=diffuseColor.rgb*(.4+edge*.2);
 }`,
        )
        .replace("#include <opaque_fragment>", softKnee)
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
 gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.014;`,
        );
  };
  function configure(c: Config) {
    const look = looks[c.finish],
      build = builds[c.quality],
      clear = look.opacity < 1;
    m.metalness = look.metalness;
    m.roughness = Math.min(0.92, look.roughness * build.gloss);
    m.opacity = look.opacity;
    uniforms.detail.value.fromArray(look.detail);
    uniforms.detail.value.y *= build.relief;
    uniforms.build.value.set(build.grain, build.chamfer, clear ? 1 : 0);
    if (m.transparent !== clear) {
      m.transparent = clear;
      m.needsUpdate = true;
    }
    return clear;
  }
  return { material: m, configure };
}
// Soft contact shadow of a rectangle: the exact Gaussian blur of a box, summed
// over a few widths. It needs no canvas filter, which Safari lacks.
export function contactShadow(w: number, d: number) {
  const mx = 1.55,
    mz = 2.5,
    width = w + 2 * mx,
    depth = d + 2 * mz;
  const cols = 256,
    rows = 160;
  const erf = (x: number) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const y =
      1 -
      ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
        t +
        0.254829592) *
        t *
        Math.exp(-x * x);
    return x < 0 ? -y : y;
  };
  const cover = (x: number, half: number, s: number) =>
    0.5 * (erf((x + half) / (s * 1.4142)) - erf((x - half) / (s * 1.4142)));
  // Blur, strength, offset right and towards the viewer.
  const layers = [
    [0.52, 0.27, 0.08, 0.62],
    [0.3, 0.3, 0.05, 0.3],
    [0.11, 0.38, 0.02, 0.08],
    [0.04, 0.3, 0, 0.02],
  ];
  const data = new Uint8Array(cols * rows * 4);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = ((i + 0.5) / cols - 0.5) * width,
        z = (0.5 - (j + 0.5) / rows) * depth;
      let through = 1;
      for (const [s, a, dx, dz] of layers)
        through *= 1 - a * cover(x - dx, w / 2, s) * cover(z - dz, d / 2, s);
      // Reach zero before the plane ends, so no rectangle shows on the page.
      const fade =
        Math.min(1, (width / 2 - Math.abs(x)) / 0.55) *
        Math.min(1, (depth / 2 - Math.abs(z)) / 0.9);
      const o = (j * cols + i) * 4;
      data[o] = 34;
      data[o + 1] = 27;
      data[o + 2] = 18;
      const wobble = (((i * 7 + j * 13) % 17) / 17 - 0.5) * 1.1;
      data[o + 3] = Math.max(
        0,
        Math.min(255, (1 - through) * fade * 255 + wobble),
      );
    }
  const map = new T.DataTexture(data, cols, rows);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return { map, width, depth };
}
