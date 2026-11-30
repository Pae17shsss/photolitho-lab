// Wafer album: compare the wafer before and after processing.
// Top view (drag-to-compare slider, whole wafer or one chip) + side view (cross-section) + step film strip.
import { STEPS } from "./data.js";
import { Sfx } from "./audio.js";
import { drawXS, NOTES, COL } from "./xs.js";

const KEY = "waferRush.album";
const $ = (s, r = document) => r.querySelector(s);

// index 0 = raw wafer, index i (1..10) = after STEPS[i-1]
const STAGES = [{ name: "Raw wafer", zh: "原始晶圓", py: "yuánshǐ jīngyuán", ic: "ic_layers2" }, ...STEPS];


export function saveAlbum(a) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); }
  catch (e) { // storage full: keep just the first and last picture
    try { const s = a.snaps; localStorage.setItem(KEY, JSON.stringify({ ...a, snaps: s.map((x, i) => (i === 0 || i === s.length - 1 ? x : null)) })); } catch (_) {}
  }
}
export function loadAlbum() {
  try { const a = JSON.parse(localStorage.getItem(KEY)); return a && a.snaps && a.snaps.length ? a : null; } catch (e) { return null; }
}

function legendHtml() {
  const it = (c, en, zh, py) => `<span><i style="background:${c}"></i>${en} <b class="zh">${zh}</b> <em class="py">${py}</em></span>`;
  return `<div class="legend">${it(COL.si, "Si", "矽", "xì")}${it(COL.ox, "SiO₂", "氧化層", "yǎnghuàcéng")}${it(COL.rs, "Resist", "光阻", "guāngzǔ")}${it(COL.ex, "Exposed", "曝光區", "pùguāngqū")}${it(COL.pr, "Primer", "增黏劑", "zēngniánjì")}</div>`;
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
    if (album.states) { drawXS($("#xsA", el), album.states[a]); drawXS($("#xsB", el), album.states[b]); }
    else $("#xsA", el).closest(".xs2").style.display = "none";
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
