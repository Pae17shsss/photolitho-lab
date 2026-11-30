// Game flow: title → order board → 10 stations → report → fab upgrades → next era.
import { World } from "./world.js";
import { UI, term } from "./ui.js";
import { Sfx } from "./audio.js";
import { STEPS, ORDERS, UPGRADES } from "./data.js";
import * as GM from "./games.js";
import { openAlbum, saveAlbum, loadAlbum } from "./album.js";
import { stateOf } from "./xs.js";

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const QS = new URLSearchParams(location.search);
const AUTO = QS.has("auto");
const TEST = QS.get("test"); // jump straight into one station (development only)
const KEY = "waferRush.v1";
const WEIGHTS = { clean: 0.1, coat: 0.1, soft: 0.07, align: 0.15, expose: 0.18, peb: 0.08, develop: 0.12, hard: 0.05, etch: 0.1, strip: 0.05 };

// ---------- save ----------
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.owned) return s; } catch (e) {}
  return { money: 0, owned: { light: "g", lens: "na35", trick: "k80" }, stars: {}, done: [], seenHelp: false };
}
let save = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

function tool() {
  const L = UPGRADES.light.find((x) => x.id === save.owned.light);
  const N = UPGRADES.lens.find((x) => x.id === save.owned.lens);
  const K = UPGRADES.trick.find((x) => x.id === save.owned.trick);
  const lambda = L.lambda, na = N.na, k1 = K.k1;
  return { lambda, na, k1, R: (k1 * lambda) / na, dof: lambda / (na * na), L, N, K };
}
const fmtR = (v) => (v >= 100 ? Math.round(v) : v.toFixed(1));
const canDo = (o, t = tool()) => t.R <= o.target * 1.02;

// ---------- boot ----------
const W = new World($("#gl"));
if (QS.has("hq")) W.noAdapt = true; // ?hq = keep full quality (no automatic step-down)
window.__W = window.__W || W;
UI.initTags(W);
let mode = "title";
W.onFrame = () => UI.updateTags(mode === "board" || mode === "title");
W.overview(0.01);
W.hacimi.goTo(new THREE_Vec(0, 0, 3.2)); W.hacimi.lookAt({ x: 0, y: 1, z: 12 }); W.hacimi.emote("wave", 4);
function THREE_Vec(x, y, z) { return W.wafer.group.position.clone().set(x, y, z); }

setTimeout(() => { $("#loading").style.opacity = 0; setTimeout(() => $("#loading").remove(), 500); }, 300);
showTitle();

$("#btnSound").addEventListener("click", () => {
  Sfx.init(); Sfx.setMuted(!Sfx.muted);
  $("#snd-w").style.display = Sfx.muted ? "none" : "";
  if (!Sfx.muted) Sfx.click();
});
$("#btnHome").addEventListener("click", () => {
  Sfx.init(); Sfx.click();
  if (mode === "run") {
    const c = UI.modal(`<div class="k"><b>■</b> PAUSED</div><h2>Leave this order?</h2><p class="muted">Your money and upgrades are saved. This wafer will be scrapped.</p>
      <div class="row"><button class="btn ghost grow" id="mStay">Keep working</button><button class="btn grow" id="mQuit">Leave</button></div>`);
    c.querySelector("#mStay").onclick = () => UI.closeModal();
    c.querySelector("#mQuit").onclick = () => location.reload();
  } else if (mode !== "title") showBoard();
});

function showTitle() {
  mode = "title";
  $("#title").style.display = "flex";
  $("#btnStart").onclick = async () => {
    Sfx.init(); Sfx.click(); Sfx.musicStart();
    goLandscape();
    $("#title").style.display = "none";
    UI.money(save.money);
    if (!save.seenHelp) { await howTo(); save.seenHelp = true; persist(); }
    showBoard();
  };
  $("#btnHow").onclick = () => { Sfx.init(); Sfx.click(); howTo(); };
}

