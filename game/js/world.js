// The 3D cleanroom: machines, wafer, Hacimi, particles, camera.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const WAFER_R = 0.46;

// ---------- materials ----------
const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xe2ded3, roughness: 0.45, metalness: 0.05 }),
  shell: new THREE.MeshStandardMaterial({ color: 0xcfcabd, roughness: 0.38, metalness: 0.1 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x23252c, roughness: 0.5, metalness: 0.3 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb8bcc6, roughness: 0.25, metalness: 0.85 }),
  indigo: new THREE.MeshStandardMaterial({ color: 0x23395b, roughness: 0.4, metalness: 0.2 }),
  red: new THREE.MeshStandardMaterial({ color: 0xd9391f, roughness: 0.4, metalness: 0.1 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xe0a040, roughness: 0.4 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xdfe9ff, roughness: 0.05, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.22, depthWrite: false }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0xe8f0ff, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.75 }),
};
const glow = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });

function rbox(w, h, d, mat, r = 0.06) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, seg = 40, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function sprite() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,0.6)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- particles ----------
class Particles {
  constructor(scene, cap = 900) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.base = new Float32Array(cap * 3); this.grav = new Float32Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.geo = g;
    this.mat = new THREE.PointsMaterial({ size: 0.07, map: sprite(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < cap; i++) this.pos[i * 3 + 1] = -99;
  }
  burst(p, { count = 20, color = 0xffffff, speed = 1, up = 0.6, life = 0.8, spread = 1, gravity = -1.5, jitter = 0.02 } = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.n; this.n = (this.n + 1) % this.cap;
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * jitter; this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * jitter; this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * jitter;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.cos(a) * s * spread; this.vel[i * 3 + 1] = up * (0.5 + Math.random()); this.vel[i * 3 + 2] = Math.sin(a) * s * spread;
      this.life[i] = this.max[i] = life * (0.6 + Math.random() * 0.6);
      this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
      this.grav[i] = gravity;
    }
  }
  update(dt) {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.max[i]);
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.col[i * 3] = this.base[i * 3] * f; this.col[i * 3 + 1] = this.base[i * 3 + 1] * f; this.col[i * 3 + 2] = this.base[i * 3 + 2] * f;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -99;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- wafer ----------
export class Wafer {
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    const base = cyl(WAFER_R, WAFER_R, 0.025, new THREE.MeshPhysicalMaterial({
      color: 0xbfc5d2, metalness: 0.9, roughness: 0.32, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 620, clearcoat: 0.6,
    }), 80);
    base.castShadow = true;
    this.group.add(base);
    // notch
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.027, 0.02), M.dark); notch.position.set(0, 0, WAFER_R - 0.01); this.group.add(notch);

    const SZ = (this.SZ = 512); // 512² is plenty on a phone and uploads ~2.3× faster than 768²
    this.cv = document.createElement("canvas"); this.cv.width = this.cv.height = SZ;
    this.ctx = this.cv.getContext("2d");
    this.rc = document.createElement("canvas"); this.rc.width = this.rc.height = SZ; // resist layer
    this.mask = document.createElement("canvas"); this.mask.width = this.mask.height = SZ; // strip mask
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.dirty = false; this.lastDraw = 0;
    this.topMat = new THREE.MeshPhysicalMaterial({ map: this.tex, transparent: true, roughness: 0.5, metalness: 0.0, clearcoat: 0.15, clearcoatRoughness: 0.4 });
    this.top = new THREE.Mesh(new THREE.CircleGeometry(WAFER_R * 0.995, 96), this.topMat);
    this.top.rotation.x = -Math.PI / 2; this.top.position.y = 0.0135;
    this.group.add(this.top);

    this.spin = 0; this.angle = 0;
    this.dust = [];
    this.dies = [];
    const n = 11, size = 2 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = -1 + size * (i + 0.5), cy = -1 + size * (j + 0.5);
      if (Math.hypot(Math.abs(cx) + size / 2, Math.abs(cy) + size / 2) < 0.95) this.dies.push({ cx, cy, s: size * 0.86, exposed: 0, blur: 0, open: 0, etched: 0 });
    }
    this.reset();
    world.scene.add(this.group);
  }
  reset() {
    this.s = { oxide: true, resist: 0, thick: 1, wet: 0, latent: 0, dev: 0, etch: 0, primed: 0, hardened: 0, stripped: false, dose: 1, cd: null, depth: 0, resLeft: 1, strip: 0, mask: 0, light: 0 };
    this.dies.forEach((d) => { d.exposed = 0; d.blur = 0; d.open = 0; d.etched = 0; });
    const m = this.mask.getContext("2d"); m.clearRect(0, 0, this.SZ, this.SZ);
    this.clearDust();
    this.redraw();
  }
  resistColor(t, a) {
    // thin-film interference look: hue shifts with thickness
    const h = 305 + (t - 1) * 110, l = 56 - Math.abs(t - 1) * 10;
    return `hsla(${h},72%,${l}%,${a})`;
  }
  redraw() {
    this.dirty = false; this.lastDraw = performance.now();
    const g = this.ctx, S = this.SZ, C = S / 2, R = S / 2 - 2, s = this.s;
    g.clearRect(0, 0, S, S);
    const toPx = (v) => C + v * R;
    g.save(); g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.clip();
    if (s.oxide) { g.fillStyle = "rgba(50,105,230,0.55)"; g.fillRect(0, 0, S, S); }
    if (s.primed) { g.fillStyle = `rgba(80,200,120,${0.18 * s.primed})`; g.fillRect(0, 0, S, S); }
    // etched windows (silicon shows through)
    this.dies.forEach((d) => {
      if (d.etched <= 0) return;
      const w = d.s * R, x = toPx(d.cx) - w / 2, y = toPx(d.cy) - w / 2;
      for (let k = 0; k < 3; k++) {
        const ww = w * 0.13 * (0.6 + d.open * 0.7);
        g.fillStyle = `rgba(242,244,250,${0.97 * d.etched})`;
        g.fillRect(x + w * (0.22 + k * 0.28) - ww / 2, y + w * 0.14, ww, w * 0.72);
      }
    });
    // resist layer
    if (s.resist > 0) {
      const r = this.rc.getContext("2d");
      r.clearRect(0, 0, S, S);
      r.globalCompositeOperation = "source-over";
      r.fillStyle = this.resistColor(s.thick, (0.8 + 0.15 * s.hardened) * (0.35 + 0.65 * s.resLeft));
      r.beginPath(); r.arc(C, C, R * Math.min(1, s.resist), 0, Math.PI * 2); r.fill();
      if (s.resist >= 1) { r.strokeStyle = this.resistColor(s.thick * 1.25, 0.6); r.lineWidth = 10; r.beginPath(); r.arc(C, C, R - 6, 0, Math.PI * 2); r.stroke(); }
      if (s.wet > 0) { const gr = r.createRadialGradient(C * 0.8, C * 0.7, 10, C, C, R); gr.addColorStop(0, `rgba(255,255,255,${0.35 * s.wet})`); gr.addColorStop(1, "rgba(255,255,255,0)"); r.fillStyle = gr; r.fillRect(0, 0, S, S); }
      // latent image (after expose) — brightened by PEB
      this.dies.forEach((d) => {
        if (d.exposed <= 0) return;
        const w = d.s * R, x = toPx(d.cx) - w / 2, y = toPx(d.cy) - w / 2;
        const vis = Math.min(1, 0.5 + s.latent * 0.5) * d.exposed;
        // (no ctx.filter blur: it is very slow on phones — a soft halo rect gives the same "out of focus" read)
        const halo = d.blur > 0.05 ? d.blur * w * 0.06 : 0;
        for (let k = 0; k < 3; k++) {
          const ww = w * 0.13 * (0.7 + (s.dose - 1) * 0.8);
          if (d.open > 0) {
            r.globalCompositeOperation = "destination-out";
            r.fillStyle = `rgba(0,0,0,${Math.min(1, d.open * 1.4) * (1 - d.blur * 0.7)})`;
            const wo = w * 0.13 * (0.6 + d.open * 0.7);
            r.fillRect(x + w * (0.22 + k * 0.28) - wo / 2, y + w * 0.14, wo, w * 0.72);
            r.globalCompositeOperation = "source-over";
          } else {
            const lx = x + w * (0.22 + k * 0.28) - ww / 2;
            if (halo) { r.fillStyle = `rgba(255,210,90,${0.3 * vis})`; r.fillRect(lx - halo, y + w * 0.14 - halo, ww + halo * 2, w * 0.72 + halo * 2); }
            r.fillStyle = `rgba(255,214,90,${(halo ? 0.45 : 0.9) * vis})`;
            r.fillRect(lx, y + w * 0.14, ww, w * 0.72);
          }
        }
      });
      // strip mask
      r.globalCompositeOperation = "destination-out"; r.drawImage(this.mask, 0, 0); r.globalCompositeOperation = "source-over";
      g.drawImage(this.rc, 0, 0);
    }
    g.restore();
    this.tex.needsUpdate = true;
    this.topMat.roughness = 0.22 + (1 - s.wet) * 0.3;
  }
  // dust
  addDust(n) {
    this.clearDust();
    const mat = this._dustMat || (this._dustMat = new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 1 }));
    const geo = this._dustGeo || (this._dustGeo = new THREE.IcosahedronGeometry(1, 0));
    // bright pulsing ring under every particle so you can see what to hit
    this.ringMat = this.ringMat || new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9, depthWrite: false });
    const ringGeo = this._ringGeo || (this._ringGeo = new THREE.RingGeometry(0.03, 0.042, 20));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * WAFER_R * 0.85;
      const h = new THREE.Group();
      h.position.set(Math.cos(a) * rr, 0.03, Math.sin(a) * rr);
      const m = new THREE.Mesh(geo, mat); m.scale.setScalar(0.02 + Math.random() * 0.014);
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      const ring = new THREE.Mesh(ringGeo, this.ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.012;
      h.add(m, ring);
      this.group.add(h); this.dust.push(h);
    }
  }
  clearDust() { this.dust.forEach((d) => this.group.remove(d)); this.dust = []; }
  // flat top-view picture of the wafer (for the before/after album). dust = number of fake particles to draw.
  snapshot(size = 512, { dust = 0 } = {}) {
    this.redraw();
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"), C = size / 2, R = C - 8;
    g.fillStyle = "#1e2027"; g.fillRect(0, 0, size, size);
    const gr = g.createLinearGradient(0, 0, size, size);
    gr.addColorStop(0, "#e3e6ee"); gr.addColorStop(0.45, "#a3abbc"); gr.addColorStop(0.7, "#c8cedb"); gr.addColorStop(1, "#8f97a8");
    g.save(); g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.clip();
    g.drawImage(this.cv, C - R, C - R, R * 2, R * 2);
    if (dust) {
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < dust; k++) {
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R * 0.85, x = C + Math.cos(a) * rr, y = C + Math.sin(a) * rr, s = size * (0.012 + rnd() * 0.01);
        g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(x + s * 0.4, y + s * 0.5, s * 1.1, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2a2520"; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y - s * 0.2); g.lineTo(x + s * 0.5, y + s); g.lineTo(x - s * 0.7, y + s * 0.7); g.lineTo(x - s, y - s * 0.3); g.closePath(); g.fill();
      }
    }
    g.restore();
    g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 2; g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#1e2027"; g.beginPath(); g.arc(C, C + R, size * 0.014, 0, Math.PI * 2); g.fill(); // notch
    return c.toDataURL("image/jpeg", 0.86);
  }
  // ask for a redraw; the actual canvas paint + texture upload happens at most ~14×/s
  markDirty() { this.dirty = true; }
  update(dt) {
    this.angle += this.spin * dt;
    this.group.rotation.y = this.angle;
    if (this.dirty && performance.now() - this.lastDraw > 70) this.redraw();
    if (this.dust.length && this.ringMat) {
      const k = (performance.now() % 900) / 900;
      this.ringMat.opacity = 0.95 - k * 0.6;
      this.dust.forEach((d) => d.children[1] && d.children[1].scale.setScalar(1 + k * 0.6));
    }
  }
}

