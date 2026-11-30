// The ten station mini-games. Each returns { score 0..1, grade, metrics, note }.
import { LINES, GOOD, BAD } from "./data.js";
import { UI, term } from "./ui.js";
import { Sfx, buzz } from "./audio.js";
import { THREE } from "./world.js";

const _v = new THREE.Vector3();
const near = (base, x, y, z) => _v.copy(base).add(_o.set(x, y, z));
const _o = new THREE.Vector3();
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const waferAt = (W) => W.screenOf(W.wafer.group.position);
const head = (ic, en, zh, py) => `<h3><img src="assets/${ic}.png" alt=""> ${en} · <span class="zh">${zh}</span> <span class="py">${py}</span></h3>`;

export function gradeOf(s) {
  if (s >= 0.9) return { g: "PERFECT", c: "#ffd27a" };
  if (s >= 0.72) return { g: "GREAT", c: "#7ef0b4" };
  if (s >= 0.45) return { g: "OK", c: "#bfd6ff" };
  return { g: "MISS", c: "#ff8a73" };
}
function frames(W, fn) {
  return new Promise((res) => { const off = W.addTicker((dt, t) => { if (fn(dt, t)) { off(); res(); } }); });
}
function holdable(btn) {
  const st = { on: false };
  const set = (v) => { st.on = v; btn.classList.toggle("held", v); };
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (_) {} set(true); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => btn.addEventListener(ev, () => set(false)));
  const kd = (e) => { if (e.code === "Space") { e.preventDefault(); set(true); } };
  const ku = (e) => { if (e.code === "Space") set(false); };
  addEventListener("keydown", kd); addEventListener("keyup", ku);
  st.dispose = () => { removeEventListener("keydown", kd); removeEventListener("keyup", ku); };
  return st;
}
function tapOnce(btn) {
  return new Promise((res) => {
    const go = (e) => { e && e.preventDefault(); btn.removeEventListener("pointerdown", go); removeEventListener("keydown", kd); res(); };
    const kd = (e) => { if (e.code === "Space" || e.code === "Enter") go(e); };
    btn.addEventListener("pointerdown", go); addEventListener("keydown", kd);
  });
}
function finish(G, score, metrics, note) {
  score = clamp(score);
  const gr = gradeOf(score);
  UI.toast(gr.g, note, gr.c);
  if (score >= 0.72) { score >= 0.9 ? Sfx.perfect() : Sfx.success(); G.W.hacimi.emote("cheer", 1.6); buzz(25); }
  else if (score >= 0.45) { Sfx.chime(); G.W.hacimi.emote("think", 1.2); }
  else { Sfx.fail(); G.W.hacimi.emote("sad", 1.6); buzz([60, 40, 60]); }
  return { score, grade: gr.g, metrics, note };
}
async function outro(G, res) {
  UI.say(res.score >= 0.72 ? pick(GOOD) + " " + res.note : res.score >= 0.45 ? res.note : pick(BAD) + " " + res.note,
    { pose: res.score >= 0.72 ? "happy" : "think", quiet: true });
  await wait(G.auto ? 50 : 1300);
}

// ---------------- auto mode (testing) ----------------
function autoRun(G, k) {
  const w = G.W.wafer, s = 0.65 + Math.random() * 0.35;
  if (k === "coat") { w.s.resist = 1; w.s.thick = 1; w.s.wet = 1; }
  if (k === "soft") w.s.wet = 0;
  if (k === "expose") w.dies.forEach((d) => { d.exposed = 1; d.blur = Math.random() < 0.15 ? 0.6 : 0; });
  if (k === "peb") w.s.latent = 1;
  if (k === "align") w.s.mask = 1;
  if (k === "expose") w.s.mask = 0;
  if (k === "develop") { w.dies.forEach((d) => (d.open = 1)); w.s.cd = 1; }
  if (k === "hard") w.s.hardened = 1;
  if (k === "etch") { w.dies.forEach((d) => (d.etched = 1)); w.s.depth = 1; w.s.resLeft = 0.6; }
  if (k === "strip") { w.s.resist = 0; w.s.strip = 1; }
  w.redraw();
  return { score: s, grade: gradeOf(s).g, metrics: { dust: 0, thick: 1, overlay: 1, focus: 0.9, cd: G.order.target, depth: 1, cover: 1 }, note: "auto" };
}

// ---------------- 1. CLEAN ----------------
export async function clean(G) {
  const { W } = G, w = W.wafer;
  if (G.auto) return autoRun(G, "clean");
  const N = 14;
  w.addDust(N); w.spin = 0.35;
  await W.focusMachine(0, { dist: 0.95, height: 1.1 });
  UI.say(LINES.clean, { pose: "magnifier", termHtml: term("DI water", "去離子水", "qù lízǐ shuǐ") });
  UI.panel(`${head("ic_shower", "Clean", "清洗", "qīngxǐ")}${UI.timer("tc")}
    <div class="row"><div><div class="big" id="dleft">${N}</div><div class="muted">dust left</div></div>
    <div class="grow muted">Swipe across the wafer to blast the dust with DI water. Get them all!</div></div>
    <div class="state warn" id="sClean">👆 Swipe over the glowing rings</div>`);
  UI.hand("swipe", () => waferAt(W));
  let down = false, t = 0, touched = false;
  const T = 10;
  const hit = (e) => {
    const h = W.pickWafer(e.clientX, e.clientY);
    if (!h) return;
    if (!touched) { touched = true; UI.hand(null); }
    W.particles.burst(h.point, { count: 5, color: 0x8fd6ff, speed: 0.5, up: 0.7, life: 0.45, gravity: -2 });
    if (Math.random() < 0.25) Sfx.spray();
    const local = w.group.worldToLocal(h.point.clone());
    w.dust = w.dust.filter((d) => {
      if (Math.hypot(d.position.x - local.x, d.position.z - local.z) < 0.08) {
        const wp = d.getWorldPosition(new THREE.Vector3());
        W.particles.burst(wp, { count: 14, color: 0xfff3c4, speed: 0.6, up: 1, life: 0.6 });
        w.group.remove(d); Sfx.pop(); buzz(12);
        const n = w.dust.length - 1;
        document.getElementById("dleft").textContent = n;
        UI.state("sClean", n <= 3 ? "ok" : "warn", n === 0 ? "✓ Spotless!" : n <= 3 ? `Almost! ${n} left` : "👆 Keep swiping the rings");
        return false;
      }
      return true;
    });
  };
  const pd = (e) => { down = true; hit(e); }, pm = (e) => { if (down) hit(e); }, pu = () => (down = false);
  W.canvas.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu);
  await frames(W, (dt) => { t += dt; UI.setTimer("tc", 1 - t / T); return t >= T || w.dust.length === 0; });
  W.canvas.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu);
  const left = w.dust.length;
  w.clearDust(); w.spin = 0;
  const score = left === 0 ? 1 - Math.max(0, t - 5) * 0.02 : (N - left) / N * 0.85;
  const res = finish(G, score, { dust: left }, left === 0 ? "Spotless wafer!" : `${left} dust left = ${left} dead chips.`);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 2. COAT ----------------
