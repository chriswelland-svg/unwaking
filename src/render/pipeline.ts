/** HDR post-processing: ambient occlusion, bloom, the art-direction filter, tone mapping and grading. */
import * as THREE from 'three';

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
uniform float uExposure; uniform float uTime; uniform float uDream; uniform float uBloom;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 filmic(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
#if LOOK == 1
/** Kuwahara filter: flattens texture into dabs of paint while keeping edges crisp. */
vec3 paint(vec2 uv) {
  float uPx2 = clamp(1.0 / (uPx.y * 900.0), 0.7, 2.0);
  vec3 best = vec3(0.0); float bv = 1e9;
  float jag = hash(floor(gl_FragCoord.xy / 3.0)) * 0.6;
  for (int s = 0; s < 4; s++) {
    vec2 o = vec2(s == 0 || s == 2 ? -1.0 : 1.0, s < 2 ? -1.0 : 1.0);
    vec3 m = vec3(0.0); float q = 0.0;
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec3 c = texture2D(tMap, uv + o * vec2(float(i), float(j)) * uPx * (1.5 + jag * 0.5) * uPx2).rgb; c = c / (1.0 + lum(c));
      m += c; q += dot(c, c);
    }
    m /= 16.0; float v = q / 16.0 - dot(m, m);
    if (v < bv) { bv = v; best = m; }
  }
  return best / max(1.0 - lum(best), 0.02);
}
#endif
void main() {
  vec2 uv = vUv;
  if (uDream > 0.0) uv += uDream * 0.006 * vec2(sin(uv.y * 14.0 + uTime * 1.3), cos(uv.x * 11.0 + uTime));
  #if LOOK == 1
  vec3 c = paint(uv);
  #else
  vec3 c = texture2D(tMap, uv).rgb;
  #endif
  float ao = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) ao += texture2D(tAO, uv + (vec2(float(i), float(j)) - 1.5) * uAoPx).r;
  ao /= 16.0;
  c *= mix(vec3(1.0), mix(vec3(0.10, 0.09, 0.14), vec3(1.0), ao), 0.9);
  c += texture2D(tBloom, uv).rgb * uBloom;
  c *= uExposure;
  #if LOOK == 2
  { // ink: contour lines from depth curvature (zero on any flat plane), hatching in the darks
    float d0 = rawDepth(uv), dist = viewDist(d0);
    vec2 w = uPx * 1.1;
    float lap = rawDepth(uv + vec2(w.x, 0.0)) + rawDepth(uv - vec2(w.x, 0.0)) + rawDepth(uv + vec2(0.0, w.y)) + rawDepth(uv - vec2(0.0, w.y)) - 4.0 * d0;
    float e = abs(lap) * dist * dist / 0.08 / max(dist, 0.5);
    float line = smoothstep(0.05, 0.14, e) * (1.0 - 0.75 * smoothstep(25.0, 160.0, dist));
    c = filmic(c * 1.05);
    float l = lum(c);
    vec2 h = gl_FragCoord.xy * 0.7071; float wob = sin(gl_FragCoord.y * 0.05) * 1.5;
    float h1 = smoothstep(0.55, 0.9, abs(fract((h.x + h.y + wob) / 7.0) - 0.5) * 2.0);
    float h2 = smoothstep(0.6, 0.95, abs(fract((h.x - h.y - wob) / 7.0) - 0.5) * 2.0);
    float sky = step(0.99999, d0);
    float dark = (1.0 - smoothstep(0.02, 0.07, l)) * h1 * 0.5 + (1.0 - smoothstep(0.005, 0.025, l)) * h2 * 0.5;
    c = mix(c, vec3(0.012, 0.010, 0.022), clamp(dark, 0.0, 1.0) * (1.0 - sky));
    c = mix(c, c * 0.10 + vec3(0.006, 0.004, 0.012), line);
    float g = lum(c); c = mix(vec3(g), c, 0.86);
    c *= mix(vec3(1.0), vec3(1.06, 0.98, 0.85), 1.0);
    c *= 0.95 + 0.09 * hash(floor(gl_FragCoord.xy * 0.5));
  }
  #else
  c = filmic(c);
  float g = lum(c);
  #if LOOK == 1
  c = mix(vec3(g), c, 1.3);
  c = mix(c, c * vec3(0.90, 0.95, 1.14), (1.0 - smoothstep(0.0, 0.35, g)) * 0.7);
  c = mix(c, c * vec3(1.08, 1.0, 0.88), smoothstep(0.35, 0.9, g) * 0.7);
  #else
  c = mix(vec3(g), c, 0.94);
  c = mix(c, c * vec3(0.93, 0.98, 1.08), (1.0 - smoothstep(0.0, 0.4, g)) * 0.7);
  #endif
  #endif
  if (uDream > 0.0) { float g2 = lum(c); c = mix(vec3(g2), c, 1.0 + uDream * 0.8); c = mix(c, c.gbr, uDream * 0.25 * (0.5 + 0.5 * sin(uTime * 0.25))); }
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0);
  gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
}`;

export type Look = 0 | 1 | 2;
const BLOOM_LEVELS = 5;

export class Pipeline {
  exposure = 1;
  dream = 0;
  bloom = 0.10;
  ao = true;
  /** Distance at which contact shading has faded out; keep it inside the fog. */
  aoFar = 60;
  look: Look = 0;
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
      uExposure: { value: 1 }, uTime: { value: 0 }, uDream: { value: 0 }, uBloom: { value: 0.1 },
    }, { defines: { LOOK: 0 } });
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
    if (g.defines!.LOOK !== this.look) { g.defines!.LOOK = this.look; g.needsUpdate = true; }
    g.uniforms.tMap.value = this.scene.texture; g.uniforms.tAO.value = this.aoRT.texture; g.uniforms.tBloom.value = this.mips[0].texture;
    g.uniforms.uAoPx.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
    g.uniforms.uExposure.value = this.exposure; g.uniforms.uTime.value = time; g.uniforms.uDream.value = this.dream; g.uniforms.uBloom.value = this.bloom;
    this.pass(g, null);
    r.autoClear = auto;
  }
}
