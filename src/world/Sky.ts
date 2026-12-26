/** Sky dome (clouds, sun, two moons), stars, the day-night light rig and the shadow-casting sun. */
import * as THREE from 'three';
import { clamp } from '../engine/math';
import { ENV, ENV_GLSL } from '../render/env';
import type { WeatherLevels } from './Weather';

const VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const FRAG = `
varying vec3 vDir;
uniform vec3 uMoonDir; uniform vec3 uEmberDir; uniform float uNight; uniform float uCover; uniform float uVeil;
${ENV_GLSL}
float clouds(vec2 p) {
  float a = texture2D(tNoise, p * 0.11 + uTime * 0.0009).r;
  float b = texture2D(tNoise, p * 0.37 - uTime * 0.0013).r;
  float c = texture2D(tNoise, p * 0.9 + uTime * 0.002).g;
  return a * 0.62 + b * 0.28 + c * 0.10;
}
vec4 moon(vec3 d, vec3 m, float r, vec3 tint, float seed) {
  float c = dot(d, m); float edge = cos(r);
  vec3 x = normalize(cross(m, vec3(0.0, 1.0, 0.0))), y = cross(x, m);
  vec2 q = vec2(dot(d, x), dot(d, y)) / sin(r);
  float disc = smoothstep(1.0, 0.96, length(q)) * step(0.0, c);
  float z = sqrt(max(1.0 - dot(q, q), 0.0));
  float phase = smoothstep(-0.1, 0.5, dot(vec3(q, z), normalize(vec3(0.6, 0.35, 0.55))));
  float mare = texture2D(tNoise, q * 0.16 + seed).r;
  vec3 col = tint * (0.35 + 0.9 * mare) * (0.06 + phase);
  float halo = pow(max(c, 0.0), 400.0) * 0.07 + pow(max(c, 0.0), 40.0) * 0.02;
  return vec4(col * disc + tint * halo * (1.0 - disc), disc);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyBase(d);
  float s = max(dot(d, uSunDir), 0.0);
  float disc = smoothstep(0.99945, 0.9997, s);
  vec4 m1 = moon(d, uMoonDir, 0.075, vec3(1.0, 0.96, 1.1) * 1.1, 0.1), m2 = moon(d, uEmberDir, 0.028, vec3(1.8, 0.35, 0.22), 0.6);
  c = mix(c, vec3(0.004, 0.006, 0.014), max(m1.a, m2.a) * uNight) + (m1.rgb + m2.rgb) * uNight;
  c += uSunCol * disc * 14.0;
  if (d.y > 0.0) {
    vec2 p = d.xz / (d.y + 0.16);
    float n = clouds(p);
    float cov = smoothstep(uCover, uCover + 0.24, n);
    float toSun = clouds(p + uSunDir.xz * 0.35);
    float lit = clamp(0.55 + (n - toSun) * 3.0, 0.0, 1.0);
    vec3 shade = mix(uSkyHor, uSkyTop, 0.35) * 0.72;
    vec3 cl = shade + uSunCol * (0.05 + 0.17 * lit) + uSunCol * pow(s, 10.0) * 0.35 * (1.0 - cov * 0.6);
    c = mix(c, cl, cov * 0.92 * smoothstep(0.0, 0.16, d.y));
  }
  c = mix(c, skyBase(d), uVeil); // fog hides the clouds, the sun and the moons
  gl_FragColor = vec4(c, 1.0);
}`;

const NO_WEATHER: WeatherLevels & { overcast: number } = { rain: 0, fog: 0, spores: 0, haze: 0, overcast: 0 };