export async function coat(G) {
  const { W } = G, w = W.wafer, m = W.machines[1];
  if (G.auto) return autoRun(G, "coat");
  await W.focusMachine(1, { dist: 1.15, height: 1.0 });
  // A. HMDS prime
  UI.say(LINES.coat1, { pose: "clipboard", termHtml: term("HMDS primer", "增黏劑", "zēngniánjì") });
  UI.panel(`${head("ic_drop", "Coat", "塗佈", "túbù")}<p class="muted" style="margin:4px 0 10px">Step 1 of 2 · prime the surface so the resist sticks.</p><button class="btn amber wide cue" id="bPrime">Spray HMDS primer 💨</button>`);
  UI.hand("tap", document.getElementById("bPrime"));
  await tapOnce(document.getElementById("bPrime"));
  UI.hand(null);
  Sfx.spray(); Sfx.whoosh();
  for (let k = 0; k < 10; k++) { setTimeout(() => W.particles.burst(m.slotW.clone().add(new THREE.Vector3(0, 0.35, 0)), { count: 14, color: 0x6dffb0, speed: 0.6, up: -0.2, life: 0.8, gravity: -0.4, jitter: 0.3 }), k * 60); }
  await frames(W, (dt) => { w.s.primed = Math.min(1, w.s.primed + dt * 1.6); w.markDirty(); return w.s.primed >= 1; });
  w.redraw();
  await wait(250);
  // B. spin
  UI.say(LINES.coat2, { pose: "think", termHtml: term("Photoresist", "光阻", "guāngzǔ") });
  UI.panel(`${head("ic_drop", "Coat", "塗佈", "túbù")}
    <div class="row" style="margin-bottom:8px"><div class="grow">${UI.meter("mrpm", { zone: [2700 / 6000, 3400 / 6000], label: "0 rpm" })}
    <div class="row" style="margin-top:6px"><div><div class="big" id="thk">— µm</div><div class="muted">resist thickness · target 0.94–1.05 µm</div></div></div></div>${UI.ring("rlock")}</div>
    <button class="btn wide cue" id="bSpin"><span class="l">HOLD to spin ⟳</span></button><div class="muted" style="text-align:center;margin-top:6px">Faster spin = thinner film. Hold the speed in the green zone until the ring fills.</div>`);
  const bSpin = document.getElementById("bSpin");
  const hold = holdable(bSpin);
  UI.hand("press", bSpin);
  let pressed = false;
  let rpm = 0, lock = 0, t = 0, dropped = false, frame = 0;
  const thick = () => (rpm < 300 ? 3 : Math.sqrt(3000 / rpm));
  Sfx.humStart(50, 0.0001, "sawtooth");
  await frames(W, (dt) => {
    t += dt; frame++;
    if (hold.on && !pressed) { pressed = true; UI.hand(null); }
    if (hold.on && !dropped) {
      dropped = true; Sfx.drip();
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xb064d8, roughness: 0.05, transparent: true, opacity: 0.85 }));
      drop.position.copy(m.slotW).add(new THREE.Vector3(0, 0.5, 0)); W.scene.add(drop);
      let dy = 0; const off = W.addTicker((d) => { dy += d * 3; drop.position.y -= dy * d * 4; if (drop.position.y <= m.slotW.y + 0.03) { W.scene.remove(drop); off(); w.s.resist = Math.max(w.s.resist, 0.15); w.s.wet = 1; } });
    }
    rpm = hold.on ? Math.min(6000, rpm + 2300 * dt) : Math.max(0, rpm - 1700 * dt);
    if (dropped && w.s.resist > 0) { w.s.resist = Math.min(1, w.s.resist + (rpm / 3000) * dt * 0.8); w.s.thick = thick(); }
    w.spin = rpm * 0.006;
    Sfx.humSet(45 + rpm * 0.045, rpm > 50 ? 0.05 : 0.0001);
    if (rpm > 1800 && Math.random() < rpm / 9000) {
      const a = Math.random() * Math.PI * 2;
      W.particles.burst(near(m.slotW, Math.cos(a) * 0.46, 0.03, Math.sin(a) * 0.46), { count: 2, color: 0xc77dff, speed: 1.4, up: 0.2, life: 0.35, gravity: -3 });
    }
    const inBand = rpm >= 2700 && rpm <= 3400 && w.s.resist >= 1;
    lock = clamp(lock + (inBand ? dt / 1.6 : -dt * 0.6));
    UI.setMeter("mrpm", rpm / 6000, { fill: true, label: Math.round(rpm) + " rpm" });
    document.getElementById("thk").textContent = w.s.resist > 0 ? thick().toFixed(2) + " µm" : "— µm";
    UI.setRing("rlock", lock);
    if (w.s.resist < 1) UI.btnState(bSpin, "cue", hold.on ? "Spreading resist… keep holding" : "HOLD to spin ⟳", lock);
    else if (rpm > 3400) UI.btnState(bSpin, "warn", "TOO FAST ▼ let go!", lock);
    else if (rpm >= 2700) UI.btnState(bSpin, "go", hold.on ? "✓ IN ZONE · ease off a bit" : "✓ IN ZONE · tap to keep it", lock);
    else UI.btnState(bSpin, "cue", rpm > 1500 ? "HOLD ▲ a little faster" : "HOLD ▲ speed up", lock);
    w.markDirty();
    return lock >= 1 || t > 16;
  });
  hold.dispose();
  const th = w.s.resist > 0 ? thick() : 1.6;
  const locked = lock >= 1;
  Sfx.lock();
  // spin down
  await frames(W, (dt) => { rpm = Math.max(0, rpm - 3000 * dt); w.spin = rpm * 0.006; Sfx.humSet(45 + rpm * 0.045, rpm > 50 ? 0.04 : 0.0001); return rpm <= 0; });
  Sfx.humStop();
  w.s.resist = 1; w.s.thick = clamp(th, 0.6, 1.6); w.redraw();
  const err = Math.abs(th - 1);
  const score = clamp(1 - err / 0.35) * (locked ? 1 : 0.8);
  const note = err < 0.06 ? `Film ${th.toFixed(2)} µm, right on target.` : th < 1 ? `Film ${th.toFixed(2)} µm: a bit thin, it may not survive the etch.` : `Film ${th.toFixed(2)} µm: a bit thick, harder to keep in focus.`;
  const res = finish(G, score, { thick: th }, note);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 3/6/8. BAKES ----------------
