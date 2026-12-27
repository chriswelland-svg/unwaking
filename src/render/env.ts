/** Uniforms and GLSL shared by every world material, the sky, the water and the grass. */
import * as THREE from 'three';
import { noiseTexture } from './textures';

export const ENV = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSkyTop: { value: new THREE.Color(0.1, 0.2, 0.4) },
  uSkyHor: { value: new THREE.Color(0.5, 0.55, 0.6) },
  uFogRange: { value: new THREE.Vector2(40, 260) },
  uFogCol: { value: new THREE.Color(0, 0, 0) },
  uInterior: { value: 0 },
  uDream: { value: 0 },
  /** How much weather hangs in the air, 0..1. */
  uMist: { value: 0 },
  tNoise: { value: noiseTexture() as THREE.Texture },
};

export const ENV_GLSL = /* glsl */ `
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyTop; uniform vec3 uSkyHor;
uniform vec2 uFogRange; uniform vec3 uFogCol; uniform float uInterior; uniform float uDream; uniform float uMist;
uniform sampler2D tNoise;
/** Sky colour without clouds. Fog fades to this, so distant land melts into the sky behind it. */
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uSkyHor, uSkyTop, 1.0 - exp(-h * 3.2));
  float s = max(dot(d, uSunDir), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.5, h);
  c += uSunCol * (pow(s, 6.0) * 0.10 * low + pow(s, 48.0) * 0.16);
  c += uDream * vec3(0.10, 0.0, 0.13) * (0.5 + 0.5 * sin(d.x * 12.0 + d.z * 9.0 + d.y * 20.0 + uTime * 0.4));
  return c;
}
vec3 applyFog(vec3 col, vec3 wpos) {
  vec3 v = wpos - cameraPosition;
  float dist = length(v);
  float t = max(dist - uFogRange.x * 0.4, 0.0) / max(uFogRange.y, 1.0);
  if (uMist > 0.0) t *= 1.0 + uMist * 1.5 * (texture2D(tNoise, wpos.xz * 0.006 + uTime * vec2(0.0035, 0.002)).r - 0.45); // drifting banks
  if (uInterior > 0.5) return mix(col, uFogCol, 1.0 - exp(-t * t * 1.3));
  float low = exp(-max(wpos.y - 2.0, 0.0) * 0.022);
  float f = 1.0 - exp(-pow(t * 1.35, 1.6) * (0.45 + 0.9 * low));
  vec3 d = v / max(dist, 0.001);
  return mix(col, skyBase(normalize(vec3(d.x, max(d.y, 0.0) * 0.6, d.z))), clamp(f, 0.0, 1.0));
}
`;
