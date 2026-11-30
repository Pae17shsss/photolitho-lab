// DOM helpers: Hacimi's speech bubble, bottom panel, toasts, modals, tracker, machine tags.
import { STEPS, MACHINES } from "./data.js";
import { drawXS, drawZoom, stateOf, NOTES, LIVE } from "./xs.js";
import { Sfx } from "./audio.js";

const $ = (s) => document.querySelector(s);
export const isLand = () => matchMedia("(orientation: landscape) and (min-width: 640px)").matches;
export const term = (en, zh, py) => `<span class="term">${en} · <span class="zh">${zh}</span> <span class="py">${py}</span></span>`;

const ACTS = {
  clean: "👆 SWIPE the dust away", coat: "👆 TAP, then HOLD to spin", soft: "⏱ TAP LIFT in the green",
  align: "✋ DRAG the box, then LOCK", expose: "⏱ TAP in the green, then DRAG", peb: "⏱ TAP LIFT in the green",
  develop: "⏱ TAP RINSE in the green", hard: "⏱ TAP LIFT in the green", etch: "✊ HOLD, then STOP at endpoint", strip: "👆 SWIPE to burn it off",
};

export const UI = {
  typing: null,

  say(text, { pose = "wave", termHtml = "", quiet = false } = {}) {
    const b = $("#bubble");
    b.style.display = "flex";
    requestAnimationFrame(() => this.placeBubble());
    $("#hacimiImg").src = `assets/hacimi_${pose}.png`;
    $("#sayTerm").innerHTML = termHtml;
    const el = $("#sayText");
    clearInterval(this.typing);
    el.textContent = "";
    if (!quiet) Sfx.meow();
    let i = 0;
    return new Promise((res) => {
      this.typing = setInterval(() => {
        i += 2;
        el.textContent = text.slice(0, i);
        if (i % 6 === 0) Sfx.tone(900 + Math.random() * 300, 0.03, "sine", 0.04);
        if (i >= text.length) { clearInterval(this.typing); el.textContent = text; res(); }
      }, 22);
    });
  },
  hush() { $("#bubble").style.display = "none"; this.placeBubble(); },
  // portrait: bubble sits above the bottom panel. landscape: bubble = left dock, panel = right dock,
  // and the 3D camera is told how much of the screen they cover so the wafer stays visible in the middle.
  placeBubble() {
    const p = $("#panel"), b = $("#bubble"), shown = p.classList.contains("show"), bub = b.style.display !== "none" && b.style.display !== "";
    const W = this.world;
    if (isLand()) {
      b.style.bottom = "";
      if (W) {
        const tb = $("#topbar"), top = tb.style.display === "flex" ? tb.getBoundingClientRect().bottom + 6 : 0;
        W.safe.l = bub ? b.getBoundingClientRect().width + 24 : 0;
        W.safe.r = shown ? p.getBoundingClientRect().width + 24 : 0;
        W.safe.t = top; W.safe.b = 0;
      }
      const st = $("#stitle");
      if (st && st.classList.contains("show") && W) {
        st.style.left = `calc(50% + ${((W.safe.l - W.safe.r) / 2).toFixed(0)}px)`;
        st.style.top = (W.safe.t || 56) + "px";
        W.safe.t = st.offsetTop + st.offsetHeight + 6;
      }
    } else {
      const h = shown ? p.getBoundingClientRect().height : 0;
      b.style.bottom = `${h + 10}px`;
      if (W) W.safe.l = W.safe.r = W.safe.t = W.safe.b = 0;
      const st = $("#stitle"), tb = $("#topbar");
      if (st) { st.style.left = "50%"; st.style.top = (tb.style.display === "flex" ? tb.getBoundingClientRect().bottom + 6 : 56) + "px"; }
    }
  },

  panel(html) {
    const p = $("#panel");
    p.innerHTML = html;
    p.classList.add("show");
    requestAnimationFrame(() => this.placeBubble());
    return p;
  },
  closePanel() { this.hand(null); $("#panel").classList.remove("show"); this.placeBubble(); setTimeout(() => this.placeBubble(), 50); },

  // ---- step indicators ----
  // gesture hint: kind = "tap" | "press" | "swipe" | "dragxy" | "dragv"; at = element or {x,y}
  hand(kind, at) {
    let h = $("#hand");
    clearTimeout(this._ht);
    if (!kind) { this._hTok = null; if (h) h.className = ""; return; }
    if (!h) { h = document.createElement("div"); h.id = "hand"; h.innerHTML = `<div class="paw">👆</div><div class="lb"></div>`; document.body.appendChild(h); }
    const LB = { tap: "TAP", press: "HOLD", swipe: "SWIPE", dragxy: "DRAG", dragv: "DRAG ↕" };
    // follows its target every frame (panels slide in, the camera re-centres), at = element | {x,y} | () => {x,y}
    const pos = () => {
      if (at instanceof Element) { const r = at.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.55 }; }
      return typeof at === "function" ? at() : at;
    };
    const tok = (this._hTok = {});
    const follow = () => {
      if (this._hTok !== tok) return;
      const p = pos(); h.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      requestAnimationFrame(follow);
    };
    this._ht = setTimeout(() => {
      h.querySelector(".lb").textContent = LB[kind] || "";
      h.className = "show " + kind;
      follow();
    }, 300);
  },
  // persistent process title (top centre of the free area) for the step being played; i = null hides it
  stepTitle(i) {
    let el = $("#stitle");
    if (!el) { el = document.createElement("div"); el.id = "stitle"; document.body.appendChild(el); }
    if (i == null) { el.classList.remove("show"); this.placeBubble(); return; }
    const s = STEPS[i], m = MACHINES[s.machine];
    el.innerHTML = `<div class="n">STEP ${i + 1} / ${STEPS.length}</div>
      <div class="t"><img src="assets/${s.ic}.png" alt=""><span>${s.name}</span></div>
      <div class="z"><span class="zh">${s.zh}</span> <span class="py">${s.py}</span><span class="m"> · ${m.name} <span class="zh">${m.zh}</span></span></div>
      <div class="a">${ACTS[s.k] || ""}</div>`;
    el.classList.remove("show", "pop"); void el.offsetWidth; el.classList.add("show", "pop");
    requestAnimationFrame(() => this.placeBubble());
  },
  // live inspector (left dock): zoomed top view + side view, redrawn ~10×/s while a step runs
  insp(world, key) {
    let el = $("#insp");
    clearInterval(this._it);
    if (!world) { if (el) el.classList.remove("show"); return; }
    if (!el) {
      el = document.createElement("div"); el.id = "insp";
      el.innerHTML = `<div class="hd"><b>● LIVE</b> · <span class="zh">即時觀察</span> <span class="py">jíshí guānchá</span></div>
        <div class="cv2"><div class="zw"><canvas id="iz" width="200" height="200"></canvas><span>TOP · <b class="zh">俯視</b> <em class="py">fǔshì</em></span></div>
        <div class="xw"><canvas id="ix" width="340" height="170"></canvas><span>SIDE · <b class="zh">剖面</b> <em class="py">pōumiàn</em></span></div></div>
        <div class="now" id="inow"></div>`;
      document.body.appendChild(el);
    }
    $("#inow").textContent = "▸ " + (LIVE[key] || "");
    el.classList.add("show");
    const iz = $("#iz"), ix = $("#ix"), w = world.wafer;
    const tick = () => { drawZoom(iz, w); drawXS(ix, stateOf(w)); };
    tick(); this._it = setInterval(tick, 100);
  },
  // result card after each step: before → after (zoom + side view) and what changed
  stepResult({ i, res, before, after, auto = 9 }) {
    const s = STEPS[i], nx = STEPS[i + 1];
    const col = { PERFECT: "#ffd27a", GREAT: "#7ef0b4", OK: "#bfd6ff", MISS: "#ff8a73" }[res.grade] || "#fff";
    const p = this.panel(`<h3><img src="assets/${s.ic}.png" alt=""> Result · ${s.name} · <span class="zh">${s.zh}</span> <span class="py">${s.py}</span></h3>
      <div class="rg"><span class="g" style="color:${col}">${res.grade}</span><div class="bar"><i style="width:${Math.round(res.score * 100)}%"></i></div><span class="pc">${Math.round(res.score * 100)}%</span></div>
      <div class="ba">
        <div><div class="xl">BEFORE</div><div class="zimg" style="background-image:url(${before.img})"></div><canvas class="xsc" id="xb" width="300" height="140"></canvas></div>
        <div class="ar">➜</div>
        <div><div class="xl af">AFTER</div><div class="zimg" style="background-image:url(${after.img})"></div><canvas class="xsc" id="xa" width="300" height="140"></canvas></div>
      </div>
      <div class="note"><b>What changed:</b> ${NOTES[i + 1]}</div>
      <button class="btn go wide" id="bNext"><span class="l">${nx ? `Next: ${nx.name} · ${nx.zh} ▶` : "See the report ▶"}</span></button>`);
    drawXS(p.querySelector("#xb"), before.st); drawXS(p.querySelector("#xa"), after.st);
    const btn = p.querySelector("#bNext");
    return new Promise((res2) => {
      let done = false, t0 = performance.now();
      const go = () => { if (done) return; done = true; Sfx.click(); removeEventListener("keydown", kd); this.closePanel(); res2(); };
      const kd = (e) => { if (e.code === "Space" || e.code === "Enter") go(); };
      btn.addEventListener("pointerdown", go); addEventListener("keydown", kd);
      const tick = () => { if (done) return; const k = (performance.now() - t0) / (auto * 1000); this.btnState(btn, "go", null, k); if (k >= 1) go(); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  },
  // big "STEP n/10" banner with the action to perform
  banner(i) {
    const s = STEPS[i]; if (!s) return;
    let b = $("#banner");
    if (!b) { b = document.createElement("div"); b.id = "banner"; document.body.appendChild(b); }
    b.innerHTML = `<div class="n">STEP ${i + 1}/${STEPS.length}</div><div class="t"><img src="assets/${s.ic}.png" alt=""> ${s.name} · <span class="zh">${s.zh}</span> <span class="py">${s.py}</span></div><div class="a">${ACTS[s.k] || ""}</div>`;
    b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
    clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove("show"), 2300);
  },
  // set a button's look + label (only touches the DOM when something changed)
  btnState(btn, cls = "", label = null, prog = null) {
    if (!btn) return;
    if (label != null && this.world && (cls === "go" || cls === "warn")) this.world.hacimi.react(cls);
    if (btn._base == null) btn._base = btn.className.replace(/\b(cue|go|warn|dim|held)\b/g, "").replace(/\s+/g, " ").trim();
    const key = cls + "|" + label;
    if (btn._key !== key) {
      btn._key = key;
      btn.className = btn._base + (cls ? " " + cls : "") + (btn.classList.contains("held") ? " held" : "");
      if (label != null) { const l = btn.querySelector(".l"); if (l) l.textContent = label; else btn.textContent = label; }
    }
    if (prog != null) {
      let p = btn.querySelector(".prog");
      if (!p) { p = document.createElement("i"); p.className = "prog"; btn.appendChild(p); }
      const w = Math.round(Math.max(0, Math.min(1, prog)) * 100);
      if (p._w !== w) { p._w = w; p.style.width = w + "%"; }
    }
  },
  state(id, cls, text) {
    const el = document.getElementById(id); if (!el) return;
    const key = cls + "|" + text; if (el._key === key) return; el._key = key;
    el.className = "state " + cls; el.textContent = text;
  },

  toast(big, small = "", color = "#ffd27a") {
    const t = $("#toast");
    t.querySelector(".g").textContent = big; t.querySelector(".g").style.color = color;
    t.querySelector(".s").textContent = small; t.querySelector(".s").style.display = small ? "inline-block" : "none";
    t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove("show"), 1500);
  },

  modal(html, { wide = false } = {}) {
    this.hush();
    const m = $("#modal");
    m.innerHTML = `<div class="card${wide ? " wide" : ""}">${html}</div>`;
    m.classList.add("show");
    return m.querySelector(".card");
  },
  closeModal() { $("#modal").classList.remove("show"); },

  money(v) {
    $("#moneychip").style.display = "flex";
    const el = $("#money"), from = +el.dataset.v || 0, t0 = performance.now();
    el.dataset.v = v;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 700);
      el.textContent = Math.round(from + (v - from) * k).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  tracker(cur, results = []) {
    const tr = $("#tracker");
    if (!tr.children.length) tr.innerHTML = STEPS.map((s) => `<div class="tk" title="${s.name}"><img src="assets/${s.ic}.png" alt=""></div>`).join("");
    [...tr.children].forEach((d, i) => {
      d.className = "tk" + (i === cur ? " on" : i < cur ? " done" : "");
      d.querySelector(".st")?.remove();
      if (results[i]) { const s = document.createElement("span"); s.className = "st"; s.textContent = results[i].grade[0]; d.appendChild(s); }
    });
  },
  topbar(show, html = "") {
    $("#topbar").style.display = show ? "flex" : "none";
    if (html) $("#orderchip").innerHTML = html;
  },

  // floating labels above machines (overview only)
  initTags(world) {
    const box = $("#tags");
    box.innerHTML = MACHINES.map((m) => `<div class="tag">${m.name} <span class="zh">${m.zh}</span></div>`).join("");
    this.tagEls = [...box.children];
    this.world = world;
    addEventListener("resize", () => setTimeout(() => this.placeBubble(), 60));
  },
  updateTags(show) {
    if (!this.tagEls) return;
    if (!show) { if (this._tagsOn !== false) { this.tagEls.forEach((el) => (el.style.opacity = 0)); this._tagsOn = false; } return; }
    this._tagsOn = true;
    const P = this._tp || (this._tp = this.world.wafer.group.position.clone());
    this.tagEls.forEach((el, i) => {
      const m = this.world.machines[i];
      P.copy(m.slotW); P.y += m.kind === "scan" ? 2.9 : 1.0;
      const s = this.world.screenOf(P);
      el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`;
      el.style.opacity = !s.behind ? 1 : 0;
    });
  },

  // reusable widgets
  meter(id, { zone = null, hot = null, label = "" } = {}) {
    const z = zone ? `<div class="zone" style="left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%"></div>` : "";
    const h = hot ? `<div class="zone hot" style="left:${hot[0] * 100}%;width:${(hot[1] - hot[0]) * 100}%"></div>` : "";
    const zd = zone ? ` data-z0="${zone[0]}" data-z1="${zone[1]}"` : "";
    return `<div class="meter" id="${id}"${zd}><div class="fill" style="width:0%"></div>${h}${z}<div class="needle" style="left:0%"></div><div class="lbl">${label}</div></div>`;
  },
  setMeter(id, v, { fill = false, label = null } = {}) {
    const m = document.getElementById(id); if (!m) return;
    if (!m._n) m._n = { needle: m.querySelector(".needle"), fill: m.querySelector(".fill"), lbl: m.querySelector(".lbl") };
    const k = Math.max(0, Math.min(1, v)), x = (k * 100).toFixed(1);
    if (m._x !== x) { m._x = x; m._n.needle.style.left = x + "%"; m._n.fill.style.width = fill ? x + "%" : "0%"; }
    if (label != null && m._l !== label) { m._l = label; m._n.lbl.textContent = label; }
    if (m.dataset.z0) { const inZ = k >= +m.dataset.z0 && k <= +m.dataset.z1; if (m._in !== inZ) { m._in = inZ; m.classList.toggle("in", inZ); } }
  },
  ring(id) {
    return `<svg class="ring" id="${id}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" stroke="rgba(255,255,255,.12)" stroke-width="7" fill="none"/><circle class="arc" cx="32" cy="32" r="27" stroke="#3cc98a" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="169.6" stroke-dashoffset="169.6" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">0%</text></svg>`;
  },
  setRing(id, v) {
    const r = document.getElementById(id); if (!r) return;
    const k = Math.max(0, Math.min(1, v));
    r.querySelector(".arc").setAttribute("stroke-dashoffset", (169.6 * (1 - k)).toFixed(1));
    r.querySelector("text").textContent = Math.round(k * 100) + "%";
  },
  timer(id) { return `<div class="timer" id="${id}"><i></i></div>`; },
  setTimer(id, v) { const t = document.getElementById(id); if (t) t.firstChild.style.width = Math.max(0, v) * 100 + "%"; },
};
