/** HDR post-processing: ambient occlusion, bloom, then the ink-and-parchment print: contours, hatching, paper. */
import * as THREE from 'three';
import { ENV } from './env';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DEPTH = /* glsl */ `
uniform highp sampler2D tDepth; uniform mat4 uProj; uniform mat4 uProjInv; uniform vec2 uPx;
float rawDepth(vec2 uv) { return texture2D(tDepth, uv).r; }
float viewDist(float d) { float z = d * 2.0 - 1.0; return uProj[3][2] / (z + uProj[2][2]); }
vec3 viewPos(vec2 uv, float d) { vec4 p = uProjInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`;

const AO_FS = /* glsl */ `
varying vec2 vUv; uniform float uFar; ${DEPTH}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  // sit exactly on a depth texel: half-resolution centres fall between two and flicker
  vec2 uv = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uPx;
  float d = rawDepth(uv);
  if (d > 0.99999 || d < HAND_DEPTH) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPos(uv, d);
  vec2 ex = vec2(uPx.x, 0.0), ey = vec2(0.0, uPx.y);
  vec3 r = viewPos(uv + ex, rawDepth(uv + ex)) - p, l = p - viewPos(uv - ex, rawDepth(uv - ex));
  vec3 u = viewPos(uv + ey, rawDepth(uv + ey)) - p, b = p - viewPos(uv - ey, rawDepth(uv - ey));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float rad = 0.9, occ = 0.0;
  float sr = clamp(rad * uProj[1][1] * 0.5 / -p.z, 0.004, 0.16);
  float a = ign(gl_FragCoord.xy) * 6.2832;
  for (int i = 0; i < 10; i++) {
    float t = (float(i) + 0.5) / 10.0; float ang = a + float(i) * 2.399963;
    vec2 q = uv + vec2(cos(ang) * uProj[0][0] / uProj[1][1], sin(ang)) * sr * t;
    vec3 v = viewPos(q, rawDepth(q)) - p;
    float dd = dot(v, v);
    occ += max(dot(v, n) - 0.025 - 0.006 * -p.z, 0.0) / (dd + 0.02) * max(1.0 - dd / (rad * rad), 0.0);
  }
  float ao = clamp(1.0 - occ * 0.42, 0.0, 1.0);
  gl_FragColor = vec4(mix(ao, 1.0, smoothstep(uFar * 0.35, uFar, -p.z)));
}`.replace('HAND_DEPTH', '0.05');

const DOWN_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uThresh;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tMap, vUv + uPx * vec2(-1.0, -1.0)).rgb; c += texture2D(tMap, vUv + uPx * vec2(1.0, -1.0)).rgb;
  c += texture2D(tMap, vUv + uPx * vec2(-1.0, 1.0)).rgb; c += texture2D(tMap, vUv + uPx * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  if (uThresh > 0.0) { c = min(c, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); c *= max(l - uThresh, 0.0) / max(l, 0.001); }
  gl_FragColor = vec4(c, 1.0);
}`;
const UP_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 4.0;
  c += (texture2D(tMap, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tMap, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tMap, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tMap, vUv - vec2(0.0, uPx.y)).rgb) * 2.0;
  c += texture2D(tMap, vUv + uPx).rgb + texture2D(tMap, vUv - uPx).rgb + texture2D(tMap, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(tMap, vUv + vec2(-uPx.x, uPx.y)).rgb;
  gl_FragColor = vec4(c / 16.0, 1.0);
}`;

