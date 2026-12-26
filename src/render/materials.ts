/**
 * The surface material. One physically based material draws every solid object; a per-vertex surface
 * id picks the procedural detail (grain, masonry, weave, pores), so a merged mesh can mix wood,
 * stone and cloth in a single draw call.
 */
import * as THREE from 'three';
import { ENV, ENV_GLSL } from './env';

export const SURF = {
  plain: 0, wood: 1, rock: 2, masonry: 3, cloth: 4, bone: 5, metal: 6, skin: 7, thatch: 8, fungus: 9,
  crystal: 10, flesh: 11, planks: 12, leaf: 13, plaster: 14, glow: 15, chitin: 16, hair: 17,
} as const;
export type SurfaceName = keyof typeof SURF;

const SURFACE_GLSL = /* glsl */ `
varying float vSurf; varying vec2 vSuv; varying vec3 vWPos;
float sHeight = 0.0; float sRough = 0.85; float sMetal = 0.0; float sEmit = 0.0; float sWrap = 0.0;
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** Fades sub-pixel detail out with distance so it never shimmers. */
float detailFade(vec2 uv, float size) { vec2 w = fwidth(uv); return 1.0 - smoothstep(size * 0.25, size * 0.9, max(w.x, w.y)); }
void surface(inout vec3 c) {
  int s = int(vSurf + 0.5);
  vec2 uv = vSuv;
  vec4 n = texture2D(tNoise, uv * 0.35);
  vec4 f = texture2D(tNoise, uv * 1.7 + 0.37);
  float broad = n.r - 0.5, fine = f.g - 0.5;
  if (s == 1 || s == 12) {
    vec2 g = uv;
    float gap = 1.0, id = 0.0;
    if (s == 12) {
      float bw = 0.24; id = floor(g.x / bw); float e = abs(fract(g.x / bw) - 0.5) * 2.0;
      gap = mix(1.0, 1.0 - smoothstep(0.88, 0.98, e), detailFade(uv, bw)); g.y += id * 1.37;
    }
    float grain = texture2D(tNoise, vec2(g.x * 0.9, g.y * 0.35) + id * 0.21).b;
    c *= (0.72 + 0.5 * grain) * (0.9 + 0.25 * broad) * (0.86 + 0.28 * hash21(vec2(id, 3.0))) * mix(0.32, 1.0, gap);
    sHeight = grain * 0.006 + gap * 0.02; sRough = 0.86;
  } else if (s == 2) {
    float cr = smoothstep(0.0, 0.18, texture2D(tNoise, uv * 0.13 + broad * 0.05).a);
    c *= (0.78 + 0.55 * n.r) * (0.86 + 0.3 * f.g) * mix(0.72, 1.0, cr);
    sHeight = n.r * 0.05 + f.r * 0.008 + cr * 0.02; sRough = 0.93;
  } else if (s == 3) {
    vec2 b = uv / vec2(0.62, 0.34); float row = floor(b.y); b.x += 0.5 * mod(row, 2.0) + 0.17 * hash21(vec2(row, 1.0));
    vec2 id = floor(b); vec2 q = abs(fract(b) - 0.5) * 2.0;
    q += fine * 0.06;
    float m = (1.0 - smoothstep(0.88, 0.99, q.x)) * (1.0 - smoothstep(0.80, 0.97, q.y));
    m = mix(1.0, m, detailFade(uv, 0.34));
    c *= mix(0.5, 1.0, m) * (0.78 + 0.4 * hash21(id)) * (0.84 + 0.36 * f.r);
    sHeight = m * 0.022 + f.r * 0.006; sRough = 0.92;
  } else if (s == 4) {
    float w = texture2D(tNoise, uv * vec2(5.0, 5.0)).g;
    float fold = texture2D(tNoise, vec2(uv.x * 0.8, uv.y * 0.12)).r;
    c *= (0.7 + 0.45 * fold) * (0.88 + 0.24 * w);
    sHeight = fold * 0.014; sRough = 0.97; sWrap = 0.25;
  } else if (s == 5) {
    float pit = smoothstep(0.05, 0.3, texture2D(tNoise, uv * 0.5).a);
    float st = texture2D(tNoise, vec2(uv.x * 0.35, uv.y * 0.06)).b;
    c *= mix(vec3(0.62, 0.5, 0.36), vec3(1.0), clamp(0.35 + 0.8 * n.r + 0.25 * st, 0.0, 1.0)) * mix(0.8, 1.0, pit);
    sHeight = pit * 0.012 + st * 0.02 + n.r * 0.03; sRough = 0.72; sWrap = 0.15;
  } else if (s == 6) {
    c *= 0.8 + 0.4 * f.b; sMetal = 0.85; sRough = 0.34 + 0.35 * n.r; sHeight = f.g * 0.002;
    c = mix(c, vec3(0.16, 0.07, 0.03), smoothstep(0.66, 0.9, n.r) * 0.6);
  } else if (s == 7) {
    c *= 0.93 + 0.14 * f.g; c.r *= 1.03; sRough = 0.62; sWrap = 0.3; sHeight = f.g * 0.0008;
  } else if (s == 8) {
    float st = texture2D(tNoise, vec2(uv.x * 1.6, uv.y * 0.5)).b, st2 = texture2D(tNoise, vec2(uv.x * 0.7 + 0.3, uv.y * 0.3)).b;
    float lay = fract(uv.y / 0.55 + st2 * 0.35);
    c *= (0.5 + 0.6 * st + 0.25 * st2) * mix(0.55, 1.08, smoothstep(0.0, 0.3, lay));
    sHeight = st * 0.03 + lay * 0.05; sRough = 0.98;
  } else if (s == 9) {
    float st = texture2D(tNoise, vec2(uv.x * 0.5, uv.y * 0.09)).b;
    c *= (0.78 + 0.4 * n.r) * (0.86 + 0.26 * st); sHeight = st * 0.02 + n.r * 0.03; sRough = 0.55; sWrap = 0.45;
  } else if (s == 10) {
    float vein = smoothstep(0.0, 0.3, texture2D(tNoise, uv * vec2(0.34, 0.11)).a);
    c *= (0.8 + 0.4 * n.r) * mix(0.78, 1.0, vein); sRough = 0.18; sHeight = vein * 0.02; sEmit = 0.10; sWrap = 0.5;
  } else if (s == 11) {
    float v = smoothstep(0.0, 0.25, texture2D(tNoise, uv * 0.22 + broad * 0.12).a);
    c *= mix(0.45, 1.0, v) * (0.8 + 0.4 * n.r); sRough = 0.36; sHeight = v * 0.03 + n.r * 0.03; sWrap = 0.35;
  } else if (s == 13) {
    float st = texture2D(tNoise, vec2(uv.x * 1.2, uv.y * 0.7)).b;
    c *= (0.55 + 0.75 * st) * (0.8 + 0.4 * n.r); sHeight = st * 0.03; sRough = 0.9; sWrap = 0.4;
  } else if (s == 14) {
    float cr = smoothstep(0.0, 0.05, texture2D(tNoise, uv * 0.09).a);
    c *= (0.84 + 0.3 * n.r) * (0.94 + 0.12 * f.g) * mix(0.7, 1.0, cr); sHeight = n.r * 0.018 + cr * 0.005; sRough = 0.95;
  } else if (s == 15) {
    sEmit = 2.2; sRough = 1.0;
  } else if (s == 16) {
    float pl = smoothstep(0.02, 0.22, texture2D(tNoise, uv * 0.4).a);
    c *= mix(0.45, 1.0, pl) * (0.85 + 0.3 * f.g); sHeight = pl * 0.02 + f.g * 0.003; sRough = 0.42;
  } else if (s == 17) {
    float st = texture2D(tNoise, vec2(uv.x * 3.0, uv.y * 0.6)).b;
    c *= 0.6 + 0.8 * st; sHeight = st * 0.008; sRough = 0.6;
  } else {
    c *= 0.88 + 0.24 * n.r; sHeight = f.g * 0.003;
  }
}
vec3 bump(vec3 vp, vec3 nrm, float h) {
  vec3 sx = dFdx(vp), sy = dFdy(vp);
  vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  float fade = 1.0 / (1.0 + dot(vp, vp) * 0.0012);
  return normalize(max(abs(det), 1e-9) * nrm - g * fade);
}
`;

