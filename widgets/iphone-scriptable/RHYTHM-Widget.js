// ============================================================================
// RHYTHM v2 — Your Living Biological Clock (Full iPhone Widget Suite)
// For the free iOS "Scriptable" app (App Store)
//
// Features:
//   • Retina 24h Biological Dial with Borbély Circadian Alertness Wave (Process C + S)
//   • Local astronomical solar arc + 3 Biological Gate jewels (Light, Caffeine, Melatonin)
//   • Bespoke geometric vector phase glyphs (no platform emoji mismatch)
//   • Custom rounded-capsule vector progress bar & subtle night stars
//   • Live Open-Meteo weather with 20-min cache + 100% offline NOAA solar math
//   • Tap any widget to open https://tamil5839.github.io/RHYTHM/
//
// Supported iPhone Widget Families:
//   • Lock Screen: Inline, Circular (24h ring), Rectangular (phase + biological state + gate)
//   • Home Screen: Small (living bio dial), Medium (dial + countdown + weather OR Awake Day %),
//                  Large (living bio dial + Process C/S balance + gates + remaining opportunities)
//
// Per-Widget iOS Parameters (Long-press widget -> Edit Widget -> Parameter):
//   • ""                        -> Uses CONFIG defaults below
//   • "personal"                -> Bengaluru SWE workday/weekend auto-profile
//   • "personal,10:00,02:00"    -> Personal rhythm with custom wake & bedtime
//   • "reference,06:00,22:30"   -> Reference 7-phase rhythm with custom wake & bedtime
//   • "awake"                   -> Medium widget switches to "Your Awake Day %" card (great for Smart Stack!)
//   • "personal,awake"          -> Personal rhythm in Awake Day % card mode
// ============================================================================

const CONFIG = {
  appUrl: "https://tamil5839.github.io/RHYTHM/",
  mode: "reference", // "reference" | "personal"
  wakeTime: "06:00", // HH:MM (24h)
  bedTime: "22:30",  // HH:MM (24h)
  cityName: "Bengaluru",
  latitude: 12.9716,
  longitude: 77.5946,
  showClockTime: false,
  use24Hour: false,
};

// -------------------- Parse Optional iOS Widget Parameter --------------------
function resolveConfig() {
  const cfg = { ...CONFIG, cardStyle: "dial" };
  const raw = (args.widgetParameter || "").trim();
  if (!raw) return cfg;

  const tokens = raw.split(",").map((s) => s.trim()).filter(Boolean);
  let hasCustomTimes = false;

  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (low === "personal" || low === "reference") {
      cfg.mode = low;
    } else if (low === "awake" || low === "day") {
      cfg.cardStyle = "awake";
    } else if (/^\d{1,2}:\d{2}$/.test(tok)) {
      if (!hasCustomTimes) {
        cfg.wakeTime = tok;
        hasCustomTimes = true;
      } else {
        cfg.bedTime = tok;
      }
    }
  }

  if (cfg.mode === "personal" && !hasCustomTimes) {
    const day = new Date().getDay();
    const isWeekend = day === 0 || day === 6;
    cfg.wakeTime = isWeekend ? "09:00" : "08:00";
    cfg.bedTime = isWeekend ? "00:30" : "00:00";
  }

  return cfg;
}

// -------------------- Cyclic 24-Hour Circadian Math --------------------
const DAY_MIN = 1440;
const modDay = (m) => ((m % DAY_MIN) + DAY_MIN) % DAY_MIN;
const cycDur = (a, b) => {
  const d = modDay(b - a);
  return d === 0 ? DAY_MIN : d;
};
const dialAngle = (m) => (modDay(m - 720) / DAY_MIN) * 360;
const offsetFrom = (m, anchor) => modDay(m - anchor);

function parseHM(str) {
  const [h, m] = str.split(":").map((n) => parseInt(n, 10) || 0);
  return modDay(h * 60 + m);
}

function fmtDur(minutes, padded = false) {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return padded ? `${String(m).padStart(2, "0")}m` : `${m}m`;
  const hs = padded ? String(h).padStart(2, "0") : String(h);
  if (m === 0) return `${hs}h`;
  return `${hs}h ${String(m).padStart(2, "0")}m`;
}

