// DOM helpers: Hacimi's speech bubble, bottom panel, toasts, modals, tracker, machine tags.
import { STEPS, MACHINES } from "./data.js";
import { Sfx } from "./audio.js";

const $ = (s) => document.querySelector(s);
export const term = (en, zh, py) => `<span class="term">${en} · <span class="zh">${zh}</span> <span class="py">${py}</span></span>`;

export const UI = {
  typing: null,

  say(text, { pose = "wave", termHtml = "", quiet = false } = {}) {
    const b = $("#bubble");
    b.style.display = "flex";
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
  hush() { $("#bubble").style.display = "none"; },
  placeBubble() {
    const p = $("#panel");
    const h = p.classList.contains("show") ? p.getBoundingClientRect().height : 0;
    $("#bubble").style.bottom = `${h + 10}px`;
  },

  panel(html) {
    const p = $("#panel");
    p.innerHTML = html;
    p.classList.add("show");
    requestAnimationFrame(() => this.placeBubble());
    return p;
  },
  closePanel() { $("#panel").classList.remove("show"); setTimeout(() => this.placeBubble(), 50); },

  toast(big, small = "", color = "#ffd27a") {
    const t = $("#toast");
    t.querySelector(".g").textContent = big; t.querySelector(".g").style.color = color;
    t.querySelector(".s").textContent = small; t.querySelector(".s").style.display = small ? "inline-block" : "none";
    t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove("show"), 1500);
  },

  modal(html) {
    this.hush();
    const m = $("#modal");
    m.innerHTML = `<div class="card">${html}</div>`;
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
  },
  updateTags(show) {
    if (!this.tagEls) return;
    this.tagEls.forEach((el, i) => {
      const m = this.world.machines[i];
      const p = m.slotW.clone(); p.y += m.kind === "scan" ? 2.9 : 1.0;
      const s = this.world.screenOf(p);
      el.style.left = s.x + "px"; el.style.top = s.y + "px";
      el.style.opacity = show && !s.behind ? 1 : 0;
    });
  },

  // reusable widgets
  meter(id, { zone = null, hot = null, label = "" } = {}) {
    const z = zone ? `<div class="zone" style="left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%"></div>` : "";
    const h = hot ? `<div class="zone hot" style="left:${hot[0] * 100}%;width:${(hot[1] - hot[0]) * 100}%"></div>` : "";
    return `<div class="meter" id="${id}"><div class="fill" style="width:0%"></div>${h}${z}<div class="needle" style="left:0%"></div><div class="lbl">${label}</div></div>`;
  },
  setMeter(id, v, { fill = false, label = null } = {}) {
    const m = document.getElementById(id); if (!m) return;
    const x = Math.max(0, Math.min(1, v)) * 100;
    m.querySelector(".needle").style.left = x + "%";
    m.querySelector(".fill").style.width = fill ? x + "%" : "0%";
    if (label != null) m.querySelector(".lbl").textContent = label;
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
