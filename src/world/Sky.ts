/** Sky dome, sun/moons, stars, day-night lighting and fog colour. */
import * as THREE from 'three';
import { clamp, lerpColor } from '../engine/math';

const VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const FRAG = `
uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float dream;
varying vec3 vDir;
void main() {
  float h = vDir.y;
  vec3 c = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(horizon, bottom, clamp(-h * 3.0, 0.0, 1.0));
  float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
  c += sunColor * (pow(sd, 400.0) * 1.5 + pow(sd, 8.0) * 0.25);
  // dream bands
  c += dream * vec3(0.25, 0.0, 0.3) * (0.5 + 0.5 * sin(vDir.x * 12.0 + vDir.z * 9.0 + h * 20.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export class Sky {
  group = new THREE.Group();
  sun = new THREE.DirectionalLight(0xffffff, 1.2);
  hemi = new THREE.HemisphereLight(0xbfd0ff, 0x403830, 0.6);
  ambient = new THREE.AmbientLight(0xffffff, 0.15);
  private mat: THREE.ShaderMaterial;
  private dome: THREE.Mesh;
  private stars: THREE.Points;
  private moon: THREE.Mesh;
  private ember: THREE.Mesh;
  fogColor = new THREE.Color();
  daylight = 1;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color(0x202830) },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(0xfff0c0) }, dream: { value: 0 },
      },
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12), this.mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);
    // stars
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      pos[i * 3] = r * Math.cos(t) * 700; pos[i * 3 + 1] = Math.abs(u) * 700 + 20; pos[i * 3 + 2] = r * Math.sin(t) * 700;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    this.stars.frustumCulled = false;
    this.group.add(this.stars);
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(38, 16), new THREE.MeshBasicMaterial({ color: 0xe8e4f0, fog: false }));
    this.ember = new THREE.Mesh(new THREE.CircleGeometry(14, 12), new THREE.MeshBasicMaterial({ color: 0xff5040, fog: false }));
    this.group.add(this.moon, this.ember);
    this.sun.position.set(100, 200, 50);
    this.group.add(this.sun, this.sun.target, this.hemi, this.ambient);
  }

  /**
   * @param hour 0..24
   * @param regionFog fog colour of the region at full daylight
   * @param dream 0..1 lucidity distortion
   */
  update(hour: number, regionFog: number, camPos: THREE.Vector3, dream: number) {
    this.group.position.copy(camPos);
    const ang = ((hour - 6) / 24) * Math.PI * 2;  // 0 at 6:00 (sunrise)
    const sunY = Math.sin(ang), sunX = Math.cos(ang);
    const sunDir = new THREE.Vector3(sunX, sunY, 0.35).normalize();
    this.sun.position.copy(sunDir).multiplyScalar(300);
    this.sun.target.position.set(0, 0, 0);
    const day = clamp(sunY * 2.2 + 0.5, 0, 1);
    this.daylight = day;
    const dusk = clamp(1 - Math.abs(sunY) * 3.5, 0, 1); // near horizon
    const topDay = 0x5a7ab0, topNight = 0x18203a;
    const top = lerpColor(topNight, topDay, day);
    let hor = lerpColor(0x2a3048, regionFog, day);
    hor = lerpColor(hor, 0xe08050, dusk * 0.55 * (sunY > -0.2 ? 1 : 0));
    (this.mat.uniforms.top.value as THREE.Color).setHex(top);
    (this.mat.uniforms.horizon.value as THREE.Color).setHex(hor);
    (this.mat.uniforms.bottom.value as THREE.Color).setHex(lerpColor(0x0a0c12, 0x50585a, day));
    (this.mat.uniforms.sunDir.value as THREE.Vector3).copy(sunDir);
    (this.mat.uniforms.sunColor.value as THREE.Color).setHex(sunY > -0.1 ? lerpColor(0xff8040, 0xfff0c0, clamp(sunY * 3, 0, 1)) : 0x000000);
    this.mat.uniforms.dream.value = dream;
    this.fogColor.setHex(hor);
    this.sun.intensity = 0.3 + day * 1.2;
    this.sun.color.setHex(lerpColor(0xff9050, 0xfff4e0, clamp(sunY * 2.5, 0, 1)));
    this.hemi.intensity = 0.55 + day * 0.4;
    this.hemi.color.setHex(lerpColor(0x6070b0, 0xbfd0ff, day));
    this.hemi.groundColor.setHex(lerpColor(0x181818, 0x4a4038, day));
    this.ambient.intensity = 0.25 + (1 - day) * 0.15;
    (this.stars.material as THREE.PointsMaterial).opacity = clamp(1 - day * 1.6, 0, 1);
    // moons opposite the sun
    const m = sunDir.clone().multiplyScalar(-600); m.y = Math.abs(m.y) * 0.8 + 120;
    this.moon.position.copy(m); this.moon.lookAt(0, 0, 0);
    const e2 = new THREE.Vector3(-sunDir.z * 500, 260 + 100 * Math.sin(ang * 0.5), sunDir.x * 500);
    this.ember.position.copy(e2); this.ember.lookAt(0, 0, 0);
    this.moon.visible = this.ember.visible = day < 0.7;
  }

  setInterior(ambient: number) {
    this.daylight = 0;
    this.sun.intensity = 0;
    this.hemi.intensity = 0.7;
    this.hemi.color.setHex(ambient).multiplyScalar(4);
    this.hemi.groundColor.setHex(ambient);
    this.ambient.intensity = 0.75;
    this.ambient.color.setHex(0xffffff);
  }
}
