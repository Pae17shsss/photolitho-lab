// Wafer album: compare the wafer before and after processing.
// Top view (drag-to-compare slider, whole wafer or one chip) + side view (cross-section) + step film strip.
import { STEPS } from "./data.js";
import { Sfx } from "./audio.js";

const KEY = "waferRush.album";
const $ = (s, r = document) => r.querySelector(s);

// index 0 = raw wafer, index i (1..10) = after STEPS[i-1]
const STAGES = [{ name: "Raw wafer", zh: "原始晶圓", py: "yuánshǐ jīngyuán", ic: "ic_layers2" }, ...STEPS];
const NOTES = [
  "Raw wafer: silicon covered by a thin oxide film (SiO₂), plus some dust from the air.",
  "Clean: the DI-water spray washed every particle away. Nothing else changes.",
  "Coat: HMDS primer, then a purple photoresist film spun evenly over the whole wafer.",
  "Soft bake: the solvent is baked out. Same colour, but the wet shine is gone and the film is firm.",
  "Align: nothing changes on the wafer. The mask is lined up over the previous layer.",
  "Expose: light through the mask writes a hidden (latent) image in the resist.",
  "Post-exposure bake: heat lets the acid react, so the latent image gets sharper.",
  "Develop: the exposed resist dissolves. Windows open down to the oxide.",
  "Hard bake: the remaining resist is baked tough so it survives the plasma.",
  "Etch: plasma removes the oxide inside the windows. The resist protects everything else.",
  "Strip: the resist is burned away. Only the patterned oxide is left. One layer done!",
];

export function saveAlbum(a) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); }
  catch (e) { // storage full: keep just the first and last picture
    try { const s = a.snaps; localStorage.setItem(KEY, JSON.stringify({ ...a, snaps: s.map((x, i) => (i === 0 || i === s.length - 1 ? x : null)) })); } catch (_) {}
  }
}
export function loadAlbum() {
  try { const a = JSON.parse(localStorage.getItem(KEY)); return a && a.snaps && a.snaps.length ? a : null; } catch (e) { return null; }
}