/** Settle light into a few flat washes, like watercolour under an ink drawing. */
const WASH_GLSL = /* glsl */ `
vec3 washLight(vec3 lit, vec3 alb) {
  float a = max(dot(alb, vec3(0.3, 0.6, 0.1)), 0.004);
  float l = dot(lit, vec3(0.3, 0.6, 0.1)) / a;
  // paper has a ceiling, and it sits lower indoors where lamps are close to everything
  float over = uInterior > 0.5 ? 1.0 + 1.3 * max(l - 0.45, 0.0) : 1.0 + 0.45 * max(l - 0.9, 0.0);
  lit /= over; l /= over;
  float lb = log2(l + 0.02) * 1.15;
  float band = (floor(lb) + smoothstep(0.38, 0.62, fract(lb))) / 1.15;
  return lit * mix(1.0, exp2(band + 0.3) / (l + 0.02), 0.85);
}
`;

export type Variant = 'solid' | 'terrain' | 'grass';

/** Hook the shared environment, surface detail and fog into a MeshStandardMaterial. */
export function patch(mat: THREE.MeshStandardMaterial, variant: Variant, extra?: { uniforms?: Record<string, THREE.IUniform>; vertexHead?: string; vertexBody?: string; normalBody?: string; fragHead?: string; fragColor?: string }) {
  mat.customProgramCacheKey = () => `unwaking-${variant}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ENV, extra?.uniforms ?? {});
    const solid = variant === 'solid';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${solid ? 'attribute float surf;\n' : ''}varying float vSurf; varying vec2 vSuv; varying vec3 vWPos;\n${extra?.vertexHead ?? ''}`)
      .replace('#include <beginnormal_vertex>', extra?.normalBody ?? '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${solid ? 'vSurf = surf; vSuv = uv;' : 'vSurf = 0.0; vSuv = position.xz;'}\n${extra?.vertexBody ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWPos = (modelMatrix * wp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${ENV_GLSL}\n${SURFACE_GLSL}\n${WASH_GLSL}\n${extra?.fragHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${extra?.fragColor ?? 'surface(diffuseColor.rgb);'}\nvec3 baseAlb = diffuseColor.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(-vViewPosition, normal, sHeight);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * sEmit;')
      .replace('#include <opaque_fragment>', `
        { // light wrapping through thin or waxy surfaces
          float back = max(dot(normalize(vViewPosition), -(viewMatrix * vec4(uSunDir, 0.0)).xyz), 0.0);
          outgoingLight += baseAlb * uSunCol * sWrap * (0.10 + 0.35 * pow(back, 3.0)) * (1.0 - uInterior);
          outgoingLight = washLight(outgoingLight, baseAlb);
        }
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWPos);');
  };
  return mat;
}

const base = { vertexColors: true, fog: false } as const;
/** The default opaque surface. */
export const VC_MAT = patch(new THREE.MeshStandardMaterial(base), 'solid');
export const VC_MAT_DS = patch(new THREE.MeshStandardMaterial({ ...base, side: THREE.DoubleSide }), 'solid');
/** Unlit and bright enough to bloom: flames, spores, magic. */
export const VC_BASIC = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4), fog: false });
