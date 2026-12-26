/**
 * Procedural audio: every sound is synthesised with WebAudio, so the project ships with zero audio
 * assets. Replace any entry in `play()` with a sample later without touching game code.
 */
export type SoundName =
  | 'swing' | 'hit' | 'hitFlesh' | 'block' | 'hurt' | 'step' | 'stepWood' | 'jump' | 'land' | 'cast' | 'castFail'
  | 'spellHit' | 'pickup' | 'gold' | 'ui' | 'open' | 'door' | 'pulse' | 'levelup' | 'skillup' | 'death' | 'splash'
  | 'bow' | 'arrowHit' | 'drink' | 'eat' | 'creature' | 'crime' | 'whisper' | 'journal';

type Ambience = 'shore' | 'salt' | 'weald' | 'ribs' | 'heart' | 'interior' | 'crypt' | 'none';

export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  amb!: GainNode;
  volume = 0.7;
  private noiseBuf!: AudioBuffer;
  private ambNodes: AudioNode[] = [];
  private ambName: Ambience = 'none';

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.8; this.sfx.connect(this.master);
    this.amb = this.ctx.createGain(); this.amb.gain.value = 0.35; this.amb.connect(this.master);
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Resume sound that the browser is holding back until the player does something. */
  wake() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); }

  setVolume(v: number) { this.volume = v; if (this.master) this.master.gain.value = v; }

  private noise(dur: number, freq: number, q: number, type: BiquadFilterType, gain: number, when = 0, sweepTo?: number) {
    const c = this.ctx!; const t = c.currentTime + when;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, when = 0, slideTo?: number, attack = 0.005) {
    const c = this.ctx!; const t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }

  play(name: SoundName, vol = 1, pitch = 1) {
    if (!this.ctx) return;
    const v = vol;
    switch (name) {
      case 'swing': this.noise(0.18, 900 * pitch, 1.2, 'bandpass', 0.35 * v, 0, 2400 * pitch); break;
      case 'bow': this.noise(0.12, 1800, 2, 'bandpass', 0.3 * v); this.tone(220 * pitch, 0.15, 'triangle', 0.15 * v, 0, 110); break;
      case 'hit': this.noise(0.12, 300 * pitch, 1, 'lowpass', 0.6 * v); this.tone(90 * pitch, 0.12, 'sine', 0.4 * v, 0, 50); break;
      case 'hitFlesh': this.noise(0.15, 500 * pitch, 0.8, 'lowpass', 0.6 * v); this.tone(120 * pitch, 0.1, 'square', 0.12 * v, 0, 60); break;
      case 'block': this.tone(820 * pitch, 0.25, 'square', 0.12 * v, 0, 700); this.noise(0.08, 3000, 3, 'bandpass', 0.3 * v); break;
      case 'hurt': this.tone(200 * pitch, 0.2, 'sawtooth', 0.15 * v, 0, 120); this.noise(0.1, 600, 1, 'lowpass', 0.3 * v); break;
      case 'step': this.noise(0.07, 380 * pitch, 0.7, 'lowpass', 0.18 * v); break;
      case 'stepWood': this.noise(0.06, 700 * pitch, 1.5, 'bandpass', 0.22 * v); this.tone(160 * pitch, 0.05, 'sine', 0.08 * v); break;
      case 'jump': this.noise(0.08, 500, 0.7, 'lowpass', 0.15 * v); break;
      case 'land': this.noise(0.12, 250, 0.7, 'lowpass', 0.35 * v); break;
      case 'cast': this.tone(300 * pitch, 0.35, 'sine', 0.2 * v, 0, 900 * pitch); this.noise(0.3, 2000, 4, 'bandpass', 0.15 * v, 0, 5000); break;
      case 'castFail': this.tone(300, 0.3, 'sawtooth', 0.12 * v, 0, 80); break;
      case 'spellHit': this.noise(0.35, 1200 * pitch, 1, 'bandpass', 0.4 * v, 0, 200); this.tone(600 * pitch, 0.3, 'sine', 0.15 * v, 0, 150); break;
      case 'pickup': this.tone(660, 0.08, 'triangle', 0.15 * v); this.tone(990, 0.1, 'triangle', 0.12 * v, 0.06); break;
      case 'gold': this.tone(1400, 0.08, 'square', 0.06 * v); this.tone(1800, 0.12, 'square', 0.05 * v, 0.05); break;
      case 'ui': this.tone(520, 0.05, 'triangle', 0.08 * v); break;
      case 'open': this.noise(0.25, 400, 2, 'bandpass', 0.25 * v, 0, 250); break;
      case 'door': this.noise(0.4, 200, 3, 'bandpass', 0.35 * v, 0, 120); this.tone(70, 0.3, 'sine', 0.2 * v); break;
      case 'pulse': this.tone(48, 0.5, 'sine', 0.9 * v, 0, 30, 0.02); this.tone(44, 0.6, 'sine', 0.8 * v, 0.45, 28, 0.02); this.noise(0.6, 80, 1, 'lowpass', 0.5 * v); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.12 * v, i * 0.12)); break;
      case 'skillup': this.tone(784, 0.25, 'triangle', 0.1 * v); this.tone(1046, 0.35, 'triangle', 0.1 * v, 0.1); break;
      case 'death': this.tone(220, 1.4, 'sawtooth', 0.15 * v, 0, 40); this.noise(1.0, 300, 1, 'lowpass', 0.3 * v, 0, 60); break;
      case 'splash': this.noise(0.4, 1500, 0.5, 'lowpass', 0.3 * v, 0, 300); break;
      case 'arrowHit': this.noise(0.08, 1200, 2, 'bandpass', 0.3 * v); break;
      case 'drink': [0, 0.12, 0.24].forEach((w) => this.tone(300 + Math.random() * 80, 0.08, 'sine', 0.1 * v, w, 200)); break;
      case 'eat': [0, 0.15].forEach((w) => this.noise(0.08, 900, 2, 'bandpass', 0.2 * v, w)); break;
      case 'creature': this.tone(140 * pitch, 0.4, 'sawtooth', 0.08 * v, 0, 90 * pitch); this.noise(0.3, 500 * pitch, 2, 'bandpass', 0.15 * v); break;
      case 'crime': this.tone(440, 0.15, 'square', 0.1 * v); this.tone(330, 0.3, 'square', 0.1 * v, 0.15); break;
      case 'whisper': this.noise(1.2, 2500, 6, 'bandpass', 0.12 * v, 0, 1800); break;
      case 'journal': this.noise(0.2, 3000, 1, 'highpass', 0.12 * v); this.tone(880, 0.3, 'sine', 0.06 * v, 0.05); break;
    }
  }

  private weatherNow = '';
  private weatherBed: { patter: GainNode; roar: GainNode; breath: GainNode } | null = null;
  /** Rain and dreamrot haze, laid over the region's own ambience. Indoors only the roar on the roof comes through. */
  setWeather(rain: number, haze: number, indoors: boolean) {
    const key = `${rain.toFixed(2)} ${haze.toFixed(2)} ${indoors}`;
    if (!this.ctx || key === this.weatherNow) return;
    this.weatherNow = key;
    const c = this.ctx;
    if (!this.weatherBed) {
      if (rain + haze === 0) return;
      const band = (type: BiquadFilterType, freq: number, q: number) => {
        const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(this.amb); src.start(0, Math.random());
        return g;
      };
      this.weatherBed = { patter: band('highpass', 3800, 0.4), roar: band('lowpass', 620, 0.5), breath: band('bandpass', 170, 2.5) };
    }
    const b = this.weatherBed, to = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, c.currentTime, 0.5);
    to(b.patter, indoors ? 0 : rain * 0.16); to(b.roar, rain * (indoors ? 0.22 : 0.5)); to(b.breath, haze * 0.9);
  }

  /** Looping ambient bed per region (wind, surf, spores, heartbeat). */
  setAmbience(name: Ambience) {
    if (!this.ctx || name === this.ambName) return;
    this.ambName = name;
    const c = this.ctx;
    for (const n of this.ambNodes) { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* already stopped */ } n.disconnect(); }
    this.ambNodes = [];
    if (name === 'none') return;
    const out = c.createGain(); out.gain.value = 0; out.connect(this.amb);
    out.gain.linearRampToValueAtTime(1, c.currentTime + 2);
    this.ambNodes.push(out);
    const addNoise = (freq: number, q: number, gain: number, lfoRate = 0, lfoDepth = 0) => {
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(out); src.start();
      this.ambNodes.push(src, f, g);
      if (lfoRate) {
        const lfo = c.createOscillator(); lfo.frequency.value = lfoRate;
        const lg = c.createGain(); lg.gain.value = lfoDepth; lfo.connect(lg); lg.connect(g.gain); lfo.start();
        this.ambNodes.push(lfo, lg);
      }
    };
    const addDrone = (freq: number, gain: number, type: OscillatorType = 'sine') => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = c.createGain(); g.gain.value = gain; o.connect(g); g.connect(out); o.start();
      this.ambNodes.push(o, g);
    };
    switch (name) {
      case 'shore': addNoise(500, 0.4, 0.5, 0.12, 0.35); addNoise(2500, 0.8, 0.05); break;
      case 'salt': addNoise(1200, 1.5, 0.25, 0.07, 0.2); addDrone(110, 0.02, 'triangle'); break;
      case 'weald': addNoise(3000, 3, 0.06, 0.3, 0.04); addDrone(146.8, 0.025); addDrone(220, 0.015); break;
      case 'ribs': addNoise(700, 2, 0.35, 0.09, 0.3); addDrone(98, 0.02); break;
      case 'heart': addNoise(200, 1, 0.3, 0.8, 0.25); addDrone(55, 0.06); addDrone(82.4, 0.03, 'triangle'); break;
      case 'interior': addNoise(300, 1, 0.04); break;
      case 'crypt': addNoise(250, 1, 0.08, 0.05, 0.05); addDrone(61.7, 0.04); addDrone(92.5, 0.02); break;
    }
  }
}

export const audio = new Audio();