// ---------- side view ----------
function drawXS(cv, k, m = {}) {
  const g = cv.getContext("2d"), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#14161c"; g.fillRect(0, 0, W, H);
  const siY = H * 0.72, oxT = H * 0.13, oxY = siY - oxT;
  const thick = Math.max(0.6, Math.min(1.6, m.thick || 1)), rT = H * 0.17 * thick, rY = oxY - rT;
  const ratio = m.ratio != null ? m.ratio : 1, depth = m.depth != null ? m.depth : 1;
  const xs = [0.2, 0.5, 0.8].map((f) => W * f), w0 = W * 0.1, wOpen = w0 * Math.max(0.4, Math.min(1.6, ratio));
  const blur = m.focus != null ? Math.max(0, 1 - m.focus) : 0;
  // silicon
  g.fillStyle = "#8d96a8"; g.fillRect(0, siY, W, H - siY);
  g.fillStyle = "rgba(255,255,255,.08)"; for (let x = 6; x < W; x += 14) g.fillRect(x, siY + 6, 6, 2);
  // oxide
  g.fillStyle = "#6c5fd0"; g.fillRect(0, oxY, W, oxT);
  if (k >= 9) { // etched windows
    xs.forEach((x) => {
      const d = Math.min(depth, 1) * oxT, over = depth > 1.08 ? (depth - 1) * H * 0.35 : 0;
      g.fillStyle = "#14161c"; g.fillRect(x - wOpen / 2, oxY, wOpen, d);
      if (over) g.fillRect(x - wOpen / 2, siY, wOpen, over);
    });
  }
  // dust
  if (k === 0) [0.12, 0.37, 0.63, 0.9].forEach((f, i) => { g.fillStyle = "#2a2520"; g.beginPath(); g.arc(W * f, oxY - 5 - (i % 2) * 2, 5 + (i % 2) * 2, 0, Math.PI * 2); g.fill(); });
  // primer + resist
  if (k >= 2 && k <= 9) {
    g.fillStyle = "#5fdc9a"; g.fillRect(0, oxY - 2, W, 2);
    g.fillStyle = k >= 8 ? "#8e45b8" : "#b46ad8"; g.fillRect(0, rY, W, rT - 2);
    if (k === 2) { const gr = g.createLinearGradient(0, rY, 0, rY + 8); gr.addColorStop(0, "rgba(255,255,255,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, rY, W, 8); }
    if (k >= 8) { g.strokeStyle = "#5d2a7c"; g.lineWidth = 2; g.strokeRect(1, rY + 1, W - 2, rT - 4); }
    // latent image
    if (k >= 5 && k < 7) xs.forEach((x) => {
      const a = k === 6 ? 0.95 : 0.6, h = blur * 6;
      if (h > 0.5) { g.fillStyle = `rgba(255,214,120,${a * 0.35})`; g.fillRect(x - w0 / 2 - h, rY, w0 + h * 2, rT - 2); }
      g.fillStyle = `rgba(255,214,120,${a})`; g.fillRect(x - w0 / 2, rY, w0, rT - 2);
      if (k === 6) { g.fillStyle = "rgba(255,255,255,.5)"; for (let j = 0; j < 5; j++) g.fillRect(x - w0 / 2 + 2 + j * (w0 - 4) / 5, rY + 3 + (j % 2) * 5, 2, 2); }
    });
    // developed windows
    if (k >= 7) xs.forEach((x) => { g.fillStyle = "#14161c"; g.fillRect(x - wOpen / 2, rY - 1, wOpen, rT + 1); });
  }
  // mask + light
  if (k === 4 || k === 5) {
    const off = m.overlay != null && m.tol ? Math.max(-8, Math.min(8, (m.overlay / m.tol) * 3)) : 0;
    g.fillStyle = "rgba(180,220,255,.35)"; g.fillRect(0, 6, W, 12);
    g.fillStyle = "#2c2f38"; g.fillRect(0, 16, W, 5);
    xs.forEach((x) => { g.fillStyle = "#14161c"; g.fillRect(x - w0 / 2 + off, 16, w0, 5); });
    if (k === 5) xs.forEach((x) => {
      const gr = g.createLinearGradient(0, 21, 0, rY); gr.addColorStop(0, "rgba(190,150,255,.85)"); gr.addColorStop(1, "rgba(190,150,255,.15)");
      g.fillStyle = gr; g.fillRect(x - w0 / 2 + off, 21, w0, rY - 21);
    });
  }
  if (k === 9 || k === 10) { // plasma ions / clean finish sparkle
    if (k === 9) { g.fillStyle = "rgba(140,200,255,.8)"; for (let i = 0; i < 18; i++) g.fillRect((i * 37) % W, 8 + ((i * 13) % 20), 2, 7); }
  }
}

function legendHtml() {
  const it = (c, en, zh, py) => `<span><i style="background:${c}"></i>${en} <b class="zh">${zh}</b> <em class="py">${py}</em></span>`;
  return `<div class="legend">${it("#8d96a8", "Si", "矽", "xì")}${it("#6c5fd0", "SiO₂", "氧化層", "yǎnghuàcéng")}${it("#b46ad8", "Resist", "光阻", "guāngzǔ")}${it("#ffd678", "Exposed", "曝光區", "pùguāngqū")}${it("#5fdc9a", "Primer", "增黏劑", "zēngniánjì")}</div>`;
}

// ---------- the overlay ----------
export function openAlbum(album, { live = false } = {}) {
  if (!album || !album.snaps) return;
  Sfx.click();
  const snaps = album.snaps, last = (() => { for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i]) return i; return 0; })();
  let el = $("#album");
  if (!el) { el = document.createElement("div"); el.id = "album"; document.body.appendChild(el); }
  const nm = (i) => `${STAGES[i].name} · <span class="zh">${STAGES[i].zh}</span>`;
  el.innerHTML = `<div class="card">
    <div class="k"><b>■</b> BEFORE / AFTER · <span class="zh">前後對比</span> <span class="py">qiánhòu duìbǐ</span></div>
    <h2>What did the process change?</h2>
    <div class="muted">${album.chip || ""}${album.target ? ` · target ${album.target} nm` : ""}${live ? " · so far" : ""}</div>
    <div class="cols"><div>
    <div class="seg"><button data-v="wafer" class="on">Whole wafer · <span class="zh">晶圓</span> <span class="py">jīngyuán</span></button><button data-v="die">Zoom one chip · <span class="zh">晶粒</span> <span class="py">jīnglì</span></button></div>
    <div class="cmp" id="cmp"><div class="ly"><img id="imA" alt="before"></div><div class="ly clipB" id="clipB"><img id="imB" alt="after"></div>
      <div class="bar" id="cbar"><i>◀ ▶</i></div><span class="lb a" id="lbA"></span><span class="lb b" id="lbB"></span></div>
    <div class="muted" style="text-align:center;margin:4px 0 8px">Drag the white handle to compare · <span class="zh">拖動比較</span> <span class="py">tuōdòng bǐjiào</span></div>
    </div><div>
    <div class="note" id="anote"></div>
    <div class="k" style="margin-top:10px">SIDE VIEW · <span class="zh">剖面圖</span> <span class="py">pōumiàntú</span></div>
    <div class="xs2"><div><div class="xl" id="xlA"></div><canvas id="xsA" width="320" height="130"></canvas></div><div><div class="xl" id="xlB"></div><canvas id="xsB" width="320" height="130"></canvas></div></div>
    ${legendHtml()}
    <div class="k" style="margin-top:10px">TAP A STEP TO SEE WHAT IT CHANGED</div>
    <div class="film" id="film">${snaps.map((s, i) => s ? `<button data-i="${i}"><img src="${s}" alt=""><span>${i === 0 ? "Raw" : i}<br><b class="zh">${STAGES[i].zh}</b></span></button>` : "").join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn ghost grow" id="aFull">Raw → ${last === 10 ? "Finished" : "Now"}</button><button class="btn indigo grow" id="aClose">Close ✕</button></div>
    </div></div>
  </div>`;
  el.classList.add("show");
  const cmp = $("#cmp", el), clipB = $("#clipB", el), bar = $("#cbar", el);
  let A = 0, B = last, split = 0.5;
  const setSplit = (v) => { split = Math.max(0, Math.min(1, v)); clipB.style.clipPath = `inset(0 0 0 ${split * 100}%)`; bar.style.left = split * 100 + "%"; };
  const show = (a, b) => {
    A = a; B = b;
    $("#imA", el).src = snaps[a]; $("#imB", el).src = snaps[b];
    $("#lbA", el).innerHTML = "BEFORE<br>" + nm(a); $("#lbB", el).innerHTML = "AFTER<br>" + nm(b);
    $("#xlA", el).innerHTML = "Before · " + nm(a); $("#xlB", el).innerHTML = "After · " + nm(b);
    drawXS($("#xsA", el), a, album.metrics); drawXS($("#xsB", el), b, album.metrics);
    $("#anote", el).innerHTML = b - a === 1 ? `<b>Step ${b}:</b> ${NOTES[b]}` : `<b>${nm(a)} → ${nm(b)}:</b> ${NOTES[b]}`;
    el.querySelectorAll("#film button").forEach((x) => x.classList.toggle("on", +x.dataset.i === b));
  };
  show(0, last); setSplit(0.5);
  // little sweep so the slider is obviously draggable
  const t0 = performance.now();
  const sweep = (now) => { const k = (now - t0) / 1400; if (k >= 1 || el._drag) { if (!el._drag) setSplit(0.5); return; } setSplit(0.5 + Math.sin(k * Math.PI * 2) * 0.35); requestAnimationFrame(sweep); };
  requestAnimationFrame(sweep);
  const move = (e) => { const r = cmp.getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width); };
  cmp.addEventListener("pointerdown", (e) => { el._drag = true; try { cmp.setPointerCapture(e.pointerId); } catch (_) {} move(e); Sfx.tap(); });
  cmp.addEventListener("pointermove", (e) => { if (el._drag) move(e); });
  cmp.addEventListener("pointerup", () => (el._drag = false));
  el.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => {
    Sfx.click();
    el.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === b));
    cmp.classList.toggle("die", b.dataset.v === "die");
  }));
  el.querySelectorAll("#film button").forEach((b) => (b.onclick = () => {
    Sfx.tap(); const i = +b.dataset.i;
    let a = i - 1; while (a > 0 && !snaps[a]) a--;
    if (i === 0) show(0, last); else show(Math.max(0, a), i);
  }));
  $("#aFull", el).onclick = () => { Sfx.click(); show(0, last); };
  $("#aClose", el).onclick = () => { Sfx.click(); el.classList.remove("show"); };
}