// phones: go full screen and lock to landscape where the browser allows it (Android Chrome); iPhone shows the rotate hint
async function goLandscape() {
  if (!matchMedia("(pointer:coarse)").matches) return;
  try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch (e) {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape"); } catch (e) {}
}
$("#rotSkip") && ($("#rotSkip").onclick = () => document.body.classList.add("anyway"));
$("#rotGo") && ($("#rotGo").onclick = () => goLandscape());

function howTo() {
  return new Promise((res) => {
    const c = UI.modal(`<div class="k"><b>■</b> HOW TO PLAY</div><h2>You run a cleanroom <span class="zh">無塵室</span> <span class="py">wúchénshì</span></h2>
      <p class="muted">Customers order chips. You take one wafer through all ten photolithography steps, one machine at a time. Each step is a quick hands-on challenge: swipe, hold, tap, drag.</p>
      <div class="formula"><span>Smallest line you can print</span><span class="v">R = k₁ · λ / NA</span></div>
      <p class="muted">Good work earns money. Spend it on the three knobs: <b>shorter light λ</b>, a <b>wider lens NA</b>, and <b>smarter tricks k₁</b>. Smaller R unlocks the next era, from 1985 to High-NA EUV.</p>
      <p class="muted">Careful: a wider lens makes the focus band thinner. Physics always sends a bill.</p>
      <button class="btn wide" id="hOk">Got it, let's go!</button>`);
    c.querySelector("#hOk").onclick = () => { Sfx.click(); UI.closeModal(); res(); };
  });
}

// ---------- order board ----------
function toolHtml(t) {
  return `<div class="formula"><span>R = ${t.k1.toFixed(2)} × ${t.lambda} / ${t.na.toFixed(2)}</span><span class="v">${fmtR(t.R)} nm</span></div>`;
}
async function showBoard() {
  mode = "board";
  UI.closePanel(); UI.hush(); UI.topbar(false);
  W.overview(); W.hacimi.goTo(THREE_Vec(0, 0, 3.2)); W.hacimi.lookAt({ x: 0, y: 1, z: 12 });
  const t = tool();
  const items = ORDERS.map((o) => {
    const ok = canDo(o, t), st = save.stars[o.id] || 0;
    return `<div class="oitem ${ok ? "" : "locked"}" data-id="${o.id}">
      <div class="yr">${o.year}</div>
      <div class="t"><b>${o.chip}</b><br><span class="muted">${o.client} · half-pitch ≤ <b>${o.target} nm</b> · $${o.pay.toLocaleString()}</span>
      ${st ? `<div class="stars">${"★".repeat(st)}${"☆".repeat(3 - st)}</div>` : ""}</div>
      ${ok ? `<button class="btn" data-go="${o.id}" style="padding:9px 12px;font-size:14px">Go</button>` : `<span class="no" style="font-size:12px">${fmtR(t.R)} nm<br>too big</span>`}
    </div>`;
  }).join("");
  const c = UI.modal(`<div class="k"><b>■</b> ORDER BOARD · <span class="zh">訂單</span> <span class="py">dìngdān</span></div>
    <h2>Pick a customer order</h2>
    <div class="muted">Your fab today: ${t.L.name} · ${t.N.name} · ${t.K.name}</div>
    ${toolHtml(t)}
    <div class="olist">${items}</div>
    ${loadAlbum() ? `<button class="btn indigo wide" id="bAlbum" style="margin-bottom:10px">🔍 Last wafer: Before / After · <span class="zh" style="color:#ffd27a">前後對比</span></button>` : ""}
    <div class="row"><button class="btn amber grow" id="bShop">Upgrade the fab ⚙</button><button class="btn ghost" id="bHelp">?</button></div>`, { wide: true });
  const ba = c.querySelector("#bAlbum"); if (ba) ba.onclick = () => openAlbum(loadAlbum());
  c.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { Sfx.click(); runOrder(ORDERS[+b.dataset.go]); }));
  c.querySelectorAll(".oitem.locked").forEach((el) => (el.onclick = () => { Sfx.fail(); el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }));
  c.querySelector("#bShop").onclick = () => { Sfx.click(); showShop(); };
  c.querySelector("#bHelp").onclick = () => { Sfx.click(); howTo().then(showBoard); };
  if (AUTO && window.__autoGo != null) { const id = window.__autoGo; window.__autoGo = null; runOrder(ORDERS[id]); }
}