// ---------- Hacimi (3D mascot) ----------
class Hacimi {
  constructor(scene) {
    const g = new THREE.Group();
    const pink = new THREE.MeshStandardMaterial({ color: 0xf6a5c0, roughness: 0.6 });
    const suit = new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.7 });
    const lav = new THREE.MeshStandardMaterial({ color: 0x8a80c8, roughness: 0.5 });
    const ink = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.3 });
    const blushM = new THREE.MeshStandardMaterial({ color: 0xff7aa0, roughness: 0.8, transparent: true, opacity: 0.85 });
    // body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.28, 8, 16), suit); body.position.y = 0.42; body.castShadow = true; g.add(body);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.025, 8, 32), lav); belt.rotation.x = Math.PI / 2; belt.position.y = 0.36; g.add(belt);
    // head (hood + face)
    const head = new THREE.Group(); head.position.y = 0.98; g.add(head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 24), suit); hood.castShadow = true; head.add(hood);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), pink); face.scale.set(1, 0.86, 0.7); face.position.set(0, -0.03, 0.17); head.add(face);
    const earGeo = new THREE.ConeGeometry(0.12, 0.22, 16);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(earGeo, suit); ear.position.set(0.21 * s, 0.3, 0); ear.rotation.z = -0.35 * s; head.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 12), pink); inner.position.set(0.205 * s, 0.29, 0.06); inner.rotation.z = -0.35 * s; head.add(inner);
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 10, 40, Math.PI), lav); band.position.set(0, 0.12, 0.03); band.rotation.x = -0.35; head.add(band);
    [-0.16, 0, 0.16].forEach((x) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })); d.position.set(x, 0.26 - Math.abs(x) * 0.3, 0.25); head.add(d); });
    this.eyes = [];
    [-1, 1].forEach((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), ink); e.position.set(0.1 * s, 0.0, 0.355); e.scale.set(1, 1.2, 0.6); head.add(e); this.eyes.push(e);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), suit); hl.position.set(0.1 * s + 0.015, 0.03, 0.385); head.add(hl);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), blushM); bl.scale.set(1.2, 0.6, 0.3); bl.position.set(0.17 * s, -0.08, 0.33); head.add(bl);
      for (let w = 0; w < 2; w++) { const wh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 0.006), ink); wh.position.set(0.25 * s, -0.04 - w * 0.03, 0.31); wh.rotation.z = (w ? -0.15 : 0.1) * s; head.add(wh); }
    });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 16, Math.PI), ink); mouth.position.set(0, -0.09, 0.372); mouth.rotation.z = Math.PI; head.add(mouth);
    this.mouth = mouth;
    // arms + feet
    this.arms = [];
    [-1, 1].forEach((s) => {
      const pivot = new THREE.Group(); pivot.position.set(0.27 * s, 0.6, 0); g.add(pivot);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 6, 10), suit); arm.position.y = -0.12; pivot.add(arm);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), lav); glove.position.y = -0.24; pivot.add(glove);
      pivot.rotation.z = 0.35 * s; this.arms.push(pivot);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), suit); foot.scale.set(1, 0.6, 1.3); foot.position.set(0.12 * s, 0.05, 0.04); g.add(foot);
    });
    g.scale.setScalar(1.15);
    this.head = head; this.group = g;
    g.rotation.order = "YXZ"; // so leaning tilts relative to where he faces
    this.buildProps(ink);
    this.baseY = 0; this.stance = "idle"; this._hx = 0; this._gx = 0;
    this.pos = new THREE.Vector3(0, 0, 3.2); this.from = this.pos.clone(); this.to = this.pos.clone(); this.moveT = 1;
    this.mood = "idle"; this.moodT = 0; this.blinkT = 2; this.face = new THREE.Vector3(0, 1, 6);
    g.position.copy(this.pos);
    scene.add(g);
  }
  // little hand-held props for each station (held in the screen-left hand, the one nearest the wafer)
  buildProps(ink) {
    const hand = new THREE.Group(); hand.position.y = -0.27; hand.scale.setScalar(1.7); this.arms[0].add(hand); // props read at his small close-up size
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, ...o });
    const add = (parent, geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); parent.add(m); return m; };
    const P = (this.props = {});
    // spray gun (clean)
    P.spray = new THREE.Group(); add(P.spray, new THREE.BoxGeometry(0.1, 0.13, 0.08), M(0x4fa8e8), 0, -0.06, 0); add(P.spray, new THREE.CylinderGeometry(0.016, 0.016, 0.08, 10), M(0xd8dce4, { metalness: 0.6 }), 0, -0.16, 0); add(P.spray, new THREE.BoxGeometry(0.03, 0.06, 0.03), M(0x1b1b1f), 0.05, -0.02, 0);
    // beaker (develop)
    P.beaker = new THREE.Group(); add(P.beaker, new THREE.CylinderGeometry(0.065, 0.06, 0.15, 18, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.55, roughness: 0.05, side: THREE.DoubleSide }), 0, -0.07, 0);
    add(P.beaker, new THREE.CylinderGeometry(0.058, 0.055, 0.1, 18), M(0x2f9ee0, { emissive: 0x0f5a8a, emissiveIntensity: 0.5 }), 0, -0.04, 0);
    add(P.beaker, new THREE.TorusGeometry(0.065, 0.008, 6, 24), M(0x23395b), 0, -0.145, 0, Math.PI / 2);
    // magnifier (align)
    P.mag = new THREE.Group(); add(P.mag, new THREE.CylinderGeometry(0.014, 0.014, 0.09, 8), M(0x6b4a2a), 0, -0.03, 0); add(P.mag, new THREE.TorusGeometry(0.075, 0.014, 8, 24), M(0x1b1b1f, { metalness: 0.5 }), 0, -0.15, 0);
    add(P.mag, new THREE.CircleGeometry(0.07, 24), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.45, roughness: 0, side: THREE.DoubleSide }), 0, -0.15, 0);
    // thermometer (bakes)
    P.thermo = new THREE.Group(); add(P.thermo, new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10), M(0xffffff), 0, -0.1, 0); add(P.thermo, new THREE.SphereGeometry(0.03, 12, 10), M(0xe5331a, { emissive: 0x801000, emissiveIntensity: 0.5 }), 0, -0.22, 0);
    add(P.thermo, new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), M(0xe5331a), 0, -0.14, 0.012);
    // hand fan (strip)
    P.fan = new THREE.Group(); add(P.fan, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), M(0x6b4a2a), 0, -0.04, 0); add(P.fan, new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24), M(0xf6a5c0), 0, -0.17, 0, Math.PI / 2);
    Object.values(P).forEach((g) => { g.visible = false; hand.add(g); });
    this.hand = hand;
    // goggles (expose) and a sweat drop (bakes) live on the head
    const gog = new THREE.Group(), lens = new THREE.MeshPhysicalMaterial({ color: 0x3a2a6a, roughness: 0.1, clearcoat: 1, emissive: 0x6a3cd0, emissiveIntensity: 0.25 });
    [-1, 1].forEach((sd) => add(gog, new THREE.CylinderGeometry(0.075, 0.075, 0.04, 20), lens, 0.1 * sd, 0.0, 0.37, Math.PI / 2));
    add(gog, new THREE.BoxGeometry(0.08, 0.025, 0.02), ink, 0, 0.0, 0.39); add(gog, new THREE.TorusGeometry(0.33, 0.018, 6, 30, Math.PI), ink, 0, 0.0, 0.0, Math.PI / 2);
    gog.visible = false; this.head.add(gog); P.goggles = gog;
    const sweat = add(this.head, new THREE.SphereGeometry(0.035, 12, 10), M(0x8fd6ff, { transparent: true, opacity: 0.9, emissive: 0x2a6a90, emissiveIntensity: 0.3 }), 0.26, 0.12, 0.24); sweat.scale.set(1, 1.5, 1); sweat.visible = false; P.sweat = sweat;
    this.act = null; this._fxT = 0;
  }
  actPose(t, dt, L, R) {
    const g = this.group, a = this.act, P = this.props;
    const glance = Math.sin(t * 0.8 + 1.3) > 0.78; // every few seconds he looks up at the player
    let hx = glance ? -0.05 : 0.28, gx = 0.08, hy = glance ? 0 : -0.38;
    this.mouth.rotation.z = Math.PI;
    if (a === "spray") {
      const sq = (t * 1.6) % 1 < 0.35; // squeeze the trigger in bursts
      L.rotation.z = -1.15 + (sq ? Math.sin(t * 40) * 0.05 : 0); L.rotation.x = -0.55; R.rotation.z = 0.7; R.rotation.x = 0.2;
      if (sq) this.fx("spray", P.spray, 0.06);
    } else if (a === "twirl") {
      // finger twirl like the spin coater, body sways with it
      R.rotation.z = 2.0 + Math.cos(t * 12) * 0.35; R.rotation.x = Math.sin(t * 12) * 0.35; L.rotation.z = 0.65; L.rotation.x = 0.15;
      g.rotation.z = Math.sin(t * 6) * 0.06; hy = Math.sin(t * 6) * 0.25; hx = 0.12;
    } else if (a === "heat") {
      // thermometer up, fanning his face, sweat drop sliding down
      L.rotation.z = -2.25; L.rotation.x = -0.2; R.rotation.z = 2.25 + Math.sin(t * 18) * 0.32; R.rotation.x = -0.55;
      const k = (t * 0.9) % 1; P.sweat.position.y = 0.14 - k * 0.12; P.sweat.material.opacity = 0.95 * (1 - k * 0.7);
      hx = 0.05; hy = -0.15;
    } else if (a === "inspect") {
      // magnifier to the wafer, leaning in, scanning left-right
      L.rotation.z = -0.95 + Math.sin(t * 1.6) * 0.12; L.rotation.x = -0.95; R.rotation.z = 0.6; R.rotation.x = 0.25;
      gx = glance ? 0.12 : 0.26; hx = glance ? 0 : 0.36; hy = glance ? 0 : -0.42 + Math.sin(t * 1.6) * 0.12;
    } else if (a === "shades") {
      // UV goggles on, hand shading his eyes, bracing for the flash
      L.rotation.z = -2.45; L.rotation.x = -0.65; R.rotation.z = 0.55 + Math.sin(t * 3) * 0.05; R.rotation.x = 0.2;
      hx = 0.18; hy = -0.3; g.position.y += Math.abs(Math.sin(t * 2.5)) * 0.015;
    } else if (a === "pour") {
      // pouring developer from a beaker
      L.rotation.z = -1.25; L.rotation.x = -0.5; P.beaker.rotation.z = 0.5 + Math.sin(t * 1.4) * 0.35; R.rotation.z = 0.7;
      if (P.beaker.rotation.z > 0.7) this.fx("pour", P.beaker, 0.12);
    } else if (a === "shield") {
      // covering his ears from the plasma hum, peeking at the wafer
      L.rotation.z = -2.7; R.rotation.z = 2.7; L.rotation.x = R.rotation.x = -0.15;
      this.head.rotation.z = Math.sin(t * 22) * 0.04; hy = -0.3 + Math.sin(t * 0.9) * 0.25; hx = 0.18;
      this.eyes.forEach((e) => (e.scale.y = Math.sin(t * 0.9) > 0.3 ? 0.35 : e.scale.y));
    } else if (a === "fan") {
      // fanning the smoke away while the resist burns
      L.rotation.z = -1.3 + Math.sin(t * 13) * 0.45; L.rotation.x = -0.35; R.rotation.z = 0.7; R.rotation.x = 0.2;
      if (Math.sin(t * 13) > 0.8) this.fx("smoke", P.fan, 0.15);
    }
    this._look = { hx, gx, hy };
  }
  fx(kind, obj, every) {
    const now = performance.now() / 1000;
    if (!this.onFx || now - this._fxT < every) return;
    this._fxT = now; obj.updateWorldMatrix(true, false);
    this.onFx(kind, obj.localToWorld(new THREE.Vector3(0, -0.18, 0)));
  }
  // what he does at a station: spray | twirl | heat | inspect | shades | pour | shield | fan | null
  setAct(a) {
    this.act = a || null;
    const P = this.props, show = { spray: ["spray"], heat: ["thermo", "sweat"], inspect: ["mag"], shades: ["goggles"], pour: ["beaker"], fan: ["fan"] }[a] || [];
    Object.entries(P).forEach(([k, g]) => (g.visible = show.includes(k)));
  }
  // react to the game: "go" = right moment (point at the button), "warn" = too late (panic)
  react(cls) { if (cls === "go") this.emote("hurry", 0.35); else if (cls === "warn") this.emote("panic", 0.35); }
  goTo(v, baseY = 0) { this.from.copy(this.group.position); this._fromY = this.group.position.y; this.to.copy(v); this.moveT = 0; this.baseY = baseY; }
  emote(m, dur = 1.4) { this.mood = m; this.moodT = dur; }
  lookAt(v) { this.face.copy(v); }
  update(dt, t) {
    const g = this.group;
    if (this.moveT < 1) {
      this.moveT = Math.min(1, this.moveT + dt / 0.9);
      const k = ease(this.moveT);
      g.position.lerpVectors(this.from, this.to, k);
      g.position.y = this.baseY * k + this._fromY * (1 - k) + Math.abs(Math.sin(this.moveT * Math.PI * 3)) * 0.25 * (1 - this.moveT * 0.3);
    } else g.position.y = this.baseY;
    const ang = Math.atan2(this.face.x - g.position.x, this.face.z - g.position.z);
    g.rotation.y += (ang - g.rotation.y) * Math.min(1, dt * 6);
    // idle bob
    this.head.position.y = 0.98 + Math.sin(t * 2.4) * 0.02;
    this.head.rotation.z = Math.sin(t * 1.3) * 0.06;
    // blink
    this.blinkT -= dt;
    const bl = this.blinkT < 0.12 ? 0.15 : 1;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 2.5;
    this.eyes.forEach((e) => (e.scale.y = 1.2 * bl));
    // moods
    if (this.moodT > 0) this.moodT -= dt; else this.mood = "idle";
    const [L, R] = this.arms;
    L.rotation.x = R.rotation.x = 0;
    let hx = 0, gx = 0, hy = 0;
    if (this.mood === "point") {
      // points at the wafer in front of him, bouncing a little
      L.rotation.z = 0.3; R.rotation.z = -0.35; R.rotation.x = -1.45 + Math.sin(t * 9) * 0.1;
      hx = 0.28; gx = 0.06; hy = Math.sin(t * 3) * 0.12;
      this.mouth.rotation.z = Math.PI;
      g.position.y += Math.abs(Math.sin(t * 6)) * 0.03;
    } else if (this.mood === "hurry") {
      // bouncing and pointing at the control panel (screen right): "now, now!"
      R.rotation.z = 1.45 + Math.sin(t * 16) * 0.22; R.rotation.x = -0.35; L.rotation.z = -0.5 - Math.abs(Math.sin(t * 8)) * 0.4;
      g.position.y += Math.abs(Math.sin(t * 12)) * 0.07; hy = 0.45; hx = -0.05;
      this.mouth.rotation.z = Math.PI;
    } else if (this.mood === "panic") {
      // hands on his head, shaking
      L.rotation.z = -2.75; R.rotation.z = 2.75; L.rotation.x = R.rotation.x = -0.25;
      this.head.rotation.z = Math.sin(t * 34) * 0.14; hy = Math.sin(t * 9) * 0.3;
      this.mouth.rotation.z = 0;
    } else if (this.mood === "cheer") {
      g.position.y += Math.abs(Math.sin(t * 10)) * 0.18;
      L.rotation.z = -2.4 + Math.sin(t * 14) * 0.3; R.rotation.z = 2.4 - Math.sin(t * 14) * 0.3;
      this.mouth.rotation.z = Math.PI;
    } else if (this.mood === "wave") {
      L.rotation.z = 0.35; R.rotation.z = 2.5 + Math.sin(t * 12) * 0.4;
    } else if (this.mood === "sad") {
      L.rotation.z = 0.15; R.rotation.z = -0.15; this.head.rotation.z = 0.25; this.head.position.y -= 0.05;
      this.mouth.rotation.z = 0;
    } else if (this.mood === "think") {
      L.rotation.z = 0.35; R.rotation.z = 1.9; this.head.rotation.z = -0.2;
    } else if (this.act) {
      this.actPose(t, dt, L, R);
      ({ hx, gx, hy } = this._look);
    } else if (this.stance === "lean") {
      // elbows on the machine, watching the wafer; every few seconds he glances up at the player
      const glance = Math.sin(t * 0.8 + 1.3) > 0.72;
      L.rotation.x = -1.3 + Math.sin(t * 1.7) * 0.04; R.rotation.x = -1.3 + Math.sin(t * 1.7 + 1) * 0.04;
      L.rotation.z = 0.12; R.rotation.z = -0.12;
      R.rotation.x += Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.5) > 0.6 ? 0.12 : 0); // little finger tap
      hx = glance ? -0.06 : 0.34; gx = 0.14; hy = glance ? 0 : Math.sin(t * 0.7) * 0.18;
      this.mouth.rotation.z = Math.PI;
    } else {
      L.rotation.z = 0.35 + Math.sin(t * 2) * 0.05; R.rotation.z = -0.35 - Math.sin(t * 2) * 0.05;
      this.mouth.rotation.z = Math.PI;
    }
    const k = Math.min(1, dt * 6);
    this._hx += (hx - this._hx) * k; this._gx += (gx - this._gx) * k;
    this.head.rotation.x = this._hx; this.head.rotation.y += (hy - this.head.rotation.y) * k; g.rotation.x = this._gx;
  }
}