function fmtClock(minutes, use24 = false) {
  const n = Math.floor(modDay(minutes));
  const h24 = Math.floor(n / 60);
  const mm = String(n % 60).padStart(2, "0");
  if (use24) return `${String(h24).padStart(2, "0")}:${mm}`;
  const suf = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suf}`;
}

function progressBlocks(progress, total = 8) {
  const filled = Math.max(1, Math.min(total, Math.round(progress * total)));
  return "▰".repeat(filled) + "▱".repeat(total - filled);
}

// -------------------- Phase Templates --------------------
const REFERENCE_PHASES = [
  { id: "r1", name: "Morning Reset", short: "Morning", prompt: "Step into daylight and anchor your mind.", start: 360, end: 540, color: "#E5A832", night: "#F0BC52", cat: "wake" },
  { id: "r2", name: "Deep Focus", short: "Focus", prompt: "Solve difficult problems. Build something.", start: 540, end: 720, color: "#2F82C4", night: "#57A5E5", cat: "focus" },
  { id: "r3", name: "Recharge", short: "Recharge", prompt: "Lunch, unhurried movement, and mental reset.", start: 720, end: 900, color: "#559E74", night: "#76C195", cat: "recharge" },
  { id: "r4", name: "Physical Activity", short: "Activity", prompt: "Move your body and restore momentum.", start: 900, end: 1080, color: "#E47835", night: "#F29357", cat: "movement" },
  { id: "r5", name: "Evening Relaxation", short: "Relaxation", prompt: "Unwind and let the workday dissolve.", start: 1080, end: 1260, color: "#D85A58", night: "#E77B79", cat: "personal" },
  { id: "r6", name: "Digital Sunset", short: "Sunset", prompt: "Dim screens. Read and quiet your mind.", start: 1260, end: 1350, color: "#7D74B2", night: "#A199D1", cat: "winddown" },
  { id: "r7", name: "Sleep & Recovery", short: "Recovery", prompt: "Deep rest. Let your body repair.", start: 1350, end: 360, color: "#2B406E", night: "#4A66A1", cat: "sleep", isSleep: true },
];

const PERSONAL_WEEKDAY = [
  { id: "p1", name: "Wake & Reset", short: "Wake", prompt: "Morning light, freshen up, and breakfast.", start: 480, end: 540, color: "#E5A832", night: "#F0BC52", cat: "wake" },
  { id: "p2", name: "Preparation", short: "Prep", prompt: "Get ready and commute calmly.", start: 540, end: 630, color: "#C89B45", night: "#DFB664", cat: "wake" },
  { id: "p3", name: "Deep Focus", short: "Focus", prompt: "Architecture, coding, and hard problems.", start: 630, end: 780, color: "#2F82C4", night: "#57A5E5", cat: "focus" },
  { id: "p4", name: "Recharge", short: "Recharge", prompt: "Lunch and a gentle walk outside.", start: 780, end: 840, color: "#559E74", night: "#76C195", cat: "recharge" },
  { id: "p5", name: "Light Work", short: "Light Work", prompt: "Reviews, testing, and collaborative flow.", start: 840, end: 960, color: "#4B8EA8", night: "#6EB2CC", cat: "focus" },
  { id: "p6", name: "Second Focus", short: "Focus II", prompt: "Ship features and close open loops.", start: 960, end: 1140, color: "#2872B2", night: "#4E98D9", cat: "focus" },
  { id: "p7", name: "Movement", short: "Move", prompt: "Leave work behind — commute, lift, or run.", start: 1140, end: 1230, color: "#E47835", night: "#F29357", cat: "movement" },
  { id: "p8", name: "Relaxation", short: "Relax", prompt: "Dinner and unhurried personal time.", start: 1230, end: 1320, color: "#D85A58", night: "#E77B79", cat: "personal" },
  { id: "p9", name: "Creation", short: "Create", prompt: "AI experiments and personal projects.", start: 1320, end: 1380, color: "#C76D8E", night: "#DE8EAD", cat: "personal" },
  { id: "p10", name: "Digital Sunset", short: "Sunset", prompt: "Put the phone down. Read and slow down.", start: 1380, end: 0, color: "#7D74B2", night: "#A199D1", cat: "winddown" },
  { id: "p11", name: "Recovery", short: "Recovery", prompt: "Deep sleep. Restore focus for tomorrow.", start: 0, end: 480, color: "#2B406E", night: "#4A66A1", cat: "sleep", isSleep: true },
];

const PERSONAL_WEEKEND = [
  { id: "w1", name: "Slow Morning", short: "Morning", prompt: "Coffee, sunlight, and no rush.", start: 540, end: 660, color: "#E5A832", night: "#F0BC52", cat: "wake" },
  { id: "w2", name: "Personal Flow", short: "Flow", prompt: "Deep reading, projects, or learning.", start: 660, end: 810, color: "#2F82C4", night: "#57A5E5", cat: "focus" },
  { id: "w3", name: "Lunch & Recharge", short: "Recharge", prompt: "A proper meal, rest, or friends.", start: 810, end: 960, color: "#559E74", night: "#76C195", cat: "recharge" },
  { id: "w4", name: "Outdoors & Move", short: "Move", prompt: "Long walk, sport, or exploring outside.", start: 960, end: 1110, color: "#E47835", night: "#F29357", cat: "movement" },
  { id: "w5", name: "Evening Unwind", short: "Evening", prompt: "Dinner, music, or quiet companionship.", start: 1110, end: 1320, color: "#D85A58", night: "#E77B79", cat: "personal" },
  { id: "w6", name: "Evening Spark", short: "Create", prompt: "Light tinkering or journaling.", start: 1320, end: 1410, color: "#C76D8E", night: "#DE8EAD", cat: "personal" },
  { id: "w7", name: "Digital Sunset", short: "Sunset", prompt: "Warm light, book in hand, screens asleep.", start: 1410, end: 30, color: "#7D74B2", night: "#A199D1", cat: "winddown" },
  { id: "w8", name: "Deep Recovery", short: "Recovery", prompt: "Full nocturnal recovery.", start: 30, end: 540, color: "#2B406E", night: "#4A66A1", cat: "sleep", isSleep: true },
];

function scaleSchedule(template, wakeMin, bedMin) {
  const awake = template.filter((p) => !p.isSleep);
  const sleep = template.find((p) => p.isSleep);
  const targetAwake = Math.max(240, Math.min(1260, cycDur(wakeMin, bedMin)));
  const effBed = modDay(wakeMin + targetAwake);

  const baseDurs = awake.map((p) => cycDur(p.start, p.end));
  const baseTotal = baseDurs.reduce((a, b) => a + b, 0);
  const exact = wakeMin === template[0].start && effBed === sleep.start;

  let durs = exact
    ? baseDurs
    : baseDurs.map((d) => Math.max(20, Math.round(((d / baseTotal) * targetAwake) / 5) * 5));

  if (!exact) {
    let delta = targetAwake - durs.reduce((a, b) => a + b, 0);
    let i = 0;
    while (delta !== 0 && i < 400) {
      const idx = i % durs.length;
      const step = Math.abs(delta) >= 5 ? 5 * Math.sign(delta) : Math.sign(delta);
      if (durs[idx] + step >= 15) {
        durs[idx] += step;
        delta -= step;
      }
      i++;
    }
  }

  let cur = wakeMin;
  const out = awake.map((p, idx) => {
    const start = modDay(cur);
    const end = modDay(cur + durs[idx]);
    cur = end;
    return { ...p, start, end };
  });
  out.push({ ...sleep, start: effBed, end: wakeMin, isSleep: true });
  return out;
}

// -------------------- Borbély Biophysical Circadian Model (Estimated) --------------------
function circularHourDist(h1, h2) {
  const d = Math.abs(h1 - h2) % 24;
  return d > 12 ? 24 - d : d;
}

function evalBioPoint(tMin, wakeMin, awakeSpanMin) {
  const cbtMin = modDay(wakeMin - 120);
  const hrsFromCbt = offsetFrom(tMin, cbtMin) / 60;
  const phi = (2 * Math.PI * hrsFromCbt) / 24;
  const awakeSpanH = awakeSpanMin / 60;
  const dlmoCenter = Math.min(20.5, Math.max(15.5, awakeSpanH + 1.2));

  const baseC = 0.52 - 0.36 * Math.cos(phi);
  const morningCrest = 0.28 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 6.2) / 2.5, 2));
  const afternoonDip = -0.26 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 10.2) / 1.85, 2));
  const eveningCrest = 0.20 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 13.8) / 2.2, 2));
  const dlmoDrop = -0.24 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, dlmoCenter) / 2.2, 2));
  const processC = Math.max(0.08, Math.min(0.96, baseC + morningCrest + afternoonDip + eveningCrest + dlmoDrop));

  const offWake = offsetFrom(tMin, wakeMin);
  const isAwake = offWake < awakeSpanMin;
  const s0 = 0.14;
  let processS;
  if (isAwake) {
    processS = 1 - (1 - s0) * Math.exp(-(offWake / 60) / 18.2);
  } else {
    const sBed = 1 - (1 - s0) * Math.exp(-awakeSpanH / 18.2);
    processS = sBed * Math.exp(-((offWake - awakeSpanMin) / 60) / 4.2);
  }

  const inertia = isAwake ? 0.24 * Math.exp(-(offWake / 60) / 0.55) : 0;
  const readiness = isAwake
    ? Math.max(0.14, Math.min(0.96, processC * 0.84 + (1 - processS) * 0.28 - 0.1 - inertia))
    : Math.max(0.06, Math.min(0.26, processC * 0.38));

  return { processC, processS, readiness };
}

function classifyBioState(nowMin, wakeMin, awakeSpanMin, readiness, pressure) {
  const offWake = offsetFrom(nowMin, wakeMin);
  if (offWake >= awakeSpanMin) return "Nocturnal Recovery";
  const hrs = offWake / 60;
  const toBed = awakeSpanMin - offWake;
  if (hrs < 0.85) return "Sleep Inertia Clearing";
  if (toBed <= 125) return "Melatonin Rise";
  if (hrs >= 6.8 && hrs <= 9.2 && readiness < 0.68) return "Post-Lunch Dip";
  if (hrs >= 2.2 && hrs <= 6.2 && readiness >= 0.68) return "Morning Crest";
  if (hrs >= 9.5 && toBed > 150 && readiness >= 0.72) return "Second-Wind Peak";
  if (pressure >= 0.62) return "Rising Sleep Pressure";
  return "Steady Baseline";
}

function computeSnapshot(cfg, solar) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const wakeMin = parseHM(cfg.wakeTime);
  const bedMin = parseHM(cfg.bedTime);
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const tpl =
    cfg.mode === "personal"
      ? isWeekend
        ? PERSONAL_WEEKEND
        : PERSONAL_WEEKDAY
      : REFERENCE_PHASES;

  const phasesRaw = scaleSchedule(tpl, wakeMin, bedMin);
  const awakeTotal = cycDur(wakeMin, bedMin);
  const nowOff = offsetFrom(nowMin, wakeMin);

  let cursor = 0;
  const phases = phasesRaw.map((p) => {
    const dur = cycDur(p.start, p.end);
    const startOff = cursor;
    const endOff = cursor + dur;
    cursor = endOff;

    let status = "upcoming";
    let elapsed = 0;
    let remaining = dur;
    let progress = 0;
    if (nowOff >= startOff && nowOff < endOff) {
      status = "active";
      elapsed = nowOff - startOff;
      remaining = endOff - nowOff;
      progress = Math.max(0, Math.min(1, elapsed / dur));
    } else if (nowOff >= endOff) {
      status = "completed";
      elapsed = dur;
      remaining = 0;
      progress = 1;
    }
    return { ...p, dur, status, elapsed, remaining, progress };
  });

  const activeIdx = Math.max(0, phases.findIndex((p) => p.status === "active"));
  const active = phases[activeIdx];
  const next = phases[(activeIdx + 1) % phases.length];
  const isAwake = !active.isSleep && nowOff < awakeTotal;

  // Biological state + 72-point 24h readiness curve
  const bioNow = evalBioPoint(nowMin, wakeMin, awakeTotal);
  const bioState = classifyBioState(nowMin, wakeMin, awakeTotal, bioNow.readiness, bioNow.processS);
  const bioCurve = [];
  for (let i = 0; i < 72; i++) {
    const m = i * 20;
    bioCurve.push({ min: m, readiness: evalBioPoint(m, wakeMin, awakeTotal).readiness });
  }

  // Three biological gates
  const srOff = offsetFrom(solar.sunrise, wakeMin);
  const lightMin = srOff > 0 && srOff < 180 ? solar.sunrise : wakeMin;
  const caffMin = modDay(bedMin - 540);
  const dlmoMin = modDay(bedMin - 120);

  const gates = [
    { id: "light", label: "Light", min: lightMin, color: "#E8B24A", passed: nowOff >= offsetFrom(lightMin, wakeMin) + 90 },
    { id: "caffeine", label: "Caffeine", min: caffMin, color: "#C78652", passed: nowOff >= offsetFrom(caffMin, wakeMin) && nowOff < awakeTotal },
    { id: "dlmo", label: "Melatonin", min: dlmoMin, color: "#8C84C4", passed: nowOff >= awakeTotal },
  ];
  const nextGate =
    gates.find((g) => !g.passed && offsetFrom(g.min, wakeMin) >= nowOff) ||
    gates.find((g) => !g.passed) ||
    gates[0];

  // Remaining opportunities
  const oppMeta = {
    focus: ["Focus", "#2F82C4"],
    movement: ["Fitness", "#E47835"],
    recharge: ["Recharge", "#559E74"],
    personal: ["Personal", "#D85A58"],
    winddown: ["Wind down", "#7D74B2"],
  };
  const buckets = {};
  for (const p of phases) {
    if (p.isSleep || p.status === "completed") continue;
    const rem = p.status === "active" ? p.remaining : p.dur;
    if (oppMeta[p.cat]) buckets[p.cat] = (buckets[p.cat] || 0) + rem;
  }
  const opportunities = Object.keys(oppMeta)
    .filter((k) => (buckets[k] || 0) >= 5)
    .map((k) => ({ label: oppMeta[k][0], color: oppMeta[k][1], rem: buckets[k] }));

  return {
    nowMin,
    wakeMin,
    bedMin,
    phases,
    active,
    next,
    isAwake,
    sinceWaking: isAwake ? nowOff : 0,
    untilSleep: isAwake ? Math.max(0, awakeTotal - nowOff) : 0,
    asleep: isAwake ? 0 : Math.max(0, nowOff - awakeTotal),
    untilWake: isAwake ? 0 : Math.max(0, DAY_MIN - nowOff),
    awakePercent: isAwake ? Math.min(100, Math.max(0, Math.round((nowOff / awakeTotal) * 100))) : 100,
    opportunities,
    bio: {
      alertness: bioNow.processC,
      pressure: bioNow.processS,
      readiness: bioNow.readiness,
      state: bioState,
      curve: bioCurve,
      gates,
      nextGate,
    },
  };
}

// -------------------- Solar & Cached Live Weather --------------------
function computeSolar(lat, lon) {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const doy = Math.floor((now - startOfYear) / 86400000);
  const g = ((2 * Math.PI) / 365) * (doy - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const latR = (lat * Math.PI) / 180;
  const cosHa = Math.max(-0.99, Math.min(0.99, Math.cos((90.833 * Math.PI) / 180) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl)));
  const ha = (Math.acos(cosHa) * 180) / Math.PI;
  const tzOffsetMin = -now.getTimezoneOffset();
  const noon = modDay(720 - 4 * lon - eq + tzOffsetMin);
  return { sunrise: Math.round(modDay(noon - 4 * ha)), sunset: Math.round(modDay(noon + 4 * ha)), daylight: Math.round(8 * ha) };
}

function wmoToLabel(code, isDay) {
  if (code === 0) return isDay ? "Clear" : "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Misty";
  if (code >= 51 && code <= 67) return "Rain";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95) return "Storm";
  return "Fair";
}

async function loadWeather(cfg) {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), "rhythm_widget_v2_weather.json");
  let cached = null;

  if (fm.fileExists(cachePath)) {
    try {
      cached = JSON.parse(fm.readString(cachePath));
      if (cached && Date.now() - cached.fetchedAt < 20 * 60 * 1000) {
        return cached;
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${cfg.latitude}&longitude=${cfg.longitude}` +
      `&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
    const req = new Request(url);
    req.timeoutInterval = 5;
    const json = await req.loadJSON();
    const cur = json.current || {};
    const daily = json.daily || {};
    const parseIsoMin = (iso, fb) => {
      if (!iso || !iso.includes("T")) return fb;
      const [h, m] = iso.split("T")[1].split(":").map((x) => parseInt(x, 10));
      return isNaN(h) ? fb : modDay(h * 60 + (m || 0));
    };
    const fbSolar = computeSolar(cfg.latitude, cfg.longitude);
    const isDay = Boolean(cur.is_day);
    const fresh = {
      temp: Math.round(cur.temperature_2m ?? 25),
      label: wmoToLabel(cur.weather_code ?? 0, isDay),
      isDay,
      sunrise: parseIsoMin(daily.sunrise?.[0], fbSolar.sunrise),
      sunset: parseIsoMin(daily.sunset?.[0], fbSolar.sunset),
      fetchedAt: Date.now(),
    };
    try {
      fm.writeString(cachePath, JSON.stringify(fresh));
    } catch {
      // Ignore cache write errors
    }
    return fresh;
  } catch {
    return cached;
  }
}

// -------------------- Living Sky Theme --------------------
function getTheme(nowMin, solar) {
  const sr = solar.sunrise;
  const ss = solar.sunset;
  if (nowMin >= sr - 30 && nowMin < sr + 160) {
    return { isDark: false, bgTop: "#FBF7EE", bgBot: "#EFE1C4", text: "#171B22", sub: "#475161", muted: "#6B7484", track: "#181C24", face: "#FFFFFF", pillBg: "#181C24" };
  }
  if (nowMin >= sr + 160 && nowMin < ss - 70) {
    return { isDark: false, bgTop: "#F4F8FD", bgBot: "#E2EDF8", text: "#151A24", sub: "#434E61", muted: "#667285", track: "#161B24", face: "#FFFFFF", pillBg: "#161B24" };
  }
  if (nowMin >= ss - 70 && nowMin < ss + 20) {
    return { isDark: false, bgTop: "#F9EEE0", bgBot: "#E8C39E", text: "#1D1916", sub: "#4E4239", muted: "#716156", track: "#1D1916", face: "#FFFDF9", pillBg: "#1D1916" };
  }
  return { isDark: true, bgTop: "#090E1B", bgBot: "#141F38", text: "#F5F8FD", sub: "#D0DCEF", muted: "#99AAC9", track: "#FFFFFF", face: "#0D1528", pillBg: "#FFFFFF" };
}

// -------------------- Vector Horology Drawing Helpers --------------------
function polarPt(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return new Point(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
}

function addAnnularSector(dc, cx, cy, rIn, rOut, startDeg, sweepDeg, fillHex, alpha) {
  const steps = Math.max(4, Math.ceil(sweepDeg / 2));
  const path = new Path();
  path.move(polarPt(cx, cy, rOut, startDeg));
  for (let i = 1; i <= steps; i++) {
    path.addLine(polarPt(cx, cy, rOut, startDeg + (sweepDeg * i) / steps));
  }
  for (let i = steps; i >= 0; i--) {
    path.addLine(polarPt(cx, cy, rIn, startDeg + (sweepDeg * i) / steps));
  }
  path.closeSubpath();
  dc.addPath(path);
  dc.setFillColor(new Color(fillHex, alpha));
  dc.fillPath();
}

function drawArcStroke(dc, cx, cy, radius, startDeg, sweepDeg, strokeHex, alpha, lineWidth) {
  const steps = Math.max(4, Math.ceil(sweepDeg / 2.5));
  const path = new Path();
  path.move(polarPt(cx, cy, radius, startDeg));
  for (let i = 1; i <= steps; i++) {
    path.addLine(polarPt(cx, cy, radius, startDeg + (sweepDeg * i) / steps));
  }
  dc.addPath(path);
  dc.setStrokeColor(new Color(strokeHex, alpha));
  dc.setLineWidth(lineWidth);
  dc.strokePath();
}

/** Bespoke geometric vector glyph drawn directly in DrawContext (zero emojis!) */
function drawPhaseGlyph(dc, cat, cx, cy, r, hex, alpha = 0.96) {
  dc.setStrokeColor(new Color(hex, alpha));
  dc.setFillColor(new Color(hex, alpha));
  dc.setLineWidth(Math.max(1.5, r * 0.16));

  if (cat === "focus") {
    dc.strokeEllipse(new Rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7));
    dc.strokeEllipse(new Rect(cx - r * 0.3, cy - r * 0.3, r * 0.6, r * 0.6));
    for (const deg of [0, 90, 180, 270]) {
      const p = new Path();
      p.move(polarPt(cx, cy, r * 0.9, deg));
      p.addLine(polarPt(cx, cy, r * 1.15, deg));
      dc.addPath(p);
      dc.strokePath();
    }
    return;
  }

  if (cat === "wake" || cat === "personal") {
    const hY = cy + r * 0.32;
    const hp = new Path();
    hp.move(new Point(cx - r, hY));
    hp.addLine(new Point(cx + r, hY));
    dc.addPath(hp);
    dc.strokePath();
    drawArcStroke(dc, cx, hY, r * 0.54, 270, 180, hex, alpha, Math.max(1.5, r * 0.16));
    if (cat === "wake") {
      const rp = new Path();
      rp.move(new Point(cx, cy - r * 0.95));
      rp.addLine(new Point(cx, cy - r * 0.65));
      dc.addPath(rp);
      dc.strokePath();
    }
    return;
  }

  if (cat === "movement") {
    const p = new Path();
    p.move(new Point(cx - r, cy + r * 0.1));
    p.addLine(new Point(cx - r * 0.45, cy + r * 0.1));
    p.addLine(new Point(cx - r * 0.15, cy - r * 0.72));
    p.addLine(new Point(cx + r * 0.25, cy + r * 0.65));
    p.addLine(new Point(cx + r * 0.55, cy + r * 0.1));
    p.addLine(new Point(cx + r, cy + r * 0.1));
    dc.addPath(p);
    dc.strokePath();
    return;
  }

  if (cat === "sleep") {
    drawArcStroke(dc, cx, cy, r * 0.72, 20, 225, hex, alpha, Math.max(1.8, r * 0.2));
    dc.fillEllipse(new Rect(cx + r * 0.28, cy - r * 0.68, r * 0.26, r * 0.26));
    return;
  }

  // Recharge / Winddown: refined leaf / open calm arc
  const lp = new Path();
  lp.move(new Point(cx - r * 0.72, cy + r * 0.62));
  lp.addLine(new Point(cx + r * 0.68, cy - r * 0.62));
  dc.addPath(lp);
  dc.strokePath();
  dc.strokeEllipse(new Rect(cx - r * 0.68, cy - r * 0.68, r * 1.36, r * 1.36));
}

/** Custom rounded-capsule 10-segment progress bar drawn at Retina DPI */
function drawSegmentedBarImage(progress, fillHex, trackHex, widthPx, heightPx, count = 10) {
  const dc = new DrawContext();
  dc.size = new Size(widthPx, heightPx);
  dc.opaque = false;
  dc.respectScreenScale = true;

  const filled = Math.max(1, Math.min(count, Math.round(progress * count)));
  const gap = 4;
  const segW = (widthPx - gap * (count - 1)) / count;

  for (let i = 0; i < count; i++) {
    const x = i * (segW + gap);
    const rect = new Rect(x, 0, segW, heightPx);
    const path = new Path();
    path.addRoundedRect(rect, heightPx / 2, heightPx / 2);
    dc.addPath(path);
    dc.setFillColor(i < filled ? new Color(fillHex, 0.96) : new Color(trackHex, 0.14));
    dc.fillPath();
  }
  return dc.getImage();
}

/** Dual Process C / Process S horizontal hairline meter graphic for Large widget */
function drawBioMeterBar(value01, fillHex, trackHex, widthPx) {
  const h = 5;
  const dc = new DrawContext();
  dc.size = new Size(widthPx, h);
  dc.opaque = false;
  dc.respectScreenScale = true;

  const bg = new Path();
  bg.addRoundedRect(new Rect(0, 0, widthPx, h), h / 2, h / 2);
  dc.addPath(bg);
  dc.setFillColor(new Color(trackHex, 0.12));
  dc.fillPath();

  const fw = Math.max(h, widthPx * Math.max(0.04, Math.min(1, value01)));
  const fg = new Path();
  fg.addRoundedRect(new Rect(0, 0, fw, h), h / 2, h / 2);
  dc.addPath(fg);
  dc.setFillColor(new Color(fillHex, 0.94));
  dc.fillPath();

  return dc.getImage();
}

/** Full Living 24-Hour Biological Dial (Solar arc + Phases + Borbély Curve + 3 Gate Jewels + Vector Glyph) */
function drawLivingBioDial(snap, solar, theme, sizePx, centerMode) {
  const dc = new DrawContext();
  dc.size = new Size(sizePx, sizePx);
  dc.opaque = false;
  dc.respectScreenScale = true;

  const cx = sizePx / 2;
  const cy = sizePx / 2;
  const s = sizePx / 280;

  const solarR = 128 * s;
  const gateR = 117 * s;
  const rInBase = 90 * s;
  const rOutBase = 110 * s;
  const rInAct = 87 * s;
  const rOutAct = 114 * s;
  const bioBaseR = 73 * s;
  const bioAmpR = 11 * s;
  const faceR = 70 * s;

  const activeHex = theme.isDark ? snap.active.night : snap.active.color;

  // 1. Subtle outer bezel hairline
  dc.setStrokeColor(new Color(theme.track, 0.1));
  dc.setLineWidth(1 * s);
  dc.strokeEllipse(new Rect(cx - 134 * s, cy - 134 * s, 268 * s, 268 * s));

  // 2. Real local sunrise-to-sunset solar daylight arc
  const srAngle = dialAngle(solar.sunrise);
  const dlSweep = (cycDur(solar.sunrise, solar.sunset) / DAY_MIN) * 360;
  drawArcStroke(dc, cx, cy, solarR, srAngle, dlSweep, "#EAA849", theme.isDark ? 0.62 : 0.88, 2.2 * s);

  // 3. Cardinal bezel ticks
  for (const deg of [0, 90, 180, 270]) {
    const p = new Path();
    p.move(polarPt(cx, cy, 118 * s, deg));
    p.addLine(polarPt(cx, cy, 123 * s, deg));
    dc.addPath(p);
    dc.setStrokeColor(new Color(theme.track, 0.28));
    dc.setLineWidth(1.5 * s);
    dc.strokePath();
  }

  // 4. Colored circadian phase arcs
  const gap = snap.phases.length > 8 ? 1.5 : 2.1;
  for (const p of snap.phases) {
    const start = dialAngle(p.start) + gap / 2;
    const sweep = Math.max(1, (p.dur / DAY_MIN) * 360 - gap);
    const isA = p.status === "active";
    const hex = theme.isDark ? p.night : p.color;
    const alpha = isA ? 0.98 : p.status === "completed" ? (theme.isDark ? 0.2 : 0.22) : (theme.isDark ? 0.46 : 0.62);
    addAnnularSector(dc, cx, cy, isA ? rInAct : rInBase, isA ? rOutAct : rOutBase, start, sweep, hex, alpha);
  }

  // Active phase white inner elapsed trace
  const actSt = dialAngle(snap.active.start) + gap / 2;
  const actSw = Math.max(1, ((snap.active.dur / DAY_MIN) * 360 - gap) * snap.active.progress);
  drawArcStroke(dc, cx, cy, rInAct + 1.8 * s, actSt, actSw, "#FFFFFF", 0.78, 2.2 * s);

  // 5. Three Biological Gate Jewels (Light Anchor, Caffeine Cutoff, Melatonin Rise)
  for (const g of snap.bio.gates) {
    const gp = polarPt(cx, cy, gateR, dialAngle(g.min));
    const gr = g.passed ? 2.4 * s : 3.2 * s;
    dc.setFillColor(new Color(g.color, g.passed ? 0.45 : 0.96));
    dc.fillEllipse(new Rect(gp.x - gr, gp.y - gr, gr * 2, gr * 2));
    dc.setStrokeColor(new Color(theme.isDark ? "#090E1B" : "#FFFFFF", 0.95));
    dc.setLineWidth(1 * s);
    dc.strokeEllipse(new Rect(gp.x - gr, gp.y - gr, gr * 2, gr * 2));
  }

  // 6. Living Borbély Biological Readiness Ribbon inside the ring
  const bioPath = new Path();
  snap.bio.curve.forEach((pt, idx) => {
    const p = polarPt(cx, cy, bioBaseR + pt.readiness * bioAmpR, dialAngle(pt.min));
    if (idx === 0) bioPath.move(p);
    else bioPath.addLine(p);
  });
  bioPath.closeSubpath();
  dc.addPath(bioPath);
  dc.setFillColor(new Color(activeHex, theme.isDark ? 0.16 : 0.13));
  dc.fillPath();
  dc.addPath(bioPath);
  dc.setStrokeColor(new Color(theme.track, theme.isDark ? 0.42 : 0.28));
  dc.setLineWidth(1.35 * s);
  dc.strokePath();

  // 7. Inner recessed watch crystal
  const faceRect = new Rect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
  dc.setFillColor(new Color(theme.face, theme.isDark ? 0.88 : 0.82));
  dc.fillEllipse(faceRect);
  dc.setStrokeColor(new Color(theme.track, 0.1));
  dc.setLineWidth(1 * s);
  dc.strokeEllipse(faceRect);

  // 8. Moving current-time radial pointer & celestial orb
  const nowAng = dialAngle(snap.nowMin);
  const pIn = polarPt(cx, cy, rInAct - 3 * s, nowAng);
  const pOut = polarPt(cx, cy, rOutAct + 5 * s, nowAng);
  const np = new Path();
  np.move(pIn);
  np.addLine(pOut);
  dc.addPath(np);
  dc.setStrokeColor(new Color(theme.isDark ? "#F7F9FC" : "#161B24", 0.96));
  dc.setLineWidth(2.6 * s);
  dc.strokePath();

  const orbR = 4.6 * s;
  const orbPt = polarPt(cx, cy, rOutAct + 1 * s, nowAng);
  dc.setFillColor(new Color(theme.isDark ? "#DCE6FA" : "#FFF6DD", 1));
  dc.fillEllipse(new Rect(orbPt.x - orbR, orbPt.y - orbR, orbR * 2, orbR * 2));
  dc.setStrokeColor(new Color(theme.isDark ? "#090E1B" : "#FFFFFF", 1));
  dc.setLineWidth(1.6 * s);
  dc.strokeEllipse(new Rect(orbPt.x - orbR, orbPt.y - orbR, orbR * 2, orbR * 2));

  // 9. Center Horology Content
  dc.setTextAlignedCenter();
  if (centerMode === "countdown") {
    drawPhaseGlyph(dc, snap.active.cat, cx, cy - 28 * s, 11 * s, activeHex, 0.96);

    dc.setFont(Font.lightSystemFont(25 * s));
    dc.setTextColor(new Color(theme.text, 0.96));
    dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining), true), new Rect(cx - 60 * s, cy - 7 * s, 120 * s, 32 * s));

    dc.setFont(Font.mediumSystemFont(10 * s));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect("remaining", new Rect(cx - 54 * s, cy + 23 * s, 108 * s, 16 * s));
  } else {
    drawPhaseGlyph(dc, snap.active.cat, cx, cy - 11 * s, 18 * s, activeHex, 0.98);

    dc.setFont(Font.semiboldSystemFont(13 * s));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect(snap.isAwake ? `${snap.awakePercent}% day` : "Rest", new Rect(cx - 48 * s, cy + 18 * s, 96 * s, 18 * s));
  }

  return dc.getImage();
}

/** Monochrome Lock Screen Circular 24h Dial */
function drawLockCircularImage(snap) {
  const S = 144;
  const cx = S / 2;
  const cy = S / 2;
  const dc = new DrawContext();
  dc.size = new Size(S, S);
  dc.opaque = false;
  dc.respectScreenScale = true;

  drawArcStroke(dc, cx, cy, 60, 0, 359, "#FFFFFF", 0.24, 8.5);
  const actStart = dialAngle(snap.active.start);
  const actSweep = Math.max(8, (snap.active.dur / DAY_MIN) * 360);
  drawArcStroke(dc, cx, cy, 60, actStart, actSweep, "#FFFFFF", 0.95, 8.5);

  const orb = polarPt(cx, cy, 60, dialAngle(snap.nowMin));
  dc.setFillColor(new Color("#FFFFFF", 1));
  dc.fillEllipse(new Rect(orb.x - 6, orb.y - 6, 12, 12));

  drawPhaseGlyph(dc, snap.active.cat, cx, cy - 16, 13, "#FFFFFF", 0.95);
  dc.setTextAlignedCenter();
  dc.setFont(Font.semiboldSystemFont(17));
  dc.setTextColor(new Color("#FFFFFF", 0.96));
  dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining)), new Rect(cx - 46, cy + 8, 92, 22));

  return dc.getImage();
}

// -------------------- Build iOS Widget Families --------------------
function applySkyBackground(widget, theme) {
  const g = new LinearGradient();
  g.locations = [0, 1];
  g.colors = [new Color(theme.bgTop), new Color(theme.bgBot)];
  widget.backgroundGradient = g;
}

function buildWidget(cfg, snap, solar, weather) {
  const family = config.widgetFamily || "medium";
  const theme = getTheme(snap.nowMin, solar);
  const activeHex = theme.isDark ? snap.active.night : snap.active.color;
  const widget = new ListWidget();
  widget.url = cfg.appUrl;
  widget.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

  // 1. Lock Screen — Inline (top line above iOS clock)
  if (family === "accessoryInline") {
    widget.addText(`${snap.active.short} · ${fmtDur(Math.ceil(snap.active.remaining))} left`);
    return widget;
  }

  // 2. Lock Screen — Circular
  if (family === "accessoryCircular") {
    widget.setPadding(0, 0, 0, 0);
    const img = widget.addImage(drawLockCircularImage(snap));
    img.centerAlignImage();
    return widget;
  }

  // 3. Lock Screen — Rectangular
  if (family === "accessoryRectangular") {
    widget.setPadding(2, 4, 2, 4);
    const t1 = widget.addText(`${snap.active.name.toUpperCase()} · ${fmtDur(Math.ceil(snap.active.remaining))}`);
    t1.font = Font.boldSystemFont(11.5);
    t1.lineLimit = 1;

    const t2 = widget.addText(`${progressBlocks(snap.active.progress, 8)}  ${snap.bio.state}`);
    t2.font = Font.mediumSystemFont(10.5);
    t2.textOpacity = 0.88;
    t2.lineLimit = 1;

    const gate = snap.bio.nextGate;
    const t3 = widget.addText(`Next → ${snap.next.short} · ${gate.label} ${fmtClock(gate.min, cfg.use24Hour)}`);
    t3.font = Font.regularSystemFont(10);
    t3.textOpacity = 0.72;
    t3.lineLimit = 1;
    return widget;
  }

  // Home Screen Widgets
  applySkyBackground(widget, theme);

  // 4. Home Screen — Small (Living Bio Dial + Phase + Next)
  if (family === "small") {
    widget.setPadding(9, 10, 9, 10);
    const dial = widget.addImage(drawLivingBioDial(snap, solar, theme, 240, "countdown"));
    dial.imageSize = new Size(106, 106);
    dial.centerAlignImage();

    widget.addSpacer(4);
    const title = widget.addText(snap.active.name.toUpperCase());
    title.font = Font.boldSystemFont(10);
    title.textColor = new Color(theme.text);
    title.centerAlignText();
    title.lineLimit = 1;

    const sub = widget.addText(snap.bio.state);
    sub.font = Font.mediumSystemFont(9.5);
    sub.textColor = new Color(theme.muted);
    sub.centerAlignText();
    sub.lineLimit = 1;
    return widget;
  }

  // 5A. Home Screen — Medium (Optional "awake" Smart Stack Card Mode!)
  if (family === "medium" && cfg.cardStyle === "awake") {
    widget.setPadding(14, 16, 12, 16);
    const hdr = widget.addStack();
    hdr.layoutHorizontally();
    const ey = hdr.addText("YOUR AWAKE DAY");
    ey.font = Font.boldSystemFont(10);
    ey.textColor = new Color(theme.muted);
    hdr.addSpacer();
    const st = hdr.addText(snap.bio.state);
    st.font = Font.mediumSystemFont(10);
    st.textColor = new Color(theme.sub);

    widget.addSpacer(4);
    const bigRow = widget.addStack();
    bigRow.layoutHorizontally();
    bigRow.bottomAlignContent();
    const pctTxt = bigRow.addText(snap.isAwake ? `${snap.awakePercent}%` : "Resting");
    pctTxt.font = Font.lightSystemFont(32);
    pctTxt.textColor = new Color(theme.text);
    bigRow.addSpacer(8);
    const remTxt = bigRow.addText(
      snap.isAwake ? `${fmtDur(snap.untilSleep)} to sleep` : `${fmtDur(snap.untilWake)} to wake`
    );
    remTxt.font = Font.regularSystemFont(12);
    remTxt.textColor = new Color(theme.sub);

    widget.addSpacer(5);
    const barImg = widget.addImage(drawSegmentedBarImage(snap.awakePercent / 100, activeHex, theme.track, 300, 6, 10));
    barImg.imageSize = new Size(300, 6);

    widget.addSpacer(9);
    const oppRow = widget.addStack();
    oppRow.layoutHorizontally();
    const items = snap.opportunities.slice(0, 3);
    items.forEach((item, idx) => {
      const col = oppRow.addStack();
      col.layoutVertically();
      const lbl = col.addText(item.label);
      lbl.font = Font.mediumSystemFont(10);
      lbl.textColor = new Color(theme.muted);
      const val = col.addText(fmtDur(item.rem));
      val.font = Font.semiboldSystemFont(13);
      val.textColor = new Color(theme.text);
      if (idx < items.length - 1) oppRow.addSpacer();
    });

    return widget;
  }

  // 5B. Home Screen — Medium (Flagship Living Biological Dial + Weather + Capsule Bar)
  if (family === "medium") {
    widget.setPadding(12, 14, 12, 14);
    const row = widget.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();

    const dialImg = row.addImage(drawLivingBioDial(snap, solar, theme, 280, "glyph"));
    dialImg.imageSize = new Size(124, 124);

    row.addSpacer(14);

    const right = row.addStack();
    right.layoutVertically();

    // Header row: Phase name + live weather
    const topRow = right.addStack();
    topRow.layoutHorizontally();
    topRow.centerAlignContent();
    const phaseLbl = topRow.addText(snap.active.name.toUpperCase());
    phaseLbl.font = Font.boldSystemFont(10.5);
    phaseLbl.textColor = new Color(theme.text);
    phaseLbl.lineLimit = 1;
    topRow.addSpacer();
    if (weather) {
      const wLbl = topRow.addText(`${weather.temp}° ${cfg.cityName}`);
      wLbl.font = Font.mediumSystemFont(10);
      wLbl.textColor = new Color(theme.muted);
    }

    right.addSpacer(2);

    // Big remaining countdown
    const cdRow = right.addStack();
    cdRow.layoutHorizontally();
    cdRow.bottomAlignContent();
    const cdVal = cdRow.addText(fmtDur(Math.ceil(snap.active.remaining), true));
    cdVal.font = Font.lightSystemFont(28);
    cdVal.textColor = new Color(theme.text);
    cdRow.addSpacer(5);
    const cdSub = cdRow.addText("left");
    cdSub.font = Font.regularSystemFont(11);
    cdSub.textColor = new Color(theme.muted);

    right.addSpacer(5);

    // Custom Retina rounded-capsule 10-segment bar
    const segImg = right.addImage(drawSegmentedBarImage(snap.active.progress, activeHex, theme.track, 168, 5, 10));
    segImg.imageSize = new Size(168, 5);

    right.addSpacer(6);

    const prompt = right.addText(snap.active.prompt);
    prompt.font = Font.regularSystemFont(11);
    prompt.textColor = new Color(theme.sub);
    prompt.lineLimit = 2;

    right.addSpacer(6);

    const horizonBit = snap.isAwake
      ? `${snap.bio.state} · ${fmtDur(snap.untilSleep)} to sleep`
      : `Recovery · ${fmtDur(snap.untilWake)} to wake`;
    const foot = right.addText(
      cfg.showClockTime ? `${fmtClock(snap.nowMin, cfg.use24Hour)} · Next → ${snap.next.short}` : horizonBit
    );
    foot.font = Font.mediumSystemFont(9.5);
    foot.textColor = new Color(theme.muted);
    foot.lineLimit = 1;

    return widget;
  }

  // 6. Home Screen — Large (Full Living Biological Timepiece + Process C/S Balance + Gates + Opportunities)
  widget.setPadding(15, 16, 13, 16);

  const head = widget.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  const brand = head.addText("RHYTHM");
  brand.font = Font.semiboldSystemFont(10.5);
  brand.textColor = new Color(theme.muted);
  head.addSpacer();
  const wText = weather ? `${weather.temp}° ${weather.label} · ${cfg.cityName}` : cfg.cityName;
  const wNode = head.addText(wText);
  wNode.font = Font.mediumSystemFont(10.5);
  wNode.textColor = new Color(theme.sub);

  widget.addSpacer(8);

  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  const dialLg = top.addImage(drawLivingBioDial(snap, solar, theme, 280, "glyph"));
  dialLg.imageSize = new Size(122, 122);
  top.addSpacer(14);

  const info = top.addStack();
  info.layoutVertically();
  const pName = info.addText(snap.active.name.toUpperCase());
  pName.font = Font.boldSystemFont(11.5);
  pName.textColor = new Color(theme.text);

  const cd = info.addText(fmtDur(Math.ceil(snap.active.remaining), true));
  cd.font = Font.lightSystemFont(29);
  cd.textColor = new Color(theme.text);

  info.addSpacer(3);
  const segLg = info.addImage(drawSegmentedBarImage(snap.active.progress, activeHex, theme.track, 166, 5, 10));
  segLg.imageSize = new Size(166, 5);

  info.addSpacer(5);
  const bioLine = info.addText(snap.bio.state);
  bioLine.font = Font.semiboldSystemFont(10.5);
  bioLine.textColor = new Color(activeHex);

  info.addSpacer(2);
  const nxLg = info.addText(`Next → ${snap.next.name}`);
  nxLg.font = Font.mediumSystemFont(10.5);
  nxLg.textColor = new Color(theme.muted);

  widget.addSpacer(12);

  // Biological Balance (Estimated Process C vs Process S)
  const bioHdr = widget.addStack();
  bioHdr.layoutHorizontally();
  const bhL = bioHdr.addText("BIOLOGICAL BALANCE");
  bhL.font = Font.boldSystemFont(9.5);
  bhL.textColor = new Color(theme.muted);
  bioHdr.addSpacer();
  const bhR = bioHdr.addText(`Alertness ${Math.round(snap.bio.alertness * 100)}% · Pressure ${Math.round(snap.bio.pressure * 100)}%`);
  bhR.font = Font.mediumSystemFont(9.5);
  bhR.textColor = new Color(theme.sub);

  widget.addSpacer(5);
  const m1 = widget.addImage(drawBioMeterBar(snap.bio.alertness, activeHex, theme.track, 304));
  m1.imageSize = new Size(304, 5);
  widget.addSpacer(4);
  const m2 = widget.addImage(drawBioMeterBar(snap.bio.pressure, "#8C84C4", theme.track, 304));
  m2.imageSize = new Size(304, 5);

  widget.addSpacer(9);

  // 3 Biological Gates Row
  const gatesRow = widget.addStack();
  gatesRow.layoutHorizontally();
  snap.bio.gates.forEach((g, idx) => {
    const col = gatesRow.addStack();
    col.layoutVertically();
    const gl = col.addText(g.label);
    gl.font = Font.mediumSystemFont(9.5);
    gl.textColor = new Color(theme.muted);
    const gt = col.addText(fmtClock(g.min, cfg.use24Hour));
    gt.font = Font.semiboldSystemFont(11.5);
    gt.textColor = new Color(theme.text, g.passed ? 0.55 : 0.95);
    if (idx < snap.bio.gates.length - 1) gatesRow.addSpacer();
  });

  widget.addSpacer(10);

  // Awake Day & Remaining Opportunities
  const awakeHdr = widget.addStack();
  awakeHdr.layoutHorizontally();
  const awTitle = awakeHdr.addText(snap.isAwake ? `AWAKE DAY · ${snap.awakePercent}%` : "NOCTURNAL RECOVERY");
  awTitle.font = Font.boldSystemFont(9.5);
  awTitle.textColor = new Color(theme.muted);
  awakeHdr.addSpacer();
  const awHor = awakeHdr.addText(snap.isAwake ? `${fmtDur(snap.untilSleep)} to sleep` : `${fmtDur(snap.untilWake)} to wake`);
  awHor.font = Font.mediumSystemFont(9.5);
  awHor.textColor = new Color(theme.sub);

  widget.addSpacer(5);

  if (snap.opportunities.length > 0) {
    for (const item of snap.opportunities.slice(0, 3)) {
      const oRow = widget.addStack();
      oRow.layoutHorizontally();
      const leftTxt = oRow.addText(`● ${item.label}`);
      leftTxt.font = Font.mediumSystemFont(11.5);
      leftTxt.textColor = new Color(theme.text);
      oRow.addSpacer();
      const durTxt = oRow.addText(fmtDur(item.rem));
      durTxt.font = Font.semiboldSystemFont(11.5);
      durTxt.textColor = new Color(theme.sub);
      widget.addSpacer(3);
    }
  } else {
    const restMsg = widget.addText("Today’s waking windows are complete. Rest deeply.");
    restMsg.font = Font.regularSystemFont(11.5);
    restMsg.textColor = new Color(theme.sub);
  }

  return widget;
}

// -------------------- Entry Point --------------------
async function run() {
  const cfg = resolveConfig();
  const baseSolar = computeSolar(cfg.latitude, cfg.longitude);
  const weather = await loadWeather(cfg);
  const effectiveSolar = weather ? { sunrise: weather.sunrise, sunset: weather.sunset } : baseSolar;
  const snap = computeSnapshot(cfg, effectiveSolar);
  const widget = buildWidget(cfg, snap, effectiveSolar, weather);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await run();