// ---------- shop ----------
function showShop() {
  mode = "shop";
  const t = tool();
  const lightIdx = UPGRADES.light.findIndex((x) => x.id === save.owned.light);
  const euv = save.owned.light === "euv";
  const lensList = UPGRADES.lens.filter((x) => (euv ? ["euv33", "na55"].includes(x.id) : !["euv33", "na55"].includes(x.id)));
  const lensIdx = lensList.findIndex((x) => x.id === save.owned.lens);
  const trickIdx = UPGRADES.trick.findIndex((x) => x.id === save.owned.trick);
  const opt = (cat, x, i, cur, extra) => {
    const own = i <= cur;
    const locked = x.needs && save.owned.light !== x.needs;
    const afford = save.money >= x.cost;
    let btn = own ? `<span class="ok" style="font-size:12px">${i === cur ? "installed" : "✓"}</span>` :
      locked ? `<span class="muted" style="font-size:11px">${x.needsTxt}</span>` :
      `<button class="btn ${afford ? "" : "ghost"}" data-buy="${cat}:${x.id}" ${afford ? "" : "disabled"}>$${x.cost.toLocaleString()}</button>`;
    return `<div class="opt ${own ? "own" : ""}"><div class="n"><b>${x.name}</b> <small>${extra}</small>${x.sub ? `<br><small>${x.sub}</small>` : ""}</div>${btn}</div>`;
  };
  const c = UI.modal(`<div class="k"><b>■</b> FAB UPGRADES · <span class="zh">設備升級</span> <span class="py">shèbèi shēngjí</span></div>
    <h2>Turn the three knobs</h2>
    <div class="muted">Money: <b>$${save.money.toLocaleString()}</b> · Depth of focus now ≈ ${fmtR(t.dof)} nm</div>
    ${toolHtml(t)}
    <div class="shop">
      <div class="sg"><h4>λ · Light source <span class="zh">光源</span> <span class="py">guāngyuán</span></h4>
      ${UPGRADES.light.map((x, i) => opt("light", x, i, lightIdx, `λ = ${x.lambda} nm`)).join("")}</div>
      <div class="sg"><h4>NA · Lens <span class="zh">數值孔徑</span> <span class="py">shùzhí kǒngjìng</span></h4>
      ${lensList.map((x, i) => opt("lens", x, i, lensIdx, `NA = ${x.na}`)).join("")}</div>
      <div class="sg"><h4>k₁ · Process tricks <span class="zh">製程技巧</span> <span class="py">zhìchéng jìqiǎo</span></h4>
      ${UPGRADES.trick.map((x, i) => opt("trick", x, i, trickIdx, `k₁ = ${x.k1}`)).join("")}</div>
    </div>
    <button class="btn wide indigo" id="bBack">Back to orders</button>`, { wide: true });
  c.querySelectorAll("[data-buy]").forEach((b) => (b.onclick = () => {
    const [cat, id] = b.dataset.buy.split(":");
    const item = UPGRADES[cat].find((x) => x.id === id);
    if (save.money < item.cost) return;
    const before = tool().R;
    save.money -= item.cost;
    save.owned[cat] = id;
    if (cat === "light" && id === "euv") save.owned.lens = "euv33";
    persist(); UI.money(save.money);
    Sfx.coin(); setTimeout(() => Sfx.fanfare(), 150);
    W.hacimi.emote("cheer", 2);
    const after = tool().R;
    UI.toast("UPGRADED!", `R: ${fmtR(before)} → ${fmtR(after)} nm`, "#ffd27a");
    showShop();
  }));
  c.querySelector("#bBack").onclick = () => { Sfx.click(); showBoard(); };
}