type Stop = [number, number];
/** Colour ramp over sun height, blended in linear light. */
function ramp(out: THREE.Color, stops: Stop[], v: number) {
  const b = new THREE.Color();
  if (v <= stops[0][0]) return out.setHex(stops[0][1]);
  for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) {
    return out.setHex(stops[i - 1][1]).lerp(b.setHex(stops[i][1]), (v - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  }
  return out.setHex(stops[stops.length - 1][1]);
}

const SHADOW_SPAN = 58; // metres either side of the player that receive sun shadows

export class Sky {
  group = new THREE.Group();
  /** Fill light. Kept apart from the dome because interiors hide the dome but still need it. */
  fill = new THREE.Group();
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xbfd0ff, 0x403830, 1);
  ambient = new THREE.AmbientLight(0xffffff, 0.1);
  private mat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  fogColor = new THREE.Color();
  daylight = 1;
  /** Camera exposure: eyes open up a little at night and indoors. */
  exposure = 1;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...ENV, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uEmberDir: { value: new THREE.Vector3(1, 0, 0) }, uNight: { value: 0 }, uCover: { value: 0.46 }, uVeil: { value: 0 } },
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), this.mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);
    // stars: many faint, a few bright
    const n = 1100, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = r * Math.cos(t) * 370; pos[i * 3 + 1] = u * 370 + 4; pos[i * 3 + 2] = r * Math.sin(t) * 370;
      const b = 0.05 + Math.pow(Math.random(), 9) * 2.2, w = Math.random();
      col[i * 3] = b * (0.8 + 0.3 * w); col[i * 3 + 1] = b * 0.9; col[i * 3 + 2] = b * (1.15 - 0.3 * w);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.group.add(this.stars);

    const sh = this.sun.shadow;
    this.sun.castShadow = true;
    sh.mapSize.set(2048, 2048);
    Object.assign(sh.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 420 });
    sh.bias = -0.0004; sh.normalBias = 0.06; sh.radius = 2.5;
    this.group.add(this.sun, this.sun.target);
    this.fill.add(this.hemi, this.ambient);
  }

  /**
   * @param hour 0..24
   * @param regionFog fog colour of the region at full daylight
   * @param dream 0..1 lucidity distortion
   * @param weather how much of each kind hangs over the player
   */
  update(hour: number, regionFog: number, camPos: THREE.Vector3, dream: number, weather = NO_WEATHER) {
    this.group.position.copy(camPos);
    const ang = ((hour - 6) / 24) * Math.PI * 2;  // 0 at 6:00 (sunrise)
    const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.42).normalize();
    const y = sunDir.y;
    const day = clamp(y * 2.6 + 0.45, 0, 1);
    this.daylight = day;
    const dusk = clamp(1 - Math.abs(y - 0.04) * 3.6, 0, 1);
    const region = new THREE.Color(regionFog);

    const top = ramp(ENV.uSkyTop.value, [[-0.25, 0x0b1226], [-0.05, 0x26305c], [0.12, 0x4a66a0], [0.5, 0x4c80c0]], y);
    top.lerp(region, 0.18 * day);
    const hor = ramp(ENV.uSkyHor.value, [[-0.3, 0x1a2440], [-0.08, 0x5a4468], [0.04, 0xd07a50], [0.2, 0xd8b498], [0.5, 0xc8d4dc]], y);
    // gloomy regions (the Heartwound, the Mycelweald) pull the whole sky down with them
    const gloom = clamp(1 - (region.r + region.g + region.b) * 1.1, 0, 1);
    hor.lerp(region, Math.max(0.55 * day * (1 - dusk * 0.55), gloom * 0.8));
    top.lerp(region, gloom * 0.45);
    hor.multiplyScalar(1 - gloom * 0.15); top.multiplyScalar(1 - gloom * 0.2);
    const { overcast } = weather;
    if (overcast > 0) {
      const grey = new THREE.Color().setScalar((hor.r + hor.g + hor.b) / 3), tint = new THREE.Color();
      hor.lerp(grey, 0.45 * Math.max(weather.rain, weather.fog)); top.lerp(hor, 0.75 * overcast);
      const light = 0.25 + 0.75 * day;
      for (const [k, amount] of [[tint.setHex(0x9c8fb4), weather.spores * 0.35], [new THREE.Color(0x7a3040), weather.haze * 0.6]] as const) { k.multiplyScalar(light); hor.lerp(k, amount); top.lerp(k, amount); }
      hor.multiplyScalar(1 - 0.30 * weather.rain); top.multiplyScalar(1 - 0.38 * weather.rain);
    }
    this.fogColor.copy(hor);

    // the moon takes over as the key light once the sun is down
    const moonDir = new THREE.Vector3(-sunDir.x, Math.abs(sunDir.y) * 0.75 + 0.28, -0.45).normalize();
    const night = y < -0.06;
    const key = night ? moonDir : sunDir;
    const fadeKey = clamp(Math.abs(y + 0.06) * 9, 0, 1);
    if (night) this.sun.color.setHex(0x8fa6e0); else ramp(this.sun.color, [[-0.06, 0xff6a30], [0.12, 0xffa560], [0.35, 0xffe2b8], [0.7, 0xfff3e0]], y);
    this.sun.intensity = (night ? 0.55 : 1.4 + 2.6 * clamp(y * 2.4, 0, 1)) * fadeKey * (1 - 0.8 * overcast);
    ENV.uSunDir.value.copy(sunDir);
    ENV.uSunCol.value.copy(this.sun.color).multiplyScalar(night ? 0 : this.sun.intensity * 0.42);

    // snap the shadow frustum to whole texels so shadows do not crawl as the player walks
    const texel = (SHADOW_SPAN * 2) / this.sun.shadow.mapSize.x * 4;
    const cx = Math.round(camPos.x / texel) * texel - camPos.x, cy = Math.round(camPos.y / texel) * texel - camPos.y, cz = Math.round(camPos.z / texel) * texel - camPos.z;
    this.sun.target.position.set(cx, cy, cz);
    this.sun.position.set(cx + key.x * 200, cy + Math.max(key.y, 0.09) * 200, cz + key.z * 200);

    this.hemi.color.copy(top).lerp(hor, 0.45).multiplyScalar(1.6);
    this.hemi.groundColor.setHex(0x584a3c).lerp(region, 0.35).multiplyScalar(0.35 + 0.65 * day);
    this.hemi.intensity = (1.35 + day * 0.4 + gloom * 1.4) * (1 + 0.35 * overcast);
    this.ambient.color.setHex(0x9aa4d8);
    this.ambient.intensity = 0.05 + (1 - day) * 0.12;
    (this.stars.material as THREE.PointsMaterial).opacity = clamp(1 - day * 2.2, 0, 1) * clamp(1 - overcast * 1.4, 0, 1);
    const u = this.mat.uniforms;
    (u.uMoonDir.value as THREE.Vector3).copy(moonDir);
    (u.uEmberDir.value as THREE.Vector3).set(-sunDir.z, 0.42 + 0.15 * Math.sin(ang * 0.5), sunDir.x).normalize();
    u.uCover.value = 0.46 - 0.40 * overcast;
    u.uVeil.value = Math.max(weather.fog * 0.92, weather.haze * 0.7);
    u.uNight.value = clamp(1 - day * 1.6, 0, 1);
    this.exposure = 0.95 + (1 - day) * 0.75;
    ENV.uDream.value = dream;
    ENV.uInterior.value = 0;
  }

  setInterior(ambient: number) {
    this.daylight = 0;
    this.sun.intensity = 0;
    ENV.uInterior.value = 1;
    this.hemi.intensity = 2.4;
    this.hemi.color.setHex(ambient).multiplyScalar(6).lerp(new THREE.Color(0.30, 0.27, 0.26), 0.55);
    this.hemi.groundColor.setHex(ambient).multiplyScalar(3).lerp(new THREE.Color(0.16, 0.13, 0.12), 0.55);
    this.ambient.intensity = 0.15;
    this.ambient.color.setHex(0xc8c0e0);
    this.exposure = 1.8;
  }
}
