/** Everything that dresses the heightfield on the GPU: soil material, sea, and grass that follows the player. */
import * as THREE from 'three';
import { ENV, ENV_GLSL } from '../render/env';
import { patch } from '../render/materials';
import { Rng } from '../engine/math';
import { TERRAIN_GRID, type Terrain } from './Terrain';

const { GRID, HALF } = TERRAIN_GRID;

export function heightTexture(t: Terrain) {
  const tex = new THREE.DataTexture(t.heights, GRID + 1, GRID + 1, THREE.RedFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}

export const HEIGHT_GLSL = /* glsl */ `
uniform highp sampler2D tHeight;
/** Same two triangles per cell as the terrain mesh, so nothing floats or sinks. */
float groundAt(vec2 p) {
  vec2 f = clamp((p + ${HALF.toFixed(1)}) / ${(2 * HALF / GRID).toFixed(4)}, vec2(0.0), vec2(${(GRID - 0.001).toFixed(3)}));
  ivec2 i = ivec2(floor(f)); vec2 t = fract(f);
  float a = texelFetch(tHeight, i, 0).r, b = texelFetch(tHeight, i + ivec2(1, 0), 0).r, c = texelFetch(tHeight, i + ivec2(0, 1), 0).r, d = texelFetch(tHeight, i + ivec2(1, 1), 0).r;
  return t.y > t.x ? a + (d - c) * t.x + (c - a) * t.y : a + (b - a) * t.x + (d - b) * t.y;
}
`;

export function terrainMaterial(splat: THREE.Texture) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, fog: false }), 'terrain', {
    uniforms: { tSplat: { value: splat } },
    fragHead: 'uniform sampler2D tSplat;',
    fragColor: /* glsl */ `
    {
      vec2 p = vWPos.xz;
      vec3 gn = normalize(cross(dFdx(vWPos), dFdy(vWPos))); float up = abs(gn.y);
      vec4 a = texture2D(tNoise, p * 0.021), b = texture2D(tNoise, p * 0.13 + a.r * 0.2), e = texture2D(tNoise, p * 0.71);
      vec4 sp = texture2D(tSplat, p / ${(2 * HALF).toFixed(1)} + 0.5);
      vec3 c = diffuseColor.rgb;
      // soil shows through the ground cover in broad patches
      vec3 soil = mix(c * vec3(0.62, 0.52, 0.42), vec3(0.16, 0.12, 0.085), 0.35);
      float patchy = smoothstep(0.42, 0.62, a.r * 0.55 + b.r * 0.45);
      c = mix(soil, c, patchy);
      c *= 0.70 + 0.42 * b.r + 0.26 * e.g;
      // bare rock on steep faces, with strata
      float steep = 1.0 - smoothstep(0.66, 0.84, up + (b.r - 0.5) * 0.14);
      float strata = texture2D(tNoise, vec2(dot(p, vec2(0.02)), vWPos.y * 0.16)).b;
      vec3 rock = mix(vec3(0.20, 0.185, 0.17), diffuseColor.rgb, 0.45) * (0.55 + 0.6 * strata + 0.3 * e.r);
      c = mix(c, rock, steep);
      // packed roads with pebbles and ruts
      float road = smoothstep(0.30, 0.62, sp.r + (b.r - 0.5) * 0.45);
      float peb = smoothstep(0.05, 0.35, texture2D(tNoise, p * 0.30).a);
      c = mix(c, mix(diffuseColor.rgb, vec3(0.27, 0.205, 0.14), 0.7) * (0.62 + 0.4 * peb + 0.25 * e.g), road * 0.9);
      // wet sand at the waterline
      float wet = 1.0 - smoothstep(0.15, 1.1, vWPos.y + (b.r - 0.5) * 0.5);
      c *= mix(1.0, 0.55, wet);
      diffuseColor.rgb = c;
      sHeight = (b.r * 0.07 + e.g * 0.012 + e.r * 0.02) * (1.0 - road * 0.4) + peb * road * 0.03 + strata * steep * 0.25;
      sRough = mix(0.96, 0.38, wet);
    }`,
  });
}