// ---------- one order ----------
async function runOrder(order) {
  mode = "run";
  UI.closeModal();
  const t = tool();
  UI.topbar(true, `<b>${order.chip}</b> · ${order.client} · target ≤ <b>${order.target} nm</b> · your R = ${fmtR(t.R)} nm`);
  const w = W.wafer;
  w.reset();
  w.group.position.copy(W.machines[0].slotW);
  const G = { W, tool: t, order, results: {}, metrics: {}, auto: AUTO || !!TEST };
  W.hacimi.emote("wave", 1.5);
  UI.tracker(0);
  // before/after album: picture of the raw wafer, then one after every step
  const album = { chip: order.chip, client: order.client, target: order.target, snaps: [w.snapshot(512, { dust: 14 })], states: [stateOf(w, { dust: 14 })], metrics: {} };
  G.album = album;
  for (let i = 0; i < STEPS.length; i++) {
    const s = STEPS[i];
    UI.tracker(i, STEPS.map((x) => G.results[x.k]));
    if (!G.auto || (TEST && s.k === TEST)) UI.stepTitle(i);
    const cur = W.machines.findIndex((m) => m.slotW.distanceTo(w.group.position) < 0.05);
    if (cur !== s.machine) {
      if (!G.auto) { W.focusMachine(s.machine, { dist: 2.6, height: 1.8, dur: 0.9 }); Sfx.whoosh(); }
      await W.moveWafer(s.machine, G.auto ? 0.05 : 0.9);
    }
    if (TEST && s.k === TEST) G.auto = false;
    if (!G.auto) { UI.insp(W, s.k); W.hacimi.setAct({ clean: "spray", coat: "twirl", soft: "heat", align: "inspect", expose: "shades", peb: "heat", develop: "pour", hard: "heat", etch: "shield", strip: "fan" }[s.k]); }
    let r;
    if (s.k === "soft" || s.k === "peb" || s.k === "hard") r = await GM.bake(G, s.k);
    else r = await GM[s.k](G);
    G.results[s.k] = r;
    Object.assign(G.metrics, r.metrics || {});
    UI.insp(null); W.hacimi.setAct(null);
    album.snaps.push(w.snapshot()); album.states.push(stateOf(w));
    if (!G.auto) await UI.stepResult({ i, res: r, before: { img: album.snaps[i], st: album.states[i] }, after: { img: album.snaps[i + 1], st: album.states[i + 1] } });
    if (TEST && s.k === TEST) return;
  }
  UI.tracker(STEPS.length, STEPS.map((x) => G.results[x.k]));
  UI.stepTitle(null);
  const m = G.metrics;
  album.metrics = { thick: m.thick, ratio: m.ratio != null ? m.ratio : m.cd ? m.cd / order.target : 1, depth: m.depth, focus: m.focus, overlay: m.overlay, tol: m.tol };
  album.when = Date.now();
  saveAlbum(album);
  UI.hush();
  await report(G);
}

