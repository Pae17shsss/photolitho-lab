// Game data: steps, machines, orders, upgrades, Hacimi's lines.

export const STEPS = [
  { k: "clean",   name: "Clean",     zh: "清洗",   py: "qīngxǐ",     ic: "ic_shower", machine: 0, phase: 0 },
  { k: "coat",    name: "Coat",      zh: "塗佈",   py: "túbù",       ic: "ic_drop",   machine: 1, phase: 0 },
  { k: "soft",    name: "Soft bake", zh: "軟烤",   py: "ruǎnkǎo",    ic: "ic_thermo", machine: 2, phase: 0 },
  { k: "align",   name: "Align",     zh: "對準",   py: "duìzhǔn",    ic: "ic_target", machine: 3, phase: 1 },
  { k: "expose",  name: "Expose",    zh: "曝光",   py: "pùguāng",    ic: "ic_sun",    machine: 3, phase: 1 },
  { k: "peb",     name: "PEB",       zh: "曝後烤", py: "pùhòukǎo",   ic: "ic_flame",  machine: 2, phase: 1 },
  { k: "develop", name: "Develop",   zh: "顯影",   py: "xiǎnyǐng",   ic: "ic_flask",  machine: 4, phase: 2 },
  { k: "hard",    name: "Hard bake", zh: "硬烤",   py: "yìngkǎo",    ic: "ic_fire",   machine: 2, phase: 2 },
  { k: "etch",    name: "Etch",      zh: "蝕刻",   py: "shíkè",      ic: "ic_bolt",   machine: 5, phase: 2 },
  { k: "strip",   name: "Strip",     zh: "去光阻", py: "qù guāngzǔ", ic: "ic_layers2", machine: 6, phase: 2 },
];

export const MACHINES = [
  { k: "wet",   name: "Wet bench", zh: "濕式清洗台", py: "shīshì qīngxǐ tái" },
  { k: "coat",  name: "Spin coater", zh: "旋塗機", py: "xuántú jī" },
  { k: "bake",  name: "Hot plate", zh: "加熱板", py: "jiārè bǎn" },
  { k: "scan",  name: "Scanner", zh: "掃描機", py: "sǎomiáo jī" },
  { k: "dev",   name: "Developer", zh: "顯影機", py: "xiǎnyǐng jī" },
  { k: "etch",  name: "Plasma etcher", zh: "蝕刻機", py: "shíkè jī" },
  { k: "ash",   name: "Asher", zh: "灰化機", py: "huīhuà jī" },
];

// Seven orders, one per era. target = half-pitch the customer needs (nm).
export const ORDERS = [
  { id: 0, year: 1985, client: "LumiLED Co.", chip: "LED driver chip", target: 1000, pay: 750,
    blurb: "Our first customer. Big, friendly lines." },
  { id: 1, year: 1992, client: "Pocket Math", chip: "Calculator processor", target: 500, pay: 1300,
    blurb: "Half the size, please. Time for shorter light?" },
  { id: 2, year: 1999, client: "DeskTop Inc.", chip: "PC processor", target: 250, pay: 3000,
    blurb: "The millennium is coming. Everyone wants a PC." },
  { id: 3, year: 2004, client: "FlipPhone", chip: "Phone SoC", target: 130, pay: 3300,
    blurb: "Phones are getting smart. Lines must get smarter." },
  { id: 4, year: 2010, client: "PixelForge", chip: "Graphics chip", target: 45, pay: 3400,
    blurb: "193 nm light, 45 nm lines. Physics says hmm." },
  { id: 5, year: 2019, client: "Formosa Mobile", chip: "Flagship phone chip", target: 13, pay: 4400,
    blurb: "Only one kind of light can do this now." },
  { id: 6, year: 2026, client: "Kaohsiung AI Lab", chip: "AI accelerator", target: 8, pay: 5000,
    blurb: "The frontier. Every atom counts." },
];

// Upgrades: the three knobs of R = k1 · λ / NA.
export const UPGRADES = {
  light: [
    { id: "g",   name: "g-line lamp",   sub: "Mercury lamp", lambda: 436, cost: 0 },
    { id: "i",   name: "i-line lamp",   sub: "Mercury lamp", lambda: 365, cost: 300 },
    { id: "krf", name: "KrF laser",     sub: "Excimer laser", lambda: 248, cost: 700 },
    { id: "arf", name: "ArF laser",     sub: "Excimer laser", lambda: 193, cost: 1200 },
    { id: "euv", name: "EUV source",    sub: "Tin plasma · vacuum · mirrors", lambda: 13.5, cost: 3000 },
  ],
  lens: [
    { id: "na35",  name: "Basic lens",       na: 0.35, cost: 0 },
    { id: "na60",  name: "Wide lens",        na: 0.60, cost: 300 },
    { id: "na85",  name: "Wider lens",       na: 0.85, cost: 700 },
    { id: "na135", name: "Immersion (water)", na: 1.35, cost: 1500, needs: "arf", needsTxt: "needs ArF laser" },
    { id: "euv33", name: "EUV mirrors",      na: 0.33, cost: 0, auto: true },
    { id: "na55",  name: "High-NA mirrors",  na: 0.55, cost: 4000, needs: "euv", needsTxt: "needs EUV source" },
  ],
  trick: [
    { id: "k80", name: "Basic resist",          k1: 0.80, cost: 0 },
    { id: "k60", name: "Chemically amplified resist", k1: 0.60, cost: 400 },
    { id: "k45", name: "OPC",                   k1: 0.45, cost: 900 },
    { id: "k30", name: "Tilted light + phase-shift", k1: 0.30, cost: 1500 },
  ],
};

// Hacimi's lines per step (short, cute, correct).
export const LINES = {
  order: "New order! Check if our fab can print lines that small. R = k₁ · λ / NA",
  clean: "Dust alert! One speck of dust = one dead chip. Swipe the dust away with DI water!",
  coat1: "First, prime with HMDS so the resist sticks. Tap the button!",
  coat2: "Now hold to spin. Faster spin = thinner film. Keep the speed in the green zone!",
  soft: "Soft bake dries the film. Lift the wafer when the bar is in the green zone!",
  align: "Line up the mask with the layer below. Drag the cross into the box. Every nm counts!",
  expose1: "Set the dose first. Too little light = closed windows, too much = fat lines.",
  expose2: "Scanning! Keep the wafer inside the focus band. Big NA = thin band!",
  peb: "Post-exposure bake: the acid wakes up and reacts. This one needs precise timing!",
  develop: "Developer (TMAH) dissolves the exposed resist. Rinse when the width hits the target!",
  hard: "Hard bake makes the stencil tough enough to survive the plasma.",
  etch: "Plasma etch! Hold to etch the oxide. Stop at the endpoint, and don't run out of resist!",
  strip: "Last step! Swipe to burn off all the resist with oxygen plasma.",
};

export const GOOD = ["Purrfect!", "Nya~ nice!", "Clean work!", "So precise!", "Chip-tastic!"];
export const BAD = ["Oops…", "Hmm, not quite.", "The fab boss is sweating…", "We can fix it next time!"];