// ---------- machines ----------
function statusLight(group, x, y, z, color = 0x3cff9a) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), glow(color, 3));
  m.position.set(x, y, z); group.add(m); return m;
}
function screen(group, w, h, x, y, z, color = 0x4fb3ff, text = "") {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#0b1a2a"; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#4fb3ff"; g.globalAlpha = 0.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10, 30 + i * 15); g.lineTo(60 + Math.random() * 180, 30 + i * 15); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = "#bfe6ff"; g.font = "bold 22px sans-serif"; g.fillText(text, 10, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.3 }));
  m.position.set(x, y, z); group.add(m); return m;
}

function buildMachine(kind) {
  const g = new THREE.Group();
  const fx = {};
  let slot = new THREE.Vector3(0, 1.02, 0.42);
  if (kind === "wet") {
    const cab = rbox(1.7, 0.95, 1.1, M.white); cab.position.y = 0.475; g.add(cab);
    const sink = rbox(1.2, 0.08, 0.75, M.steel, 0.03); sink.position.set(0, 0.96, 0.1); g.add(sink);
    const chuck = cyl(0.18, 0.18, 0.06, M.dark); chuck.position.set(0, 1.0, 0.42); g.add(chuck);
    const back = rbox(1.7, 0.9, 0.12, M.shell); back.position.set(0, 1.4, -0.5); g.add(back);
    screen(g, 0.6, 0.3, -0.45, 1.5, -0.43, 0x4fb3ff, "DI H2O");
    const arm = new THREE.Group(); arm.position.set(0.5, 1.5, 0.42); g.add(arm);
    const a1 = cyl(0.025, 0.025, 0.8, M.steel); a1.rotation.z = Math.PI / 2; a1.position.x = -0.4; arm.add(a1);
    const noz = cyl(0.04, 0.015, 0.12, M.steel); noz.position.set(-0.5, -0.06, 0); arm.add(noz);
    fx.nozzle = new THREE.Vector3(0, 1.42, 0.42);
    fx.status = statusLight(g, 0.7, 1.75, -0.43);
  } else if (kind === "coat" || kind === "dev") {
    const accent = kind === "coat" ? M.amber : M.indigo;
    const cab = rbox(1.6, 0.95, 1.1, M.white); cab.position.y = 0.475; g.add(cab);
    const stripe = rbox(1.62, 0.08, 1.12, accent, 0.02); stripe.position.y = 0.85; g.add(stripe);
    const bowl = cyl(0.62, 0.55, 0.22, M.dark, 48, true); bowl.material = bowl.material.clone(); bowl.material.side = THREE.DoubleSide; bowl.position.set(0, 1.0, 0.42); g.add(bowl);
    const chuck = cyl(0.14, 0.14, 0.08, M.steel); chuck.position.set(0, 0.98, 0.42); g.add(chuck);
    const post = cyl(0.03, 0.03, 0.7, M.steel); post.position.set(0.68, 1.3, 0.1); g.add(post);
    const armG = new THREE.Group(); armG.position.set(0.68, 1.62, 0.1); g.add(armG);
    const arm = cyl(0.022, 0.022, 0.7, M.steel); arm.rotation.z = Math.PI / 2; arm.position.x = -0.35; armG.add(arm);
    const noz = cyl(0.035, 0.012, 0.12, accent); noz.position.set(-0.68, -0.07, 0); armG.add(noz);
    armG.rotation.y = -0.55; fx.arm = armG;
    if (kind === "coat") {
      const bottle = cyl(0.11, 0.11, 0.34, new THREE.MeshPhysicalMaterial({ color: 0xb064d8, roughness: 0.1, transparent: true, opacity: 0.7 })); bottle.position.set(-0.6, 1.12, -0.2); g.add(bottle);
      const cap = cyl(0.06, 0.06, 0.06, M.dark); cap.position.set(-0.6, 1.32, -0.2); g.add(cap);
    } else {
      const bottle = cyl(0.11, 0.11, 0.34, new THREE.MeshPhysicalMaterial({ color: 0x5ab8ff, roughness: 0.1, transparent: true, opacity: 0.7 })); bottle.position.set(-0.6, 1.12, -0.2); g.add(bottle);
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(WAFER_R * 0.98, WAFER_R * 0.98, 0.02, 64), new THREE.MeshPhysicalMaterial({ color: 0x6fc8ff, roughness: 0.02, transparent: true, opacity: 0.0, clearcoat: 1 }));
      puddle.position.set(0, 1.065, 0.42); g.add(puddle); fx.puddle = puddle;
    }
    fx.status = statusLight(g, 0.7, 0.85, 0.57);
    fx.nozzle = new THREE.Vector3(0, 1.48, 0.42);
    slot = new THREE.Vector3(0, 1.035, 0.42);
  } else if (kind === "bake") {
    const cab = rbox(1.5, 0.92, 1.05, M.white); cab.position.y = 0.46; g.add(cab);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x4b4d55, emissive: 0xff5a1a, emissiveIntensity: 0.0, roughness: 0.4, metalness: 0.6 });
    const plate = cyl(0.56, 0.56, 0.06, plateMat, 56); plate.position.set(0, 0.95, 0.38); g.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.025, 8, 56), M.steel); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.98, 0.38); g.add(ring);
    const lid = rbox(1.2, 0.1, 0.9, M.shell); lid.position.set(0, 1.62, 0.2); g.add(lid);
    const p1 = cyl(0.03, 0.03, 0.62, M.steel); p1.position.set(-0.55, 1.3, -0.15); g.add(p1);
    const p2 = p1.clone(); p2.position.x = 0.55; g.add(p2);
    fx.plate = plateMat; fx.leds = [statusLight(g, -0.25, 0.75, 0.53, 0x7fb2ff), statusLight(g, 0, 0.75, 0.53, 0xffb02e), statusLight(g, 0.25, 0.75, 0.53, 0xff5a3c)];
    slot = new THREE.Vector3(0, 1.0, 0.38);
  } else if (kind === "scan") {
    const base = rbox(2.4, 0.9, 1.6, M.white); base.position.set(0, 0.45, -0.1); g.add(base);
    const stage = rbox(1.3, 0.1, 1.0, M.dark, 0.03); stage.position.set(0, 0.95, 0.35); g.add(stage); fx.stage = stage;
    const pillarL = rbox(0.3, 2.3, 0.6, M.shell); pillarL.position.set(-1.0, 2.0, -0.55); g.add(pillarL);
    const pillarR = pillarL.clone(); pillarR.position.x = 1.0; g.add(pillarR);
    const top = rbox(2.4, 0.7, 1.5, M.white); top.position.set(0, 3.25, -0.1); g.add(top);
    const stripe = rbox(2.42, 0.1, 1.52, M.red, 0.02); stripe.position.set(0, 3.0, -0.1); g.add(stripe);
    // light source box
    const src = rbox(0.8, 0.5, 0.6, M.dark); src.position.set(0.6, 3.85, -0.3); g.add(src);
    fx.srcGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), glow(0x8c6bff, 4)); fx.srcGlow.position.set(0.6, 3.85, 0.02); g.add(fx.srcGlow);
    // reticle stage + mask
    const ret = rbox(1.2, 0.05, 0.5, M.steel, 0.02); ret.position.set(0, 2.82, 0.35); g.add(ret); fx.reticle = ret;
    const maskC = document.createElement("canvas"); maskC.width = 256; maskC.height = 96; const mg = maskC.getContext("2d");
    mg.fillStyle = "#151515"; mg.fillRect(0, 0, 256, 96); mg.fillStyle = "#fff3dc"; for (let i = 0; i < 9; i++) mg.fillRect(18 + i * 26, 14, 8 + (i % 3) * 3, 68);
    const mt = new THREE.CanvasTexture(maskC); mt.colorSpace = THREE.SRGBColorSpace;
    const mask = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.2, metalness: 0.4 })); mask.rotation.x = -Math.PI / 2; mask.position.set(0, 2.85, 0.35); g.add(mask); fx.mask = mask;
    // lens column (stacked lenses inside a glass sleeve)
    const col = new THREE.Group(); col.position.set(0, 1.85, 0.35); g.add(col);
    const sleeve = cyl(0.34, 0.26, 1.6, M.glass, 40, true); sleeve.castShadow = false; col.add(sleeve);
    const rim = cyl(0.36, 0.36, 0.08, M.dark); rim.position.y = 0.82; col.add(rim);
    const rim2 = cyl(0.28, 0.28, 0.08, M.dark); rim2.position.y = -0.82; col.add(rim2);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3 - i * 0.03, 32, 16), M.lens); l.scale.y = 0.18; l.position.y = 0.6 - i * 0.24; col.add(l); }
    fx.lensCol = col;
    // beam (cone) from lens to wafer
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x9d7bff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 40, 1, true), beamMat); beam.rotation.x = Math.PI; beam.position.set(0, 1.52, 0.35); g.add(beam);
    fx.beam = beam; fx.beamMat = beamMat;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 32, 1, true), beamMat.clone()); upper.position.set(0, 2.35, 0.35); g.add(upper); fx.beamUp = upper;
    // water droplet for immersion
    const water = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 16), new THREE.MeshPhysicalMaterial({ color: 0x8fd6ff, roughness: 0.02, transparent: true, opacity: 0.45, clearcoat: 1 }));
    water.scale.y = 0.18; water.position.set(0, 1.06, 0.35); water.visible = false; g.add(water); fx.water = water;
    screen(g, 0.9, 0.4, -0.55, 0.62, 0.71, 0x4fb3ff, "SCANNER");
    fx.status = statusLight(g, 0.95, 3.25, 0.66, 0x3cff9a);
    slot = new THREE.Vector3(0, 1.025, 0.35);
  } else if (kind === "etch" || kind === "ash") {
    const color = kind === "etch" ? 0xa45cff : 0xff7a4a;
    const cab = rbox(1.5, 0.92, 1.1, M.white); cab.position.y = 0.46; g.add(cab);
    const stripe = rbox(1.52, 0.08, 1.12, kind === "etch" ? M.indigo : M.red, 0.02); stripe.position.y = 0.84; g.add(stripe);
    const chamber = cyl(0.66, 0.66, 0.14, M.steel, 48); chamber.position.set(0, 0.99, 0.35); g.add(chamber);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.64, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); dome.position.set(0, 1.06, 0.35); g.add(dome);
    const plasmaMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const plasma = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), plasmaMat); plasma.position.set(0, 1.06, 0.35); plasma.scale.y = 0.6; g.add(plasma);
    const light = new THREE.PointLight(color, 0, 3); light.position.set(0, 1.3, 0.35); g.add(light);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 48), glow(color, 0.4)); coil.rotation.x = Math.PI / 2; coil.position.set(0, 1.45, 0.35); g.add(coil);
    fx.plasmaMat = plasmaMat; fx.plasma = plasma; fx.light = light; fx.coil = coil; fx.color = color; fx.dome = dome;
    fx.status = statusLight(g, 0.62, 0.84, 0.57);
    slot = new THREE.Vector3(0, 1.075, 0.35);
  }
  return { group: g, fx, slot };
}