async function report(G) {
  mode = "report";
  const { order, results, metrics } = G;
  let y = STEPS.reduce((a, s) => a + WEIGHTS[s.k] * results[s.k].score, 0) * 100;
  y -= (metrics.dust || 0) * 1.5;
  y = Math.max(5, Math.min(99.4, y));
  const stars = y >= 88 ? 3 : y >= 70 ? 2 : y >= 50 ? 1 : 0;
  const pay = Math.round(order.pay * (0.8 + 0.2 * (y / 100)) + stars * 50);
  const prevStars = save.stars[order.id] || 0;
  save.stars[order.id] = Math.max(prevStars, stars);
  if (!save.done.includes(order.id)) save.done.push(order.id);
  save.money += pay; persist();
  W.overview(); W.hacimi.goTo(W.wafer.group.position.clone().set(0, 0, 3.2)); W.hacimi.lookAt({ x: 0, y: 1, z: 12 });
  W.hacimi.emote(stars >= 2 ? "cheer" : "think", 4);
  const rows = STEPS.map((s) => {
    const r = results[s.k];
    return `<tr><td><img src="assets/${s.ic}.png" style="width:16px;vertical-align:-3px;filter:invert(1)"> ${s.name} <span class="zh">${s.zh}</span></td><td style="width:38%"><div class="bar"><i style="width:${Math.round(r.score * 100)}%"></i></div></td><td>${r.grade}</td></tr>`;
  }).join("");
  const m = metrics;
  const facts = [
    m.overlay != null ? `Overlay ${m.overlay < 10 ? m.overlay.toFixed(2) : m.overlay.toFixed(1)} nm` : null,
    m.cd != null ? `Line width ${m.cd >= 100 ? Math.round(m.cd) : m.cd.toFixed(1)} nm (target ${order.target})` : null,
    m.focus != null ? `${Math.round(m.focus * 100)}% dies in focus` : null,
    m.thick != null ? `Resist ${m.thick.toFixed(2)} µm` : null,
  ].filter(Boolean).join(" · ");
  const c = UI.modal(`<div class="k"><b>■</b> ENGINEERING REPORT · <span class="zh">工程報告</span> <span class="py">gōngchéng bàogào</span></div>
    <h2>${order.chip}</h2>
    <div class="cols"><div>
    <div class="bigstars"><span>★</span><span>★</span><span>★</span></div>
    <div class="formula"><span>Yield <span class="zh" style="color:#ffd27a">良率</span> liánglǜ</span><span class="v" id="yv">0%</span></div>
    <div class="muted" style="font-size:12px">${facts}</div>
    <div class="formula" style="background:#23395b"><span>Payment from ${order.client}</span><span class="v">+$${pay.toLocaleString()}</span></div>
    <div class="row" style="gap:8px;margin:6px 0 10px"><img src="assets/hacimi_${stars >= 2 ? "happy" : "think"}.png" alt="" style="width:52px;height:52px;object-fit:contain"><div class="muted" style="font-size:13px">${stars === 3 ? "Three stars! The customer is thrilled. Let's upgrade the fab and chase smaller lines!" : stars >= 1 ? "Chips delivered! Which step can we do better next time?" : "Low yield… every engineer learns this way. Try again!"}</div></div>
    </div><div>
    <table class="report">${rows}</table>
    <button class="btn indigo wide" id="rAlbum" style="margin-bottom:10px">🔍 Before / After · <span class="zh" style="color:#ffd27a">前後對比</span> <span style="font-weight:400;font-style:italic;color:#c9c2ff">qiánhòu duìbǐ</span></button>
    <div class="row"><button class="btn amber grow" id="rShop">Upgrade the fab ⚙</button><button class="btn grow" id="rNext">Orders ▶</button></div>
    </div></div>`, { wide: true });
  c.querySelector("#rAlbum").onclick = () => openAlbum(G.album);
  const ss = c.querySelectorAll(".bigstars span");
  for (let i = 0; i < 3; i++) setTimeout(() => { if (i < stars) { ss[i].classList.add("lit"); Sfx.tone(880 + i * 220, 0.25, "triangle", 0.22); } }, 500 + i * 350);
  const yv = c.querySelector("#yv"), t0 = performance.now();
  const anim = (now) => { const k = Math.min(1, (now - t0) / 1200); yv.textContent = (y * k).toFixed(1) + "%"; if (k < 1) requestAnimationFrame(anim); };
  requestAnimationFrame(anim);
  setTimeout(() => { Sfx.coin(); UI.money(save.money); }, 1600);
  if (stars === 3) setTimeout(() => Sfx.fanfare(), 1500);
  c.querySelector("#rShop").onclick = () => { Sfx.click(); showShop(); };
  c.querySelector("#rNext").onclick = () => { Sfx.click(); order.id === 6 && stars >= 1 ? ending() : showBoard(); };
  if (stars >= 2) for (let i = 0; i < 6; i++) setTimeout(() => W.particles.burst(W.hacimi.group.position.clone().setY(1.4), { count: 40, color: [0xd9391f, 0xe0a040, 0x8a80c8, 0x3cc98a, 0xffffff][i % 5], speed: 1.6, up: 2.2, life: 1.4, gravity: -3 }), 400 + i * 220);
  if (AUTO) window.__lastReport = { yield: y, stars, pay };
}

function ending() {
  mode = "end";
  UI.hush();
  Sfx.fanfare(); setTimeout(() => Sfx.perfect(), 900);
  W.hacimi.emote("cheer", 6);
  const c = UI.modal(`<div class="k"><b>■</b> MASTER OF LIGHT · <span class="zh">微影大師</span> <span class="py">wēiyǐng dàshī</span></div>
    <h2>You printed 8 nm lines!</h2>
    <p class="muted">From a mercury lamp in 1985 to High-NA EUV in 2026, you turned the same three knobs the whole industry turned: shorter light, a wider lens, and smarter tricks.</p>
    <div class="formula"><span>Light writes the circuit.</span></div>
    <div class="formula"><span>Physics sets the limit.</span></div>
    <div class="formula"><span>Precision is the miracle.</span></div>
    <p class="muted">Thank you for playing! <span class="zh">謝謝</span> <span class="py">xièxie</span></p>
    <button class="btn wide" id="eBack">Back to orders</button>`);
  c.querySelector("#eBack").onclick = () => { Sfx.click(); showBoard(); };
}

// testing hook
if (AUTO || TEST) window.__W = W;
if (AUTO || TEST) window.__game = { openAlbum: () => openAlbum(loadAlbum()), runOrder: (i) => runOrder(ORDERS[i]), showBoard, showShop, save: () => save, tool };