const GRADE_FS = /* glsl */ `
varying vec2 vUv; ${DEPTH}
uniform sampler2D tMap; uniform sampler2D tAO; uniform sampler2D tBloom; uniform vec2 uAoPx;
uniform float uExposure; uniform float uTime; uniform float uDream; uniform float uBloom; uniform float uLine; uniform float uInterior; uniform sampler2D tNoise; uniform vec2 uFogRange; uniform float uMist;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 filmic(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec2 uv = vUv;
  if (uDream > 0.0) uv += uDream * 0.006 * vec2(sin(uv.y * 14.0 + uTime * 1.3), cos(uv.x * 11.0 + uTime));
  vec3 c = texture2D(tMap, uv).rgb;
  float ao = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) ao += texture2D(tAO, uv + (vec2(float(i), float(j)) - 1.5) * uAoPx).r;
  ao /= 16.0;
  c *= mix(vec3(1.0), mix(vec3(0.10, 0.09, 0.14), vec3(1.0), ao), 0.9);
  c += texture2D(tBloom, uv).rgb * uBloom;
  c *= uExposure;
  // contour lines from depth curvature, which is zero across any flat plane
  float d0 = rawDepth(uv), dist = viewDist(d0);
  bool hand = d0 < 0.05, sky = d0 > 0.99999;
  vec2 w = uPx * uLine;
  float dl = rawDepth(uv - vec2(w.x, 0.0)), dr = rawDepth(uv + vec2(w.x, 0.0)), du = rawDepth(uv + vec2(0.0, w.y)), dd = rawDepth(uv - vec2(0.0, w.y));
  float line = 0.0;
  if (hand || min(min(dl, dr), min(du, dd)) < 0.05) {
    // hands live in their own slice of the depth buffer: only their silhouette and folds
    float lap = abs(dl + dr + du + dd - 4.0 * d0);
    line = hand ? smoothstep(0.00012, 0.0004, lap) : 1.0;
  } else {
    float near = min(min(dl, dr), min(min(du, dd), d0)), nd = viewDist(near);
    float e = abs(dl + dr + du + dd - 4.0 * d0) * nd * nd / 0.08 / max(nd, 0.5);
    float far = smoothstep(18.0, 150.0, nd);
    line = smoothstep(0.05, 0.15, e) * mix(1.0, 0.45, far);
    // in thick weather the pen lifts: outlines fade into bare paper with whatever they were drawn around
    if (uMist > 0.0) line *= mix(1.0, exp(-pow(max(nd - uFogRange.x * 0.4, 0.0) / uFogRange.y * 1.35, 1.6)), min(uMist * 1.5, 1.0));
  }
  c = filmic(c * 1.08);
  float l = lum(c);
  // cross-hatching follows the page, thickening as the tone darkens
  vec2 h = gl_FragCoord.xy * 0.7071 / uLine;
  float wob = sin(gl_FragCoord.y * 0.031) * 1.4 + sin(gl_FragCoord.x * 0.017) * 1.4;
  float s1 = abs(fract((h.x + h.y + wob) / 6.5) - 0.5) * 2.0, s2 = abs(fract((h.x - h.y - wob) / 6.5) - 0.5) * 2.0;
  float t1 = 1.0 - smoothstep(0.03, 0.105, l), t2 = 1.0 - smoothstep(0.006, 0.032, l);
  float ink = max(smoothstep(1.0 - 0.52 * t1, 1.12 - 0.52 * t1, s1) * t1, smoothstep(1.0 - 0.4 * t2, 1.12 - 0.4 * t2, s2) * t2);
  if (sky && uInterior < 0.5) ink *= 0.25;
  // darks lift to a sepia wash so the hatching, not blackness, carries the shadow
  vec3 hue = c / max(l, 0.0008), sepia = (sky && uInterior < 0.5) ? vec3(0.62, 0.95, 1.75) : vec3(1.30, 0.95, 0.80);
  float floorL = (sky && uInterior < 0.5) ? 0.026 : 0.060;
  c = mix(c, mix(sepia, clamp(hue, 0.0, 2.2), 0.45) * (floorL + l * 0.55), 1.0 - smoothstep(0.0, floorL * 2.2, l));
  c = mix(c, c * 0.40, ink * 0.8);
  float g = lum(c);
  if (sky) c = mix(c, g * vec3(1.06, 1.0, 0.88), 0.35 * (1.0 - uInterior)); // skies fade first on old paper
  c = mix(vec3(g) * vec3(1.05, 0.99, 0.90), c, 0.86);
  c = mix(c, c * 0.12 + vec3(0.010, 0.006, 0.008), line);
  // paper: fibre, foxing and a warm white
  vec2 q = gl_FragCoord.xy / uLine;
  float fibre = texture2D(tNoise, q * vec2(0.0042, 0.0031)).g, blot = texture2D(tNoise, q * 0.00062).r;
  c *= vec3(1.055, 0.985, 0.865) * (0.92 + 0.10 * fibre + 0.07 * blot);
  c += vec3(0.020, 0.014, 0.006) * (0.5 + fibre);
  if (uDream > 0.0) { float g2 = lum(c); c = mix(vec3(g2), c, 1.0 + uDream * 0.8); c = mix(c, c.gbr, uDream * 0.25 * (0.5 + 0.5 * sin(uTime * 0.25))); }
  vec2 v = vUv - 0.5; c *= mix(vec3(1.0), vec3(0.72, 0.62, 0.49), smoothstep(0.24, 0.72, dot(v, v) * 1.25 + (blot - 0.5) * 0.06));
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0);
  gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
}`;

const BLOOM_LEVELS = 5;

