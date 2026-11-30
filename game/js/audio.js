// Synthesized sound effects and a soft ambient loop (Web Audio, no files).

export const Sfx = {
  ctx: null, master: null, sfxBus: null, musicBus: null, muted: false, hum: null, loop: null, musicOn: false,

  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.8; this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.16; this.musicBus.connect(this.master);
    // one shared noise buffer
    const len = this.ctx.sampleRate * 1.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  },

  tone(freq, dur = 0.15, type = "sine", vol = 0.3, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  },

  noise(dur = 0.3, vol = 0.2, freq = 1200, type = "bandpass", q = 0.8, delay = 0, sweepTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  },

  click() { this.tone(880, 0.06, "triangle", 0.18, 1320); },
  tap() { this.tone(660, 0.05, "sine", 0.15); },
  pop() { this.tone(520, 0.12, "sine", 0.28, 1400); this.noise(0.06, 0.05, 3000, "highpass"); },
  whoosh() { this.noise(0.45, 0.18, 400, "bandpass", 0.7, 0, 2600); },
  spray() { this.noise(0.25, 0.12, 5000, "highpass", 0.5); },
  sizzle(d = 0.6) { this.noise(d, 0.08, 6000, "highpass", 0.4); },
  drip() { this.tone(1200, 0.12, "sine", 0.22, 420); },
  zap() { this.tone(1800, 0.08, "square", 0.06, 600); this.noise(0.08, 0.06, 2500); },
  tick() { this.tone(1500, 0.03, "square", 0.05); },
  lock() { this.tone(440, 0.08, "triangle", 0.2); this.tone(880, 0.12, "triangle", 0.2, null, 0.07); },
  fail() { this.tone(300, 0.22, "sawtooth", 0.12, 140); this.tone(220, 0.3, "sawtooth", 0.1, 110, 0.12); },
  coin() { this.tone(988, 0.08, "square", 0.12); this.tone(1319, 0.25, "square", 0.12, null, 0.07); },
  chime() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.35, "sine", 0.18, null, i * 0.07)); },
  success() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, "triangle", 0.2, null, i * 0.08)); },
  perfect() { this.success(); [1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.4, "sine", 0.12, null, 0.34 + i * 0.06)); },
  fanfare() {
    const n = [523, 659, 784, 1047, 784, 1047, 1319];
    n.forEach((f, i) => { this.tone(f, 0.3, "triangle", 0.22, null, i * 0.11); this.tone(f / 2, 0.3, "sine", 0.12, null, i * 0.11); });
  },
  meow() { this.tone(700, 0.18, "sine", 0.2, 1100); this.tone(1100, 0.22, "sine", 0.16, 650, 0.16); },

  // continuous hum (spinner, scanner, plasma)
  humStart(freq = 120, vol = 0.06, type = "sawtooth") {
    if (!this.ctx) return;
    this.humStop();
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    o.type = type; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = 900;
    g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08);
    o.connect(f); f.connect(g); g.connect(this.sfxBus); o.start();
    this.hum = { o, g, f };
  },
  humSet(freq, vol) {
    if (!this.hum) return;
    const t = this.ctx.currentTime;
    if (freq != null) this.hum.o.frequency.setTargetAtTime(freq, t, 0.05);
    if (vol != null) this.hum.g.gain.setTargetAtTime(vol, t, 0.05);
  },
  humStop() {
    if (!this.hum) return;
    const h = this.hum; this.hum = null;
    h.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    setTimeout(() => { try { h.o.stop(); } catch (e) {} }, 300);
  },

  // gentle ambient music: pentatonic plucks over a pad
  musicStart() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const notes = [392, 440, 523, 587, 659, 784, 880];
    const pad = this.ctx.createOscillator(), pg = this.ctx.createGain();
    pad.type = "sine"; pad.frequency.value = 130.8; pg.gain.value = 0.25;
    pad.connect(pg); pg.connect(this.musicBus); pad.start();
    this.pad = pad;
    let i = 0;
    const step = () => {
      if (!this.musicOn) return;
      const t = this.ctx.currentTime;
      const f = notes[(i * 3 + (i % 5)) % notes.length];
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 1.3);
      if (i % 8 === 0) pad.frequency.setTargetAtTime([130.8, 110, 146.8, 98][(i / 8) % 4], t, 0.8);
      i++;
    };
    this.loop = setInterval(step, 520);
  },
  musicStop() {
    this.musicOn = false;
    clearInterval(this.loop);
    if (this.pad) { try { this.pad.stop(); } catch (e) {} this.pad = null; }
  },
};

export function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