const BAKES = {
  soft: { en: "Soft bake", zh: "軟烤", py: "ruǎnkǎo", ic: "ic_thermo", T: 3.4, zone: [0.56, 0.76], temp: "≈ 95 °C", led: 0, line: LINES.soft,
    under: "Under-baked: the film is still wet and sticky.", over: "Over-baked: the resist lost its sensitivity.", good: "Dry, firm film. Ready for light." },
  peb: { en: "Post-exposure bake", zh: "曝後烤", py: "pùhòukǎo", ic: "ic_flame", T: 2.5, zone: [0.62, 0.74], temp: "≈ 110 °C", led: 1, line: LINES.peb,
    under: "Under-baked: the acid didn't finish reacting.", over: "Over-baked: the acid spread and blurred the edges.", good: "One photon, many reactions. Sharp latent image!" },
  hard: { en: "Hard bake", zh: "硬烤", py: "yìngkǎo", ic: "ic_fire", T: 3.0, zone: [0.52, 0.72], temp: "≈ 120 °C", led: 2, line: LINES.hard,
    under: "Under-baked: the stencil is soft, the plasma will chew it.", over: "Over-baked: the resist started to flow.", good: "Tough stencil, ready for the plasma." },
};
export async function bake(G, kind) {
  const { W } = G, w = W.wafer, m = W.machines[2], B = BAKES[kind];
  if (G.auto) return autoRun(G, kind);
  await W.focusMachine(2, { dist: 1.15, height: 0.95 });
  m.fx.leds.forEach((l, i) => (l.material.emissiveIntensity = i === B.led ? 5 : 0.4));
  UI.say(B.line, { pose: kind === "peb" ? "flashlight" : "think", termHtml: term(B.en, B.zh, B.py) });
  UI.panel(`${head(B.ic, B.en, B.zh, B.py)}<div class="muted" style="margin:2px 0 8px">Hot plate ${B.temp}. Tap LIFT when the marker is in the green zone.</div>
    ${UI.meter("mbake", { zone: B.zone, label: "" })}
    <div class="row muted" style="justify-content:space-between;font-size:11px;margin:4px 2px 10px"><span>under-baked</span><span>just right</span><span>over-baked</span></div>
    <button class="btn wide dim" id="bLift"><span class="l">Wait… heating 🔥</span></button>`);
  const btn = document.getElementById("bLift");
  let lifted = false, t = 0, pos = 0, heat = 0, sz = 0;
  const tap = () => { lifted = true; };
  btn.addEventListener("pointerdown", tap);
  const kd = (e) => { if (e.code === "Space") tap(); }; addEventListener("keydown", kd);
  await frames(W, (dt) => {
    t += dt; heat = Math.min(1, heat + dt * 1.5);
    pos = clamp(t / B.T);
    m.fx.plate.emissiveIntensity = heat * (1.1 + Math.sin(t * 9) * 0.1);
    sz -= dt; if (sz <= 0) { Sfx.sizzle(0.5); sz = 0.45; }
    if (Math.random() < 0.3) W.particles.burst(near(m.slotW, (Math.random() - 0.5) * 0.7, 0.05, (Math.random() - 0.5) * 0.7), { count: 1, color: 0xffe0b0, speed: 0.03, up: 0.35, life: 1.2, gravity: 0.15 });
    if (kind === "soft") w.s.wet = 1 - pos;
    if (kind === "peb") w.s.latent = pos;
    if (kind === "hard") w.s.hardened = pos;
    w.markDirty();
    UI.setMeter("mbake", pos, { fill: true });
    const [za, zb] = B.zone;
    if (pos < za - 0.1) UI.btnState(btn, "dim", "Wait… heating 🔥");
    else if (pos < za) UI.btnState(btn, "cue", "Get ready…");
    else if (pos <= zb) UI.btnState(btn, "go", "LIFT NOW! ⤒");
    else UI.btnState(btn, "warn", "LIFT! Over-baking ⤒");
    return lifted || pos >= 1;
  });
  btn.removeEventListener("pointerdown", tap); removeEventListener("keydown", kd);
  Sfx.whoosh();
  const y0 = w.group.position.y;
  await frames(W, (dt) => { w.group.position.y = Math.min(y0 + 0.22, w.group.position.y + dt * 0.8); m.fx.plate.emissiveIntensity *= 0.9; return w.group.position.y >= y0 + 0.22; });
  w.group.position.y = y0;
  m.fx.plate.emissiveIntensity = 0;
  const [a, b] = B.zone, c = (a + b) / 2, half = (b - a) / 2;
  const d = Math.abs(pos - c);
  const score = d <= half ? 1 - (d / half) * 0.12 : clamp(1 - (d - half) / (half * 2.2)) * 0.8;
  const note = d <= half ? B.good : pos < a ? B.under : B.over;
  const res = finish(G, score, { bake: score }, note);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 4. ALIGN ----------------
export async function align(G) {
  const { W } = G, w = W.wafer;
  if (G.auto) return autoRun(G, "align");
  await W.focusMachine(3, { dist: 1.25, height: 0.7 });
  const tol = Math.max(1.5, G.order.target * 0.02);
  w.s.mask = 1;
  UI.say(LINES.align, { pose: "magnifier", termHtml: term("Overlay", "疊對", "diéduì") });
  UI.panel(`${head("ic_target", "Align", "對準", "duìzhǔn")}
    <canvas class="scope" id="scope" width="560" height="560"></canvas>
    <div class="row" style="margin-top:8px"><div class="grow"><div class="big" id="oerr">— nm</div><div class="muted">overlay error · limit ${tol.toFixed(1)} nm</div></div>
    <div style="text-align:right"><div class="big" id="zoom" style="color:#ffd27a">×1,000</div><div class="muted">microscope</div></div></div>
    <div class="state warn" id="sAlign">✋ Drag the blue box into the orange box</div>
    <button class="btn wide dim" id="bLock"><span class="l">LOCK ALIGNMENT ⌖</span></button>`);
  const cv = document.getElementById("scope"), g = cv.getContext("2d");
  const a0 = Math.random() * Math.PI * 2, r0 = tol * (30 + Math.random() * 14);
  const off = { x: Math.cos(a0) * r0, y: Math.sin(a0) * r0 };
  const scales = [2.25 / tol, 9 / tol, 30 / tol], zooms = ["×1,000", "×10,000", "×100,000"];
  let stage = 0, locked = false, t = 0, drag = null;
  const err = () => Math.hypot(off.x, off.y);
  UI.hand("dragxy", cv);
  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} Sfx.tap(); UI.hand(null); });
  cv.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const k = (cv.width / cv.getBoundingClientRect().width) / scales[stage];
    off.x += (e.clientX - drag.x) * k; off.y += (e.clientY - drag.y) * k;
    drag = { x: e.clientX, y: e.clientY };
  });
  cv.addEventListener("pointerup", () => (drag = null));
  const lockBtn = document.getElementById("bLock");
  lockBtn.addEventListener("pointerdown", () => (locked = true));
  const stage0 = w.group.position.clone();
  const draw = () => {
    const S = cv.width, C = S / 2, sc = scales[stage];
    g.clearRect(0, 0, S, S);
    g.save(); g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#0d1626"; g.fillRect(0, 0, S, S);
    // grid lines (scale feel)
    g.strokeStyle = "rgba(120,160,220,.12)"; g.lineWidth = 1;
    const step = 40; for (let x = (C % step); x < S; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(S, x); g.stroke(); }
    // wafer mark (previous layer): outer box
    g.strokeStyle = "#e0a040"; g.lineWidth = 14; g.strokeRect(C - 120, C - 120, 240, 240);
    g.fillStyle = "rgba(224,160,64,.12)"; g.fillRect(C - 120, C - 120, 240, 240);
    // mask mark (this layer): inner box + cross
    const mx = C + off.x * sc, my = C + off.y * sc;
    const e = err(), good = e <= tol;
    g.strokeStyle = good ? "#3cc98a" : "#6fd0ff"; g.lineWidth = 10;
    g.strokeRect(mx - 55, my - 55, 110, 110);
    g.lineWidth = 4; g.beginPath(); g.moveTo(mx - 85, my); g.lineTo(mx + 85, my); g.moveTo(mx, my - 85); g.lineTo(mx, my + 85); g.stroke();
    // guide arrow: from the mask mark toward the centre target
    if (!good) {
      const dx = C - mx, dy = C - my, L = Math.hypot(dx, dy);
      if (L > 30) {
        const ux = dx / L, uy = dy / L, sx = mx + ux * 70, sy = my + uy * 70, ex = mx + ux * Math.min(L - 20, 230), ey = my + uy * Math.min(L - 20, 230);
        g.strokeStyle = "#ffd27a"; g.fillStyle = "#ffd27a"; g.lineWidth = 6; g.setLineDash([14, 10]);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(ex + ux * 22, ey + uy * 22); g.lineTo(ex - uy * 16, ey + ux * 16); g.lineTo(ex + uy * 16, ey - ux * 16); g.closePath(); g.fill();
      }
    }
    // reticle crosshair
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(C, 0); g.lineTo(C, S); g.moveTo(0, C); g.lineTo(S, C); g.stroke(); g.setLineDash([]);
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = "bold 22px sans-serif"; g.fillText(zooms[stage], 24, S - 26);
    g.restore();
  };
  let shown = -1;
  await frames(W, (dt, time) => {
    t += dt;
    // thermal drift: the wafer never sits perfectly still
    off.x += (Math.sin(time * 1.7) * 0.25 + (Math.random() - 0.5) * 0.6) * tol * 0.08 * dt * 10;
    off.y += (Math.cos(time * 1.3) * 0.25 + (Math.random() - 0.5) * 0.6) * tol * 0.08 * dt * 10;
    const e = err();
    if (stage === 0 && e < tol * 8) { stage = 1; Sfx.tone(600, 0.15, "triangle", 0.2, 1200); UI.toast("ZOOM ×10", "", "#ffd27a"); }
    else if (stage === 1 && e < tol * 2.5) { stage = 2; Sfx.tone(800, 0.15, "triangle", 0.2, 1600); UI.toast("ZOOM ×100", "", "#ffd27a"); }
    else if (stage > 0 && e > tol * (stage === 1 ? 14 : 5)) stage--;
    draw();
    const eTxt = e.toFixed(e < 10 ? 2 : 1) + " nm";
    if (shown !== eTxt) { document.getElementById("oerr").textContent = eTxt; document.getElementById("oerr").style.color = e <= tol ? "#7ef0b4" : "#fff"; shown = eTxt; }
    document.getElementById("zoom").textContent = zooms[stage];
    if (e <= tol) { UI.btnState(lockBtn, "go", "LOCK NOW ✓ ⌖"); UI.state("sAlign", "ok", "✓ Aligned! Tap LOCK"); }
    else if (e <= tol * 2.5) { UI.btnState(lockBtn, "", "LOCK ALIGNMENT ⌖"); UI.state("sAlign", "warn", "Almost… follow the arrow"); }
    else { UI.btnState(lockBtn, "dim", "LOCK ALIGNMENT ⌖"); UI.state("sAlign", "warn", "✋ Drag along the yellow arrow"); }
    w.group.position.x = stage0.x + clamp(off.x / (tol * 40), -1, 1) * 0.08;
    w.group.position.z = stage0.z + clamp(off.y / (tol * 40), -1, 1) * 0.08;
    return locked || t > 25;
  });
  w.group.position.copy(stage0);
  const e = err();
  Sfx.lock();
  const score = e <= tol ? 1 - 0.25 * (e / tol) : clamp(1 - (e - tol) / (tol * 4)) * 0.65;
  const res = finish(G, score, { overlay: e, tol }, e <= tol ? `Overlay ${e.toFixed(2)} nm. The layers will connect!` : `Overlay ${e.toFixed(1)} nm: too far, some wires will miss.`);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 5. EXPOSE ----------------
