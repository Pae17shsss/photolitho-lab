// Shared wafer "inspection" drawings: cross-section (side view) and a zoomed top view.
// Both are drawn from the wafer's state, so the same code serves the live inspector, the step result card and the album.

export const COL = { si: "#a7afc0", ox: "#4f7fe0", rs: "#cf5fcf", rsH: "#9b3aa6", ex: "#ffd25a", pr: "#5fdc9a", bg: "#14161c", dust: "#2a2520" };

// what each step does to the wafer (index 0 = raw wafer, i = after STEPS[i-1])
export const NOTES = [
  "Raw wafer: silicon covered by a thin oxide film (SiO₂), plus some dust from the air.",
  "Clean: the DI-water spray washed every particle away. Nothing else changes.",
  "Coat: HMDS primer, then a magenta photoresist film spun evenly over the whole wafer.",
  "Soft bake: the solvent is baked out. The wet shine is gone and the film is firm.",
  "Align: nothing changes on the wafer yet. The mask is lined up over the previous layer.",
  "Expose: light through the mask writes a hidden (latent) image into the resist.",
  "Post-exposure bake: heat lets the acid react, so the latent image gets stronger and sharper.",
  "Develop: the exposed resist dissolves. Windows open down to the blue oxide.",
  "Hard bake: the remaining resist is baked tough so it survives the plasma.",
  "Etch: plasma removes the oxide inside the windows. The resist protects everything else.",
  "Strip: the resist is burned away. Only the patterned oxide is left. One layer done!",
];
// what is happening right now, per step key
export const LIVE = {
  clean: "Washing particles off the surface", coat: "Spreading a thin resist film", soft: "Driving the solvent out of the film",
  align: "Lining the mask up with the wafer", expose: "Light writes the pattern into the resist", peb: "Heat turns the latent image chemical",
  develop: "Exposed resist dissolves away", hard: "Toughening the resist stencil", etch: "Plasma cuts the oxide in the windows", strip: "Burning the resist off",
};

// snapshot of the wafer state for drawing
export function stateOf(w, extra = {}) {
  const D = w.dies, n = D.length || 1, avg = (f) => D.reduce((a, d) => a + f(d), 0) / n, s = w.s;
  return {
    dust: extra.dust != null ? extra.dust : w.dust.length, primed: s.primed, resist: s.resist, thick: s.thick, wet: s.wet, latent: s.latent,
    exp: avg((d) => d.exposed), blur: avg((d) => d.blur), open: avg((d) => d.open), cd: s.cd, hard: s.hardened, etched: avg((d) => d.etched),
    depth: s.depth, resLeft: s.resLeft, strip: s.strip, mask: s.mask, light: s.light, dose: s.dose,
  };
}

const hash = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