// where Hacimi leans in close-ups (machine-local x, z offset from the wafer slot, standing height)
// [x, z offset from the slot, height offset from the slot] — he stands on the tool's deck, behind the wafer's rim
// 4th value = his size there (close-up cameras sit at different distances)
const HAC_SPOT = { def: [0.5, -0.36, -0.04, 0.38], wet: [0.52, -0.34, -0.04, 0.36], scan: [0.62, -0.42, -0.04, 0.5], coat: [0.5, -0.36, -0.04, 0.38], dev: [0.5, -0.36, -0.04, 0.38], bake: [0.5, -0.36, -0.04, 0.38], etch: [0.9, -0.12, -0.04, 0.36], ash: [0.9, -0.12, -0.04, 0.36] };
// ---------- the world ----------
const UP = new THREE.Vector3(0, 1, 0);
export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const mobile = matchMedia("(pointer:coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
    this.mobile = mobile;
    // adaptive quality: start a bit lower on phones, step down automatically if frames get slow
    this.prSteps = mobile ? [1.5, 1.25, 1.0] : [1.75, 1.35, 1.0];
    this.prSteps = this.prSteps.map((v) => Math.min(window.devicePixelRatio || 1, v)).filter((v, i, a) => a.indexOf(v) === i);
    this.q = { tier: 0, ema: 1 / 60, slow: 0, warm: 0, frame: 0 };
    this.renderer.setPixelRatio(this.prSteps[0]);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // refreshed every other frame in loop()
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdcc08a);
    this.scene.fog = new THREE.Fog(0xdcc08a, 20, 42);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);

    // lights: warm "yellow room"
    this.scene.add(new THREE.HemisphereLight(0xffeec4, 0x6e5a38, 0.55));
    const sun = new THREE.DirectionalLight(0xffe2a0, 1.45);
    sun.position.set(4, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
    sun.shadow.bias = -0.0005; sun.shadow.radius = 3;
    this.scene.add(sun);

    this.buildRoom();
    this.machines = [];
    const kinds = ["wet", "coat", "bake", "scan", "dev", "etch", "ash"];
    const angles = [-75, -50, -25, 0, 25, 50, 75];
    const R = 6.2;
    kinds.forEach((k, i) => {
      const m = buildMachine(k);
      const a = THREE.MathUtils.degToRad(angles[i]);
      m.group.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R + 1.5);
      m.group.rotation.y = -a;
      this.scene.add(m.group);
      m.group.updateMatrixWorld(true);
      m.slotW = m.group.localToWorld(m.slot.clone());
      m.kind = k; m.angle = a;
      this.machines.push(m);
    });

    this.particles = new Particles(this.scene);
    this.wafer = new Wafer(this);
    this.wafer.group.position.copy(this.machines[0].slotW);
    this.hacimi = new Hacimi(this.scene);
    this.hacimi.onFx = (k, p) => {
      if (k === "spray") this.particles.burst(p, { count: 3, color: 0x9fdcff, speed: 0.35, up: -0.2, life: 0.45, gravity: -3, spread: 0.6 });
      if (k === "pour") this.particles.burst(p, { count: 2, color: 0x5fd0ff, speed: 0.05, up: -0.4, life: 0.5, gravity: -4 });
      if (k === "smoke") this.particles.burst(p, { count: 2, color: 0xcfc6b8, speed: 0.25, up: 0.5, life: 0.9, gravity: 0.4 });
    };

    // post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 1.3);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // camera rig
    this.cam = { pos: new THREE.Vector3(0, 7.5, 10.5), look: new THREE.Vector3(0, 1, -2), from: null, to: null, t: 1, dur: 1 };
    this.orbit = { on: false, yaw: 0, pitch: 0, base: null };
    this.clock = new THREE.Timer(); this.clock.connect?.(document);
    this.time = 0;
    this.tickers = new Set();
    // screen area covered by side docks (px): the camera re-centres the action in the free space
    this.safe = { l: 0, r: 0, t: 0, b: 0 }; this._safe = { l: 0, r: 0, t: 0, b: 0 }; this._vo = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.resize();
    addEventListener("resize", () => this.resize());
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    this.setupOrbit();
  }

  buildRoom() {
    // floor: perforated raised tiles
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    g.fillStyle = "#d8d0bd"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#b8af99"; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.beginPath(); g.arc(8 + i * 16, 8 + j * 16, 3, 0, 7); g.fill(); }
    g.strokeStyle = "#b9b2a1"; g.lineWidth = 4; g.strokeRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.1 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    // back wall arc with yellow light panels
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.8, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 7, 64, 1, true, Math.PI * 0.55, Math.PI * 0.9), wallMat);
    wall.position.set(0, 3.5, 1.5); wall.rotation.y = Math.PI; this.scene.add(wall);
    const panelMat = glow(0xffd27a, 1.6);
    for (let i = 0; i < 9; i++) {
      const a = THREE.MathUtils.degToRad(-72 + i * 18);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.16), panelMat);
      p.position.set(Math.sin(a) * 10.9, 5.6, -Math.cos(a) * 10.9 + 1.5); p.lookAt(0, 5.6, 1.5); this.scene.add(p);
    }
    // ceiling rail (overhead transport) with moving pods
    const railCurve = new THREE.EllipseCurve(0, 1.5, 5.2, 5.2, Math.PI * 0.08, Math.PI * 0.92, false);
    const pts = railCurve.getPoints(60).map((p) => new THREE.Vector3(p.x, 4.6, -p.y + 3));
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.04, 6), M.steel); this.scene.add(rail);
    this.railCurve = new THREE.CatmullRomCurve3(pts);
    this.pods = [0, 0.33, 0.66].map((o) => {
      const pod = rbox(0.34, 0.3, 0.34, M.white, 0.05); const s = statusLight(pod, 0, -0.17, 0.12, 0xffb02e); s.scale.setScalar(0.6);
      this.scene.add(pod); return { pod, o };
    });
    // sign
    const sc = document.createElement("canvas"); sc.width = 1024; sc.height = 160; const sg = sc.getContext("2d");
    sg.fillStyle = "#1b1b1f"; sg.fillRect(0, 0, 1024, 160); sg.fillStyle = "#d9391f"; sg.fillRect(0, 0, 18, 160);
    sg.fillStyle = "#f4efe2"; sg.font = "bold 64px sans-serif"; sg.fillText("FAB 微影  ·  YELLOW ROOM", 56, 104);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.35 }));
    sign.position.set(0, 6.4, -9.35); this.scene.add(sign);
  }

  resize() {
    this._rect = null; setTimeout(() => (this._rect = this.canvas.getBoundingClientRect()), 0);
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer && this.composer.setSize(w, h);
    this.vw = w; this.vh = h;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 55 : 42;
    this._vo.x = this._vo.y = 1e9; // force re-apply of the view offset
    this.camera.updateProjectionMatrix();
  }

  // camera tween
  flyTo(pos, look, dur = 1.1) {
    this.cam.from = { pos: this.cam.pos.clone(), look: this.cam.look.clone() };
    this.cam.to = { pos: pos.clone(), look: look.clone() };
    this.cam.t = 0; this.cam.dur = dur;
    return new Promise((res) => setTimeout(res, dur * 1000));
  }
  overview(dur = 1.2) {
    this.orbit.on = true;
    this.hacimi.group.visible = true; this.hacimi.stance = "idle"; this.hacimi.setAct(null); this.hacimi.baseY = 0; this.hacimi.group.scale.setScalar(1.15);
    const portrait = this.camera.aspect < 0.8;
    return this.flyTo(new THREE.Vector3(0, portrait ? 9.5 : 7.2, portrait ? 14 : 10.5), new THREE.Vector3(0, 1.2, -2.2), dur);
  }
  focusMachine(i, opts = {}) {
    this.orbit.on = false;
    const m = this.machines[i];
    const portrait = this.camera.aspect < 0.8;
    let dist = (opts.dist || 1.45) * (portrait ? 1.75 : 1.1);
    // landscape with side docks: pull back a little if the free middle is narrow (phones)
    if (!portrait && this.vw >= 640) {
      const Wd = this.vw, l = Math.min(320, Math.max(210, 0.22 * Wd)) + 24, r = Math.min(400, Math.max(280, 0.3 * Wd)) + 24;
      dist *= Math.min(1.9, Math.max(1, 0.62 / ((Wd - l - r) / Wd)));
    }
    const height = (opts.height || 1.05) * (portrait ? 1.25 : 1);
    const local = new THREE.Vector3(opts.side || 0, m.slot.y + height, m.slot.z + dist);
    const pos = m.group.localToWorld(local);
    const look = m.slotW.clone(); look.y += (opts.lookUp || 0.02) - (portrait ? 0.32 : 0.12);
    // Hacimi leans on the back of the machine, beside the wafer, facing the player (never in front of the wafer)
    const H = this.hacimi, off = HAC_SPOT[m.kind] || HAC_SPOT.def;
    const hp = m.group.localToWorld(new THREE.Vector3(off[0], 0, m.slot.z + off[1]));
    H.group.visible = true; H.group.scale.setScalar(off[3] * (portrait ? 1.25 : 1));
    H.goTo(hp, m.slotW.y + off[2]); H.lookAt(pos); H.stance = "lean"; H.emote("point", 2.6);
    return this.flyTo(pos, look, opts.dur || 1.0);
  }
  // move the wafer along an arc to a machine slot
  moveWafer(i, dur = 0.9) {
    const w = this.wafer.group, from = w.position.clone(), to = this.machines[i].slotW.clone();
    return new Promise((res) => {
      let t = 0;
      const tick = (dt) => {
        t = Math.min(1, t + dt / dur);
        const k = ease(t);
        w.position.lerpVectors(from, to, k);
        w.position.y += Math.sin(Math.PI * k) * 1.1;
        if (Math.random() < 0.6) this.particles.burst(w.position, { count: 1, color: 0xffd98a, speed: 0.05, up: 0, life: 0.5, gravity: 0 });
        if (t >= 1) { this.tickers.delete(tick); res(); }
      };
      this.tickers.add(tick);
    });
  }
  setupOrbit() {
    let down = null;
    this.canvas.addEventListener("pointerdown", (e) => { if (this.orbit.on) down = { x: e.clientX, y: e.clientY, yaw: this.orbit.yaw, pitch: this.orbit.pitch }; });
    addEventListener("pointermove", (e) => {
      if (!down || !this.orbit.on) return;
      this.orbit.yaw = THREE.MathUtils.clamp(down.yaw + (e.clientX - down.x) * 0.004, -0.7, 0.7);
      this.orbit.pitch = THREE.MathUtils.clamp(down.pitch + (e.clientY - down.y) * 0.002, -0.2, 0.25);
    });
    addEventListener("pointerup", () => (down = null));
  }
  // ray helpers
  ndc(x, y) { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); }
  pickWafer(x, y) {
    this.raycaster.setFromCamera(this.ndc(x, y), this.camera);
    const hit = this.raycaster.intersectObject(this.wafer.top, false)[0];
    return hit || null;
  }
  screenOf(v) {
    const p = (this._sv || (this._sv = new THREE.Vector3())).copy(v).project(this.camera), r = this._rect || this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, behind: p.z > 1 };
  }
  addTicker(fn) { this.tickers.add(fn); return () => this.tickers.delete(fn); }

  loop() {
    requestAnimationFrame(this.loop);
    this.clock.update(); const raw = this.clock.getDelta(), dt = Math.min(0.05, raw);
    this.adapt(raw);
    this.time += dt;
    const t = this.time;
    // camera
    if (this.cam.t < 1 && this.cam.to) {
      this.cam.t = Math.min(1, this.cam.t + dt / this.cam.dur);
      const k = ease(this.cam.t);
      this.cam.pos.lerpVectors(this.cam.from.pos, this.cam.to.pos, k);
      this.cam.look.lerpVectors(this.cam.from.look, this.cam.to.look, k);
    }
    const p = (this._cp || (this._cp = new THREE.Vector3())).copy(this.cam.pos);
    if (this.orbit.on) {
      const yaw = this.orbit.yaw + Math.sin(t * 0.15) * 0.06;
      const d = (this._cd || (this._cd = new THREE.Vector3())).copy(p).sub(this.cam.look);
      d.applyAxisAngle(UP, yaw);
      d.y += this.orbit.pitch * 8;
      p.copy(this.cam.look).add(d);
    } else {
      p.x += Math.sin(t * 0.7) * 0.015; p.y += Math.sin(t * 0.9) * 0.012;
    }
    this.camera.position.copy(p);
    this.camera.lookAt(this.cam.look);
    // pods
    this.pods.forEach((o) => { const u = (o.o + t * 0.03) % 1; o.pod.position.copy(this.railCurve.getPointAt(u)); o.pod.position.y -= 0.22; });
    // machine idle fx
    // status LEDs pulse softly; in close-ups they stay below the glow threshold so they can't haze over the wafer
    const ledMax = this.orbit.on ? 2 : 0.9;
    this.machines.forEach((m) => { if (m.fx.status) m.fx.status.material.emissiveIntensity = ledMax + Math.sin(t * 3 + m.angle * 5) * ledMax * 0.4; });
    this.tickers.forEach((fn) => fn(dt, t));
    this.wafer.update(dt);
    this.hacimi.update(dt, t);
    this.particles.update(dt);
    this.applySafe(dt);
    if (this.renderer.shadowMap.enabled && (++this.q.frame & 1)) this.renderer.shadowMap.needsUpdate = true;
    this.composer.render();
    if (this.onFrame) this.onFrame(dt, t);
  }

  applySafe(dt) {
    const s = this._safe, T = this.safe, k = 1 - Math.exp(-dt * 9);
    s.l += (T.l - s.l) * k; s.r += (T.r - s.r) * k; s.t += (T.t - s.t) * k; s.b += (T.b - s.b) * k;
    const x = (s.r - s.l) / 2, y = (s.b - s.t) / 2, vo = this._vo;
    if (Math.abs(x - vo.x) < 0.3 && Math.abs(y - vo.y) < 0.3) return;
    vo.x = x; vo.y = y;
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) this.camera.clearViewOffset();
    else this.camera.setViewOffset(this.vw, this.vh, x, y, this.vw, this.vh);
  }
  // watch the real frame time; if the phone struggles for ~1.5 s, drop one quality tier (never goes back up)
  adapt(raw) {
    const q = this.q;
    if (raw <= 0 || raw > 0.25 || document.hidden) return; // tab switches, hiccups
    q.warm += raw;
    q.ema += (raw - q.ema) * 0.08;
    if (q.warm < 2.5 || this.noAdapt) return;
    q.slow = q.ema > 0.026 ? q.slow + raw : Math.max(0, q.slow - raw * 0.5);
    if (q.slow > 1.5) { q.slow = 0; q.warm = 1.2; this.stepDown(); }
  }
  stepDown() {
    const q = this.q, prN = this.prSteps.length;
    if (q.tier >= prN + 1) return;
    q.tier++;
    if (q.tier < prN) { this.renderer.setPixelRatio(this.prSteps[q.tier]); this.composer.setPixelRatio(this.prSteps[q.tier]); this.resize(); }
    else if (q.tier === prN) this.bloom.enabled = false;
    else { this.renderer.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); }
    console.info("[quality] tier", q.tier);
  }
}

export { WAFER_R, THREE, Hacimi, buildMachine, Particles, sprite };