export async function expose(G) {
  const { W, tool } = G, w = W.wafer, m = W.machines[3];
  if (G.auto) return autoRun(G, "expose");
  await W.focusMachine(3, { dist: 1.9, height: 1.25, lookUp: 0.35 });
  const beamColor = tool.lambda < 20 ? 0xd06bff : tool.lambda < 200 ? 0x7fb8ff : tool.lambda < 300 ? 0x9a8cff : 0x8c6bff;
  m.fx.beamMat.color.setHex(beamColor); m.fx.beamUp.material.color.setHex(beamColor); m.fx.srcGlow.material.emissive.setHex(beamColor);
  m.fx.water.visible = tool.na > 1;
  // A. dose (golf-swing style)
  UI.say(LINES.expose1, { pose: "think", termHtml: term("Exposure", "曝光", "pùguāng") });
  UI.panel(`${head("ic_sun", "Expose", "曝光", "pùguāng")}<div class="muted" style="margin:2px 0 8px">Step 1 of 2 · stop the needle in the green zone to set the dose.</div>
    ${UI.meter("mdose", { zone: [0.4, 0.6], label: "dose" })}
    <div class="row muted" style="justify-content:space-between;font-size:11px;margin:4px 2px 10px"><span>too little light</span><span>too much light</span></div>
    <button class="btn amber wide" id="bDose"><span class="l">SET DOSE</span></button>`);
  let pos = 0, dir = 1, set = false;
  const db = document.getElementById("bDose");
  db.addEventListener("pointerdown", () => (set = true));
  const kd = (e) => { if (e.code === "Space") set = true; }; addEventListener("keydown", kd);
  await frames(W, (dt) => {
    pos += dir * dt * 0.9; if (pos > 1) { pos = 1; dir = -1; Sfx.tick(); } if (pos < 0) { pos = 0; dir = 1; Sfx.tick(); }
    UI.setMeter("mdose", pos);
    if (pos >= 0.4 && pos <= 0.6) UI.btnState(db, "go", "SET DOSE NOW ✓"); else UI.btnState(db, "dim", "wait for the green…");
    return set;
  });
  removeEventListener("keydown", kd);
  Sfx.lock();
  const dose = 0.6 + pos * 0.8;
  w.s.dose = dose;
  const doseScore = clamp(1 - Math.abs(pos - 0.5) / 0.35);
  UI.toast(doseScore > 0.7 ? "DOSE OK" : "DOSE " + (pos < 0.5 ? "LOW" : "HIGH"), "", doseScore > 0.7 ? "#7ef0b4" : "#ffb3a0");
  await wait(500);
  // B. scan with focus tracking
  const dof = tool.lambda / (tool.na * tool.na);
  const band = clamp(0.12 + 0.42 * (Math.log10(dof) - Math.log10(45)) / (Math.log10(3560) - Math.log10(45)), 0.12, 0.55);
  UI.say(LINES.expose2, { pose: "flashlight", termHtml: term("Depth of focus", "焦深", "jiāoshēn") });
  UI.panel(`${head("ic_sun", "Expose", "曝光", "pùguāng")}
    <div class="row" style="align-items:stretch">
      <div class="vslider" id="vfocus"><div class="band" style="top:${(0.5 - band / 2) * 100}%;height:${band * 100}%"></div><div class="dot" style="top:50%"></div><div class="lbl" style="top:4px">higher</div><div class="lbl" style="bottom:4px">lower</div></div>
      <div class="grow">
        <div class="state warn" id="sFocus">✋ Drag the slider</div>
        <div class="muted">Keep the white dot (wafer height) inside the green focus band while the scanner sweeps.</div>
        <div class="formula" style="margin:8px 0"><span>DOF = k₂·λ/NA²</span><span class="v">${dof < 1000 ? Math.round(dof) : (dof / 1000).toFixed(1) + "k"} nm</span></div>
        <div class="row"><div class="grow"><div class="big" id="infoc">0%</div><div class="muted">dies in focus</div></div><div style="text-align:right"><div class="big" id="dcount">0/${w.dies.length}</div><div class="muted">exposed</div></div></div>
      </div>
    </div>`);
  const vs = document.getElementById("vfocus"), dot = vs.querySelector(".dot");
  let offset = 0, dragging = false;
  const setFromY = (y) => { const r = vs.getBoundingClientRect(); offset = clamp((y - r.top) / r.height, 0, 1) - 0.5; };
  UI.hand("dragv", vs);
  vs.addEventListener("pointerdown", (e) => { UI.hand(null); dragging = true; try { vs.setPointerCapture(e.pointerId); } catch (_) {} setFromY(e.clientY); });
  vs.addEventListener("pointermove", (e) => { if (dragging) setFromY(e.clientY); });
  vs.addEventListener("pointerup", () => (dragging = false));
  const kk = (e) => { if (e.code === "ArrowUp") offset -= 0.05; if (e.code === "ArrowDown") offset += 0.05; }; addEventListener("keydown", kk);
  const order = [...w.dies].sort((a, b) => (a.cx - b.cx) || (a.cy - b.cy));
  const T = 8;
  let t = 0, idx = 0, good = 0, phase = Math.random() * 6;
  m.fx.beamMat.opacity = 0.0;
  w.s.mask = 1; w.s.light = 1;
  Sfx.humStart(220, 0.03, "sawtooth");
  const reticleX = m.fx.mask.position.x, stageX = m.fx.stage.position.x;
  await frames(W, (dt, time) => {
    t += dt;
    m.fx.beamMat.opacity = Math.min(0.42, m.fx.beamMat.opacity + dt) * (0.85 + Math.sin(time * 40) * 0.15);
    m.fx.beamUp.material.opacity = m.fx.beamMat.opacity * 0.6;
    m.fx.mask.position.x = reticleX + Math.sin(time * 6) * 0.25;
    m.fx.stage.position.x = stageX - Math.sin(time * 6) * 0.06;
    const drift = 0.3 * Math.sin(t * 1.15 + phase) + 0.15 * Math.sin(t * 2.9 + phase * 2) + 0.06 * Math.sin(t * 7.3);
    const h = drift + offset;
    dot.style.top = clamp(0.5 + h, 0.02, 0.98) * 100 + "%";
    const inF = Math.abs(h) <= band / 2;
    dot.style.background = inF ? "#fff" : "#ff8a73";
    vs.classList.toggle("in", inF);
    if (inF) UI.state("sFocus", "ok", "✓ In focus · keep it there");
    else if (h < 0) UI.state("sFocus", "bad", "▼ Drag DOWN");
    else UI.state("sFocus", "bad", "▲ Drag UP");
    const target = Math.floor((t / T) * order.length);
    while (idx < Math.min(target, order.length)) {
      const d = order[idx++];
      const e = Math.abs(h) - band / 2;
      d.exposed = 1; d.blur = e <= 0 ? 0 : clamp(e / 0.12);
      if (d.blur < 0.3) good++;
      if (idx % 4 === 0) Sfx.zap();
      W.particles.burst(w.group.localToWorld(_o.set(d.cx * 0.44, 0.03, d.cy * 0.44)), { count: 2, color: beamColor, speed: 0.1, up: 0.4, life: 0.3, gravity: 0 });
    }
    w.markDirty();
    document.getElementById("infoc").textContent = Math.round((good / Math.max(1, idx)) * 100) + "%";
    document.getElementById("dcount").textContent = `${idx}/${order.length}`;
    return idx >= order.length;
  });
  removeEventListener("keydown", kk);
  Sfx.humStop();
  m.fx.beamMat.opacity = 0; m.fx.beamUp.material.opacity = 0; m.fx.mask.position.x = reticleX; m.fx.stage.position.x = stageX;
  w.s.mask = 0; w.s.light = 0;
  w.redraw();
  const focusFrac = good / order.length;
  const score = 0.3 * doseScore + 0.7 * clamp((focusFrac - 0.3) / 0.65);
  const res = finish(G, score, { focus: focusFrac, dose }, `${Math.round(focusFrac * 100)}% of dies in focus.${tool.na > 1 ? " Water under the lens helped!" : ""}`);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 7. DEVELOP ----------------
export async function develop(G) {
  const { W } = G, w = W.wafer, m = W.machines[4];
  if (G.auto) return autoRun(G, "develop");
  await W.focusMachine(4, { dist: 1.1, height: 1.0 });
  UI.say(LINES.develop, { pose: "clipboard", termHtml: term("Developer · TMAH", "顯影液", "xiǎnyǐngyè") });
  const tgt = G.order.target;
  const fmt = (v) => (v >= 100 ? Math.round(v) : v.toFixed(1)) + " nm";
  UI.panel(`${head("ic_flask", "Develop", "顯影", "xiǎnyǐng")}<div class="muted" style="margin:2px 0 8px">The windows open as the developer works. Tap RINSE when the line width hits the green zone.</div>
    ${UI.meter("mcd", { zone: [0.9 / 1.6, 1.1 / 1.6], label: "" })}
    <div class="row" style="margin:8px 0"><div class="grow"><div class="big" id="cdv">0 nm</div><div class="muted">window width · target ${fmt(tgt)}</div></div></div>
    <button class="btn indigo wide dim" id="bRinse"><span class="l">Developing… wait</span></button>`);
  const pebQ = G.results.peb ? G.results.peb.score : 1;
  const speed = 0.85 + (w.s.dose - 1) * 0.6;
  let t = 0, rinse = false, ratio = 0;
  const bt = document.getElementById("bRinse");
  bt.addEventListener("pointerdown", () => (rinse = true));
  const kd = (e) => { if (e.code === "Space") rinse = true; }; addEventListener("keydown", kd);
  // arm swings in, puddle forms
  Sfx.drip(); setTimeout(() => Sfx.drip(), 180);
  m.fx.arm.rotation.y = -0.55;
  await frames(W, (dt) => { m.fx.arm.rotation.y = Math.min(0, m.fx.arm.rotation.y + dt * 1.6); m.fx.puddle.material.opacity = Math.min(0.55, m.fx.puddle.material.opacity + dt); return m.fx.arm.rotation.y >= 0; });
  await frames(W, (dt, time) => {
    t += dt;
    ratio = (0.1 + 1.5 * (1 - Math.exp(-t * speed / 1.7))) * (pebQ < 0.5 ? 1.05 : 1);
    m.fx.puddle.scale.setScalar(1 + Math.sin(time * 6) * 0.004);
    w.dies.forEach((d) => { d.open = clamp(ratio * (1 - d.blur * 0.6)); });
    w.s.cd = ratio;
    w.markDirty();
    UI.setMeter("mcd", ratio / 1.6, { fill: true });
    if (ratio < 0.8) UI.btnState(bt, "dim", "Developing… wait");
    else if (ratio < 0.9) UI.btnState(bt, "cue", "Get ready…");
    else if (ratio <= 1.1) UI.btnState(bt, "go", "RINSE NOW! 💧");
    else UI.btnState(bt, "warn", "RINSE! Over-developing 💧");
    document.getElementById("cdv").textContent = fmt(ratio * tgt);
    if (Math.random() < 0.15) W.particles.burst(near(m.slotW, (Math.random() - 0.5) * 0.6, 0.04, (Math.random() - 0.5) * 0.6), { count: 1, color: 0x9fdcff, speed: 0.05, up: 0.2, life: 0.6, gravity: 0 });
    return rinse || t > 6;
  });
  removeEventListener("keydown", kd);
  // rinse + spin dry
  Sfx.spray(); Sfx.whoosh(); w.spin = 14;
  for (let k = 0; k < 8; k++) setTimeout(() => W.particles.burst(m.slotW.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 16, color: 0xc8f0ff, speed: 0.9, up: -0.4, life: 0.6, jitter: 0.1 }), k * 70);
  await frames(W, (dt) => { m.fx.puddle.material.opacity = Math.max(0, m.fx.puddle.material.opacity - dt * 0.8); m.fx.arm.rotation.y = Math.max(-0.55, m.fx.arm.rotation.y - dt * 1.2); return m.fx.puddle.material.opacity <= 0; });
  w.spin = 0; w.s.latent = 1; w.redraw();
  const err = Math.abs(ratio - 1);
  const score = clamp(1 - err / 0.4);
  const note = err <= 0.1 ? `Line width ${fmt(ratio * tgt)}. Right on spec!` : ratio < 1 ? `Under-developed: windows only ${fmt(ratio * tgt)} wide.` : `Over-developed: windows ${fmt(ratio * tgt)}, lines too thin.`;
  const res = finish(G, score, { cd: ratio * tgt, ratio }, note);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 9. ETCH ----------------
export async function etch(G) {
  const { W } = G, w = W.wafer, m = W.machines[5];
  if (G.auto) return autoRun(G, "etch");
  await W.focusMachine(5, { dist: 1.25, height: 1.0 });
  m.fx.dome.visible = false;
  UI.say(LINES.etch, { pose: "flashlight", termHtml: term("Plasma etch", "電漿蝕刻", "diànjiāng shíkè") });
  UI.panel(`${head("ic_bolt", "Etch", "蝕刻", "shíkè")}
    <div class="muted" style="margin-bottom:4px">Oxide etched <span id="ep" style="float:right;font-weight:800">ENDPOINT ○</span></div>
    ${UI.meter("mdep", { zone: [0.95 / 1.3, 1.08 / 1.3], hot: [1.08 / 1.3, 1], label: "" })}
    <div class="muted" style="margin:8px 0 4px">Resist left (the stencil)</div>
    ${UI.meter("mres", { label: "" })}
    <div class="state warn" id="sEtch">✊ Hold the button to etch</div>
    <div class="row"><button class="btn wide grow cue" id="bEtch"><span class="l">HOLD to etch ⚡</span></button><button class="btn ghost dim" id="bStop"><span class="l">STOP ■</span></button></div>`);
  const bEtch = document.getElementById("bEtch"), bStop = document.getElementById("bStop");
  const hold = holdable(bEtch);
  UI.hand("press", bEtch);
  let pressed = false;
  let stop = false, depth = 0, t = 0, ended = false, burnt = false;
  document.getElementById("bStop").addEventListener("pointerdown", () => { if (depth > 0.05) stop = true; });
  const thick = G.metrics.thick || 1, hardQ = G.results.hard ? G.results.hard.score : 0.8;
  let resist = clamp(0.55 + 0.45 * thick) * (0.8 + 0.2 * hardQ);
  const resist0 = resist;
  const erode = 0.17 * (1.25 - 0.35 * hardQ);
  Sfx.humStart(95, 0.0001, "sawtooth");
  await frames(W, (dt, time) => {
    t += dt;
    const on = hold.on && resist > 0;
    if (hold.on && !pressed) { pressed = true; UI.hand(null); }
    if (on) { depth += dt * 0.27; resist = Math.max(0, resist - erode * dt); }
    if (hold.on && resist <= 0 && !burnt) { burnt = true; Sfx.fail(); UI.toast("PUNCH-THROUGH!", "The resist is gone", "#ff8a73"); }
    // plasma kept subtle so you can watch the windows being cut on the wafer
    const glowLv = on ? 0.26 + Math.sin(time * 30) * 0.06 : Math.max(0, m.fx.plasmaMat.opacity - dt * 2);
    m.fx.plasmaMat.opacity = glowLv; m.fx.light.intensity = glowLv * 3.5; m.fx.coil.material.emissiveIntensity = 0.4 + glowLv * 4;
    Sfx.humSet(null, on ? 0.05 : 0.0001);
    if (on && Math.random() < 0.45) W.particles.burst(near(m.slotW, (Math.random() - 0.5) * 0.7, 0.15, (Math.random() - 0.5) * 0.7), { count: 2, color: m.fx.color, speed: 0.3, up: 0.3, life: 0.5, gravity: 0 });
    if (!ended && depth >= 1) { ended = true; Sfx.chime(); const ep = document.getElementById("ep"); ep.textContent = "ENDPOINT ●"; ep.style.color = "#7ef0b4"; }
    w.dies.forEach((d) => (d.etched = clamp(depth)));
    w.s.depth = depth; w.s.resLeft = resist0 > 0 ? resist / resist0 : 0;
    w.markDirty();
    const pct = Math.round(depth * 100) + "%";
    if (depth < 0.85) { UI.btnState(bEtch, hold.on ? "" : "cue", hold.on ? `ETCHING… ${pct}` : "HOLD to etch ⚡"); UI.btnState(bStop, "dim", "STOP ■"); }
    else if (depth < 0.95) { UI.btnState(bEtch, hold.on ? "" : "cue", hold.on ? `Almost… ${pct}` : "HOLD a bit more ⚡"); UI.btnState(bStop, "cue", "STOP ■"); }
    else if (depth <= 1.08) { UI.btnState(bEtch, "dim", "Endpoint! let go"); UI.btnState(bStop, "go", "STOP NOW ✓"); }
    else { UI.btnState(bEtch, "dim", "Over-etching!"); UI.btnState(bStop, "warn", "STOP! ■"); }
    if (burnt) UI.state("sEtch", "bad", "✕ Punch-through! Tap STOP");
    else if (resist < 0.25) UI.state("sEtch", "bad", "⚠ Resist almost gone!");
    else if (depth >= 0.95 && depth <= 1.08) UI.state("sEtch", "ok", "✓ ENDPOINT · tap STOP");
    else if (depth > 1.08) UI.state("sEtch", "bad", "⚠ Digging into silicon · STOP!");
    else UI.state("sEtch", "warn", hold.on ? "Etching… watch the green zone" : "✊ Hold the button to etch");
    UI.setMeter("mdep", depth / 1.3, { fill: true, label: Math.round(depth * 100) + "%" });
    UI.setMeter("mres", resist, { fill: true, label: Math.round(resist * 100) + "%" });
    return stop || t > 18;
  });
  hold.dispose(); Sfx.humStop();
  m.fx.plasmaMat.opacity = 0; m.fx.light.intensity = 0; m.fx.coil.material.emissiveIntensity = 0.4; m.fx.dome.visible = true;
  let score;
  if (depth < 0.95) score = clamp(depth) * 0.6;
  else if (depth <= 1.08) score = 1;
  else score = clamp(1 - (depth - 1.08) * 2.8);
  if (burnt) score = Math.min(score, 0.35);
  const note = burnt ? "The plasma ate through the resist. Thicker film or a better hard bake helps!" :
    depth < 0.95 ? "Under-etched: some oxide is still in the windows." : depth > 1.08 ? "Over-etched: the plasma dug into the silicon." : "Clean cut, stopped right at the endpoint!";
  const res = finish(G, score, { depth, resist }, note);
  await outro(G, res); UI.closePanel();
  return res;
}

// ---------------- 10. STRIP ----------------
export async function strip(G) {
  const { W } = G, w = W.wafer, m = W.machines[6];
  if (G.auto) return autoRun(G, "strip");
  await W.focusMachine(6, { dist: 1.25, height: 1.0 }); // same angle as the etcher: keeps the light's reflection off the wafer
  m.fx.dome.visible = false; // the glass dome's reflections washed out the wafer in close-up
  UI.say(LINES.strip, { pose: "happy", termHtml: term("Ashing", "灰化", "huīhuà") });
  UI.panel(`${head("ic_layers2", "Strip", "去光阻", "qù guāngzǔ")}${UI.timer("ts")}
    <div class="row"><div class="grow"><div class="big" id="cov">0%</div><div class="muted">resist removed · aim for 97%+</div></div>
    <div class="grow muted">Swipe all over the wafer to burn the resist away and reveal your pattern.</div></div>
    <div class="state warn" id="sStrip">👆 Swipe over the purple resist</div>`);
  UI.hand("swipe", () => waferAt(W));
  const mg = w.mask.getContext("2d"), SZ = w.SZ, K = SZ / 768;
  const small = document.createElement("canvas"); small.width = small.height = 64;
  const sg = small.getContext("2d", { willReadFrequently: true });
  let down = false, t = 0, cover = 0, last = null;
  const T = 10;
  const paint = (e) => {
    const h = W.pickWafer(e.clientX, e.clientY);
    if (!h || !h.uv) { last = null; return; }
    const x = h.uv.x * SZ, y = (1 - h.uv.y) * SZ;
    mg.fillStyle = "#000"; mg.strokeStyle = "#000"; mg.lineCap = "round"; mg.lineWidth = 120 * K;
    if (last) { mg.beginPath(); mg.moveTo(last.x, last.y); mg.lineTo(x, y); mg.stroke(); }
    mg.beginPath(); mg.arc(x, y, 60 * K, 0, Math.PI * 2); mg.fill();
    w.markDirty();
    last = { x, y };
    W.particles.burst(h.point, { count: 4, color: 0xff9a5a, speed: 0.3, up: 0.6, life: 0.5, gravity: 0.3 });
    // a faint warm glow only, so the magenta resist and the pattern stay easy to read while it burns
    m.fx.plasmaMat.opacity = 0.07; m.fx.light.intensity = 0.35;
    if (Math.random() < 0.15) Sfx.sizzle(0.25);
  };
  const pd = (e) => { down = true; last = null; UI.hand(null); paint(e); }, pm = (e) => { if (down) paint(e); }, pu = () => { down = false; last = null; };
  W.canvas.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu);
  const measure = () => {
    // fraction of the wafer area that has been cleared, sampled on a grid (always 0–100%)
    // downscale to 64×64 first: reading back a tiny canvas is far cheaper than the full mask
    sg.clearRect(0, 0, 64, 64); sg.drawImage(w.mask, 0, 0, 64, 64);
    const data = sg.getImageData(0, 0, 64, 64).data;
    let tot = 0, clr = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (Math.hypot(x + 0.5 - 32, y + 0.5 - 32) > 30.8) continue;
      tot++; if (data[(y * 64 + x) * 4 + 3] > 128) clr++;
    }
    return clamp(clr / Math.max(1, tot));
  };
  let frame = 0;
  await frames(W, (dt) => {
    t += dt; frame++;
    if (frame % 10 === 0) {
      cover = measure(); w.s.strip = cover; document.getElementById("cov").textContent = Math.round(cover * 100) + "%";
      UI.state("sStrip", cover >= 0.9 ? "ok" : "warn", cover >= 0.9 ? `Almost clean! ${Math.round(cover * 100)}% · find the last purple spots` : "👆 Swipe over the purple resist");
    }
    if (!down) { m.fx.plasmaMat.opacity = Math.max(0, m.fx.plasmaMat.opacity - dt); m.fx.light.intensity = m.fx.plasmaMat.opacity * 7; }
    UI.setTimer("ts", 1 - t / T);
    return t >= T || cover >= 0.985;
  });
  W.canvas.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu);
  cover = measure();
  m.fx.plasmaMat.opacity = 0; m.fx.light.intensity = 0; m.fx.dome.visible = true;
  // the last bits burn off on their own, revealing the finished layer
  w.s.resist = 0; w.s.strip = 1; w.redraw();
  Sfx.chime();
  W.particles.burst(m.slotW.clone().add(new THREE.Vector3(0, 0.1, 0)), { count: 60, color: 0xfff1b0, speed: 1, up: 1.2, life: 1 });
  const score = clamp((cover - 0.5) / 0.47);
  const res = finish(G, score, { cover }, cover >= 0.97 ? "All resist gone. Look at that pattern shine!" : `Only ${Math.round(cover * 100)}% stripped: leftover resist means defects.`);
  await outro(G, res); UI.closePanel();
  return res;
}