// side view
export function drawXS(cv, st, { labels = true } = {}) {
  const g = cv.getContext("2d"), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = COL.bg; g.fillRect(0, 0, W, H);
  if (!st) return;
  const siY = H * 0.74, oxT = H * 0.13, oxY = siY - oxT;
  const thick = Math.max(0.6, Math.min(1.6, st.thick || 1)) * (st.resLeft != null ? Math.max(0, st.resLeft) : 1);
  const rT = H * 0.19 * thick, rY = oxY - rT;
  const xs = [0.2, 0.5, 0.8].map((f) => W * f), w0 = W * 0.1;
  const cd = st.cd != null ? st.cd : st.open > 0 ? 1 : 0;
  const wOpen = w0 * Math.max(0.15, Math.min(1.6, cd || 1));
  // silicon
  g.fillStyle = COL.si; g.fillRect(0, siY, W, H - siY);
  g.fillStyle = "rgba(255,255,255,.1)"; for (let x = 6; x < W; x += 14) g.fillRect(x, siY + 6, 6, 2);
  // oxide (+ etched windows)
  g.fillStyle = COL.ox; g.fillRect(0, oxY, W, oxT);
  const depth = st.depth != null && st.depth > 0 ? st.depth : st.etched || 0;
  if (depth > 0) xs.forEach((x) => {
    g.fillStyle = COL.bg; g.fillRect(x - wOpen / 2, oxY, wOpen, Math.min(depth, 1) * oxT);
    if (depth > 1.08) g.fillRect(x - wOpen / 2, siY, wOpen, (depth - 1) * H * 0.35);
  });
  // primer
  if (st.primed > 0 && st.resist >= 0 && !(st.resist === 0 && st.strip >= 1)) { g.fillStyle = `rgba(95,220,154,${st.primed})`; g.fillRect(0, oxY - 2, W, 2); }
  // resist
  if (st.resist > 0) {
    const cov = Math.min(1, st.resist), x0 = W / 2 - (W / 2) * cov, x1 = W / 2 + (W / 2) * cov;
    const seg = 32, sw = W / seg;
    for (let i = 0; i < seg; i++) {
      const a = i * sw, b = a + sw;
      if (b < x0 || a > x1) continue;
      if (st.strip > 0 && hash(i) < st.strip) continue; // burned off
      g.fillStyle = st.hard > 0.5 ? COL.rsH : COL.rs;
      g.fillRect(Math.max(a, x0), rY, Math.min(b, x1) - Math.max(a, x0) + 0.5, rT - 2);
    }
    if (st.wet > 0.05) { const gr = g.createLinearGradient(0, rY, 0, rY + 10); gr.addColorStop(0, `rgba(255,255,255,${0.7 * st.wet})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x0, rY, x1 - x0, 10); }
    if (st.hard > 0.5) { g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, rY + 1); g.lineTo(x1, rY + 1); g.stroke(); }
    // latent image (before develop)
    if (st.exp > 0 && !(st.open > 0)) xs.forEach((x, i) => {
      if (st.exp < (i + 0.5) / 3) return;
      const a = 0.45 + 0.55 * (st.latent || 0), h = (st.blur || 0) * 10, ww = w0 * (0.85 + ((st.dose || 1) - 1) * 0.6);
      if (h > 0.5) { g.fillStyle = `rgba(255,210,90,${a * 0.35})`; g.fillRect(x - ww / 2 - h, rY, ww + h * 2, rT - 2); }
      g.fillStyle = `rgba(255,210,90,${a})`; g.fillRect(x - ww / 2, rY, ww, rT - 2);
      if (st.latent > 0.3) { g.fillStyle = "rgba(255,255,255,.7)"; for (let j = 0; j < 4; j++) g.fillRect(x - ww / 2 + 2 + j * (ww - 4) / 4, rY + 3 + (j % 2) * 5, 2, 2); }
    });
    // developed windows
    if (st.open > 0) xs.forEach((x) => { g.fillStyle = COL.bg; g.fillRect(x - wOpen / 2, rY - 1, wOpen, rT + 1); });
  }
  // dust
  if (st.dust > 0) [0.12, 0.37, 0.63, 0.9].slice(0, Math.max(1, Math.min(4, Math.ceil(st.dust / 3)))).forEach((f, i) => {
    g.fillStyle = COL.dust; g.beginPath(); g.arc(W * f, (st.resist > 0 ? rY : oxY) - 5 - (i % 2) * 2, 5 + (i % 2) * 2, 0, Math.PI * 2); g.fill();
  });
  // mask + light
  if (st.mask > 0) {
    g.fillStyle = "rgba(180,220,255,.35)"; g.fillRect(0, 6, W, 10);
    g.fillStyle = "#3a3d48"; g.fillRect(0, 15, W, 5);
    xs.forEach((x) => { g.fillStyle = COL.bg; g.fillRect(x - w0 / 2, 15, w0, 5); });
    if (st.light > 0) xs.forEach((x) => {
      const gr = g.createLinearGradient(0, 20, 0, rY); gr.addColorStop(0, "rgba(200,160,255,.95)"); gr.addColorStop(1, "rgba(200,160,255,.2)");
      g.fillStyle = gr; g.fillRect(x - w0 / 2, 20, w0, rY - 20);
    });
  }
  if (labels) {
    g.font = `700 ${Math.max(9, Math.round(H * 0.075))}px system-ui, sans-serif`; g.textAlign = "right";
    const tag = (t, y, c) => { g.fillStyle = "rgba(20,22,28,.7)"; const w = g.measureText(t).width + 8; g.fillRect(W - w - 3, y - 8, w, 13); g.fillStyle = c; g.fillText(t, W - 7, y + 2); };
    tag("Si", siY + (H - siY) / 2, "#fff");
    tag("SiO₂", oxY + oxT / 2, "#cfe0ff");
    if (st.resist > 0 && !(st.strip >= 1)) tag("Resist", rY + rT / 2 - 1, "#ffd6ff");
    if (st.mask > 0) tag("Mask", 12, "#cfe0ff");
  }
}

// zoomed top view of the chips at the wafer centre
export function drawZoom(cv, w) {
  const g = cv.getContext("2d"), W = cv.width, H = cv.height, S = w.SZ, C = S / 2, R = S / 2 - 2, half = R * 0.2;
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#e1e5ee"); gr.addColorStop(1, "#a9b1c2");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = true;
  g.drawImage(w.cv, C - half, C - half, half * 2, half * 2, 0, 0, W, H);
  if (w.dust.length) { g.fillStyle = COL.dust; [[0.3, 0.35], [0.7, 0.6], [0.45, 0.78]].slice(0, Math.min(3, w.dust.length)).forEach(([x, y]) => { g.beginPath(); g.arc(x * W, y * H, W * 0.05, 0, 7); g.fill(); }); }
}