export class Pipeline {
  exposure = 1;
  dream = 0;
  bloom = 0.10;
  ao = true;
  /** Distance at which contact shading has faded out; keep it inside the fog. */
  aoFar = 60;
  private scene!: THREE.WebGLRenderTarget;
  private aoRT!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene();
  private mAO: THREE.ShaderMaterial;
  private mDown: THREE.ShaderMaterial;
  private mUp: THREE.ShaderMaterial;
  private mGrade: THREE.ShaderMaterial;
  private size = new THREE.Vector2();
  private samples = 4;

  constructor(private r: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    const depth = () => ({ tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } });
    const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.mAO = mk(AO_FS, { ...depth(), uFar: { value: 60 } });
    this.mDown = mk(DOWN_FS, { tMap: { value: null }, uPx: { value: new THREE.Vector2() }, uThresh: { value: 0 } });
    this.mUp = mk(UP_FS, { tMap: { value: null }, uPx: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mGrade = mk(GRADE_FS, {
      ...depth(), tMap: { value: null }, tAO: { value: null }, tBloom: { value: null }, uAoPx: { value: new THREE.Vector2() },
      uExposure: { value: 1 }, uTime: { value: 0 }, uDream: { value: 0 }, uBloom: { value: 0.1 }, uLine: { value: 1 }, tNoise: ENV.tNoise, uInterior: ENV.uInterior, uFogRange: ENV.uFogRange, uMist: ENV.uMist,
    });
  }

  setSamples(n: number) { if (n !== this.samples) { this.samples = n; this.size.set(0, 0); } }

  private alloc() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    if (s.equals(this.size)) return;
    this.size.copy(s);
    this.scene?.depthTexture?.dispose(); this.scene?.dispose(); this.aoRT?.dispose(); this.mips.forEach((m) => m.dispose());
    const w = Math.max(2, s.x), h = Math.max(2, s.y);
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples });
    this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.aoRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });
    this.mips = [];
    for (let i = 0; i < BLOOM_LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), { type: THREE.HalfFloatType, depthBuffer: false }));
  }

  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(target);
    this.r.render(this.quadScene, this.cam);
  }

  /** Draw the world, then optionally the first-person hands in front of it, then post-process to the canvas. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, hands: { scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null, time: number) {
    this.alloc();
    const r = this.r, gl = r.getContext();
    r.setRenderTarget(this.scene);
    r.clear();
    r.render(scene, camera);
    if (hands) {
      // squeeze the hands into the nearest slice of the depth buffer: always in front, world depth intact
      gl.depthRange(0, 0.04);
      const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      r.render(hands.scene, hands.camera);
      r.shadowMap.autoUpdate = auto;
      gl.depthRange(0, 1);
    }
    const w = this.scene.width, h = this.scene.height;
    for (const m of [this.mAO, this.mGrade]) {
      m.uniforms.tDepth.value = this.scene.depthTexture;
      m.uniforms.uProj.value.copy(camera.projectionMatrix); m.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
      m.uniforms.uPx.value.set(1 / w, 1 / h);
    }
    this.mAO.uniforms.uFar.value = this.aoFar;
    if (this.ao) this.pass(this.mAO, this.aoRT);
    else { r.setRenderTarget(this.aoRT); const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(c, a); }
    let src: THREE.WebGLRenderTarget = this.scene;
    this.mips.forEach((m, i) => {
      this.mDown.uniforms.tMap.value = src.texture; this.mDown.uniforms.uPx.value.set(0.5 / src.width, 0.5 / src.height).multiplyScalar(i ? 2 : 1);
      this.mDown.uniforms.uThresh.value = i ? 0 : 0.9 / this.exposure;
      this.pass(this.mDown, m); src = m;
    });
    const auto = r.autoClear; r.autoClear = false;
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
      this.mUp.uniforms.tMap.value = this.mips[i].texture; this.mUp.uniforms.uPx.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.pass(this.mUp, this.mips[i - 1]);
    }
    const g = this.mGrade;
    g.uniforms.uLine.value = Math.max(1, h / 900); // pen width stays the same at any resolution
    g.uniforms.tMap.value = this.scene.texture; g.uniforms.tAO.value = this.aoRT.texture; g.uniforms.tBloom.value = this.mips[0].texture;
    g.uniforms.uAoPx.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
    g.uniforms.uExposure.value = this.exposure; g.uniforms.uTime.value = time; g.uniforms.uDream.value = this.dream; g.uniforms.uBloom.value = this.bloom;
    this.pass(g, null);
    r.autoClear = auto;
  }
}