export function seaMesh(height: THREE.Texture) {
  const geo = new THREE.PlaneGeometry(4000, 4000, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...ENV, tHeight: { value: height } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
    varying vec3 vW; ${ENV_GLSL} ${HEIGHT_GLSL}
    void main() {
      vec2 p = vW.xz; vec3 v = cameraPosition - vW; float dist = length(v); v /= dist;
      float ground = max(abs(p.x), abs(p.y)) < ${(HALF - 1).toFixed(1)} ? groundAt(p) : -14.0;
      float depth = max(vW.y - ground, 0.0);
      vec2 g = vec2(0.0);
      vec2 e = vec2(0.02, 0.0);
      #define W(s, o) { vec2 q = p * s + o * uTime; float h0 = texture2D(tNoise, q).r; g += vec2(texture2D(tNoise, q + e.xy).r - h0, texture2D(tNoise, q + e.yx).r - h0); }
      W(0.018, vec2(0.004, 0.006)) W(0.043, vec2(-0.011, 0.007)) W(0.12, vec2(0.021, -0.017))
      float calm = 1.0 / (1.0 + dist * 0.012);
      vec3 n = normalize(vec3(-g.x * 1.5 * calm, 1.0, -g.y * 1.5 * calm));
      float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      vec3 r = reflect(-v, n); r.y = abs(r.y);
      vec3 sky = skyBase(normalize(r));
      float lum = dot(uSkyHor, vec3(0.33)) + dot(uSunCol, vec3(0.12));
      vec3 deep = vec3(0.010, 0.040, 0.055), shoal = vec3(0.07, 0.20, 0.19);
      vec3 body = mix(shoal, deep, 1.0 - exp(-depth * 0.35)) * lum * 1.6;
      vec3 c = mix(body, sky, fres);
      c += uSunCol * pow(max(dot(normalize(r), uSunDir), 0.0), 260.0) * 9.0;
      // foam: a lapping line at the shore and broken streaks just behind it
      float fn = texture2D(tNoise, p * 0.09 + uTime * 0.004).r, fc = texture2D(tNoise, p * 0.23 - uTime * 0.008).a;
      float lap = 0.35 + 0.22 * sin(uTime * 0.7 + fn * 9.0);
      float foam = (1.0 - smoothstep(lap * 0.5, lap, depth)) * smoothstep(0.0, 0.05, depth);
      foam += (1.0 - smoothstep(0.02, 0.16, fc)) * (1.0 - smoothstep(0.4, 2.6, depth)) * 0.7;
      c = mix(c, vec3(0.75, 0.80, 0.80) * lum * 1.7, clamp(foam, 0.0, 1.0) * 0.85);
      float a = clamp(1.0 - exp(-depth * 1.1) + foam * 0.7 + fres * 0.4, 0.0, 1.0) * smoothstep(0.0, 0.06, depth);
      gl_FragColor = vec4(applyFog(c, vW), a);
    }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 1;
  return m;
}

/** A square of tufts that wraps around the camera: endless grass for one draw call and no CPU work. */
export class GrassField {
  mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private uCam = { value: new THREE.Vector2() };
  static readonly SPAN = 76;
  private readonly max = 30000;

  constructor(height: THREE.Texture, cover: THREE.Texture) {
    const rng = new Rng(606);
    const pos: number[] = [], nor: number[] = [], tip: number[] = [], idx: number[] = [];
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + rng.range(-0.4, 0.4), r = rng.range(0.02, 0.2), h = rng.range(0.55, 1), lean = rng.range(0.08, 0.34), w = rng.range(0.016, 0.03);
      const dx = Math.cos(a), dz = Math.sin(a), k = pos.length / 3;
      for (const [t, ww] of [[0, 1], [0.5, 0.8], [1, 0]] as const) for (const s of ww ? [-1, 1] : [0]) {
        const bend = lean * t * t;
        pos.push(dx * (r + bend) - dz * s * w * ww, h * t, dz * (r + bend) + dx * s * w * ww);
        nor.push(dx * 0.5, 0.85, dz * 0.5); tip.push(t);
      }
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
    const g = this.geo;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
    g.setIndex(idx);
    const off = new Float32Array(this.max * 4);
    for (let i = 0; i < this.max; i++) { off[i * 4] = rng.float(); off[i * 4 + 1] = rng.float(); off[i * 4 + 2] = rng.float(); off[i * 4 + 3] = rng.float(); }
    g.setAttribute('seed4', new THREE.InstancedBufferAttribute(off, 4));
    g.instanceCount = this.max;
    const S = GrassField.SPAN.toFixed(1);
    const mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, fog: false }), 'grass', {
      uniforms: { tHeight: { value: height }, tCover: { value: cover }, uCam: this.uCam },
      vertexHead: `attribute float tip; attribute vec4 seed4; uniform vec2 uCam; uniform float uTime; uniform sampler2D tCover; uniform sampler2D tNoise; varying vec3 vTint; varying float vTip; ${HEIGHT_GLSL}`,
      vertexBody: /* glsl */ `
        vec2 cell = seed4.xy * ${S}; vec2 o = mod(cell - uCam, ${S}) - ${S} * 0.5 + uCam;
        vec4 cv = texture2D(tCover, o / ${(2 * HALF).toFixed(1)} + 0.5);
        float clump = texture2D(tNoise, o * 0.031).r;
        float edge = 1.0 - smoothstep(${(GrassField.SPAN * 0.36).toFixed(1)}, ${(GrassField.SPAN * 0.5).toFixed(1)}, length(o - uCam));
        float keep = step(seed4.z, cv.a * smoothstep(0.22, 0.6, clump) * 1.25) * edge;
        float hgt = (0.22 + 0.5 * seed4.w * seed4.w + 0.35 * clump) * keep * (0.5 + 0.6 * cv.a);
        float ca = cos(seed4.w * 40.0), sa = sin(seed4.w * 40.0);
        vec3 q = position; q.xz = mat2(ca, sa, -sa, ca) * q.xz;
        float gust = texture2D(tNoise, o * 0.008 + uTime * vec2(0.022, 0.013)).r - 0.4;
        vec2 wind = vec2(1.0, 0.45) * (gust * 0.55 + 0.05 * sin(uTime * 2.6 + seed4.w * 30.0)) * tip * tip;
        transformed = vec3(o.x + (q.x + wind.x) * (0.35 + hgt), groundAt(o) - 0.03 + q.y * hgt, o.y + (q.z + wind.y) * (0.35 + hgt)) * vec3(1.0);
        if (keep < 0.01) transformed = vec3(0.0, -100.0, 0.0);
        vTint = cv.rgb * cv.rgb * (0.75 + 0.5 * seed4.z) * mix(vec3(1.0), vec3(1.25, 1.08, 0.7), seed4.w * 0.5); vTip = tip;`,
      normalBody: 'vec3 objectNormal = normalize(vec3(normal.x * 0.5, 1.0, normal.z * 0.5));',
      fragHead: 'varying vec3 vTint; varying float vTip;',
      fragColor: 'diffuseColor.rgb = vTint * mix(0.38, 1.45, vTip); sRough = 0.9; sWrap = 0.5 * vTip; sHeight = 0.0;',
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.mesh.name = 'grass';
  }

  setDensity(f: number) { this.geo.instanceCount = Math.floor(this.max * f); this.mesh.visible = f > 0; }
  update(cam: THREE.Vector3) { this.uCam.value.set(cam.x, cam.z); }
}
