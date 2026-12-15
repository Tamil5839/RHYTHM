// ============================================================================
// RHYTHM v3 — Personal Biological Timepiece (Full iPhone Widget Suite)
// For the free iOS "Scriptable" app (App Store)
//
// Each iPhone surface is independently conceived for the moment you glance at it:
//   • Lock Screen Inline      -> Pure biological compass above the system clock
//   • Lock Screen Circular    -> Monochrome solar horizon complication + live arc
//   • Lock Screen Rectangular -> Active phase + next biological decision point
//   • Home Screen Small       -> Pure horological 24h watch dial (zero clutter)
//   • Home Screen Medium      -> Bespoke full-canvas timepiece + weather + next gate
//   • Home Screen Medium (awake) -> Living 24h daylight & remaining-opportunity horizon
//   • Home Screen Large       -> Full Chronobiology Atlas (Dial + Process C/S Tide + Opportunities)
//
// Scientific Honesty:
//   Clearly separates Estimated Biology (Borbély Process C/S), Measured Local Solar/Weather,
//   and Planned Schedule. No fake biometric precision.
//
// Per-Widget iOS Parameters (Long-press widget -> Edit Widget -> Parameter):
//   • ""                        -> Uses CONFIG defaults below
//   • "personal"                -> Bengaluru SWE workday/weekend auto-profile
//   • "personal,10:00,02:00"    -> Custom wake & bedtime (handles midnight wrap cleanly)
//   • "awake"                   -> Medium card switches to Living Day Horizon & Opportunities
//   • "personal,awake"          -> Personal rhythm in Horizon & Opportunities mode
//   • "sleep=6.0"               -> Optional last-night sleep hours (adjusts adenosine pressure)
// ============================================================================

const CONFIG = {
  appUrl: "https://tamil5839.github.io/RHYTHM/",
  mode: "reference", // "reference" | "personal"
  wakeTime: "06:00", // HH:MM (24h)
  bedTime: "22:30",  // HH:MM (24h)
  lastNightSleepHours: null, // null = habitual schedule duration; e.g. 6.0 after a short night
  cityName: "Bengaluru",
  latitude: 12.9716,
  longitude: 77.5946,
  showClockTime: false, // Timeless by default
  use24Hour: false,
};

// -------------------- Parameter Resolution --------------------
function resolveConfig() {
  const cfg = { ...CONFIG, cardStyle: "dial", testMinuteOverride: null };
  const raw = (args.widgetParameter || "").trim();
  if (!raw) return cfg;

  const tokens = raw.split(",").map((s) => s.trim()).filter(Boolean);
  let hasCustomWake = false;

  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (low === "personal" || low === "reference") {
      cfg.mode = low;
    } else if (low === "awake" || low === "day" || low === "horizon") {
      cfg.cardStyle = "awake";
    } else if (low.startsWith("sleep=")) {
      const h = parseFloat(low.slice(6));
      if (!isNaN(h) && h >= 3 && h <= 12) cfg.lastNightSleepHours = h;
    } else if (low.startsWith("sim=")) {
      const hm = low.slice(4);
      if (/^\d{1,2}:\d{2}$/.test(hm)) cfg.testMinuteOverride = parseHM(hm);
    } else if (/^\d{1,2}:\d{2}$/.test(tok)) {
      if (!hasCustomWake) {
        cfg.wakeTime = tok;
        hasCustomWake = true;
      } else {
        cfg.bedTime = tok;
      }
    }
  }

  if (cfg.mode === "personal" && !hasCustomWake) {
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
  if (m === 0 && !padded) return `${hs}h`;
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

function progressFilament(progress, total = 10) {
  const filled = Math.max(1, Math.min(total, Math.round(progress * total)));
  return "▰".repeat(filled) + "▱".repeat(total - filled);
}

// -------------------- Phase Templates --------------------
const REFERENCE_PHASES = [
  { id: "r1", name: "Morning Reset", short: "Morning", prompt: "Step into daylight and anchor your mind.", start: 360, end: 540, color: "#E2A32F", night: "#F2BE54", cat: "wake" },
  { id: "r2", name: "Deep Focus", short: "Focus", prompt: "Solve difficult problems. Build something.", start: 540, end: 720, color: "#2B7EC0", night: "#58A6E8", cat: "focus" },
  { id: "r3", name: "Recharge", short: "Recharge", prompt: "Lunch, unhurried movement, and mental reset.", start: 720, end: 900, color: "#4E986E", night: "#73C093", cat: "recharge" },
  { id: "r4", name: "Physical Activity", short: "Activity", prompt: "Move your body and restore momentum.", start: 900, end: 1080, color: "#DF7332", night: "#F29457", cat: "movement" },
  { id: "r5", name: "Evening Relaxation", short: "Relax", prompt: "Unwind and let the workday dissolve.", start: 1080, end: 1260, color: "#D45554", night: "#E87A78", cat: "personal" },
  { id: "r6", name: "Digital Sunset", short: "Sunset", prompt: "Dim screens. Read and quiet your mind.", start: 1260, end: 1350, color: "#7B71B0", night: "#A29AD4", cat: "winddown" },
  { id: "r7", name: "Sleep & Recovery", short: "Recovery", prompt: "Deep rest. Let your body repair.", start: 1350, end: 360, color: "#283D6B", night: "#4966A3", cat: "sleep", isSleep: true },
];

const PERSONAL_WEEKDAY = [
  { id: "p1", name: "Wake & Reset", short: "Wake", prompt: "Morning light, freshen up, and breakfast.", start: 480, end: 540, color: "#E2A32F", night: "#F2BE54", cat: "wake" },
  { id: "p2", name: "Preparation", short: "Prep", prompt: "Get ready and commute calmly.", start: 540, end: 630, color: "#C49742", night: "#DFB664", cat: "wake" },
  { id: "p3", name: "Deep Focus", short: "Focus", prompt: "Architecture, coding, and hard problems.", start: 630, end: 780, color: "#2B7EC0", night: "#58A6E8", cat: "focus" },
  { id: "p4", name: "Recharge", short: "Recharge", prompt: "Lunch and a gentle walk outside.", start: 780, end: 840, color: "#4E986E", night: "#73C093", cat: "recharge" },
  { id: "p5", name: "Light Work", short: "Light Work", prompt: "Reviews, testing, and collaborative flow.", start: 840, end: 960, color: "#478AA4", night: "#6EB2CC", cat: "focus" },
  { id: "p6", name: "Second Focus", short: "Focus II", prompt: "Ship features and close open loops.", start: 960, end: 1140, color: "#256EAE", night: "#4E98D9", cat: "focus" },
  { id: "p7", name: "Movement", short: "Move", prompt: "Leave work behind — commute, lift, or run.", start: 1140, end: 1230, color: "#DF7332", night: "#F29457", cat: "movement" },
  { id: "p8", name: "Relaxation", short: "Relax", prompt: "Dinner and unhurried personal time.", start: 1230, end: 1320, color: "#D45554", night: "#E87A78", cat: "personal" },
  { id: "p9", name: "Creation", short: "Create", prompt: "AI experiments and personal projects.", start: 1320, end: 1380, color: "#C36889", night: "#DE8EAD", cat: "personal" },
  { id: "p10", name: "Digital Sunset", short: "Sunset", prompt: "Put the phone down. Read and slow down.", start: 1380, end: 0, color: "#7B71B0", night: "#A29AD4", cat: "winddown" },
  { id: "p11", name: "Recovery", short: "Recovery", prompt: "Deep sleep. Restore focus for tomorrow.", start: 0, end: 480, color: "#283D6B", night: "#4966A3", cat: "sleep", isSleep: true },
];

const PERSONAL_WEEKEND = [
  { id: "w1", name: "Slow Morning", short: "Morning", prompt: "Coffee, sunlight, and no rush.", start: 540, end: 660, color: "#E2A32F", night: "#F2BE54", cat: "wake" },
  { id: "w2", name: "Personal Flow", short: "Flow", prompt: "Deep reading, projects, or learning.", start: 660, end: 810, color: "#2B7EC0", night: "#58A6E8", cat: "focus" },
  { id: "w3", name: "Lunch & Recharge", short: "Recharge", prompt: "A proper meal, rest, or friends.", start: 810, end: 960, color: "#4E986E", night: "#73C093", cat: "recharge" },
  { id: "w4", name: "Outdoors & Move", short: "Move", prompt: "Long walk, sport, or exploring outside.", start: 960, end: 1110, color: "#DF7332", night: "#F29457", cat: "movement" },
  { id: "w5", name: "Evening Unwind", short: "Evening", prompt: "Dinner, music, or quiet companionship.", start: 1110, end: 1320, color: "#D45554", night: "#E87A78", cat: "personal" },
  { id: "w6", name: "Evening Spark", short: "Create", prompt: "Light tinkering or journaling.", start: 1320, end: 1410, color: "#C36889", night: "#DE8EAD", cat: "personal" },
  { id: "w7", name: "Digital Sunset", short: "Sunset", prompt: "Warm light, book in hand, screens asleep.", start: 1410, end: 30, color: "#7B71B0", night: "#A29AD4", cat: "winddown" },
  { id: "w8", name: "Deep Recovery", short: "Recovery", prompt: "Full nocturnal recovery.", start: 30, end: 540, color: "#283D6B", night: "#4966A3", cat: "sleep", isSleep: true },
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

// -------------------- Borbély Two-Process Biophysical Engine (Estimated) --------------------
function circularHourDist(h1, h2) {
  const d = Math.abs(h1 - h2) % 24;
  return d > 12 ? 24 - d : d;
}

function evalBioPoint(tMin, wakeMin, awakeSpanMin, sleepHours) {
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
  const s0 = Math.min(0.46, Math.max(0.08, 0.12 + Math.max(0, 7.8 - sleepHours) * 0.085));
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
  const nowMin =
    cfg.testMinuteOverride !== null
      ? cfg.testMinuteOverride
      : now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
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
  const habitualSleepH = (DAY_MIN - awakeTotal) / 60;
  const sleepHours = cfg.lastNightSleepHours !== null ? cfg.lastNightSleepHours : habitualSleepH;
  const sleepDebtH = Math.max(0, Math.round((habitualSleepH - sleepHours) * 10) / 10);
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
    return { ...p, dur, startOff, endOff, status, elapsed, remaining, progress };
  });

  const activeIdx = Math.max(0, phases.findIndex((p) => p.status === "active"));
  const active = phases[activeIdx];
  const next = phases[(activeIdx + 1) % phases.length];
  const isAwake = !active.isSleep && nowOff < awakeTotal;

  // Biological state + 72-point 24h curve + awake-span tide curve
  const bioNow = evalBioPoint(nowMin, wakeMin, awakeTotal, sleepHours);
  const bioState = classifyBioState(nowMin, wakeMin, awakeTotal, bioNow.readiness, bioNow.processS);
  const bioCurve = [];
  for (let i = 0; i < 72; i++) {
    const m = i * 20;
    const pt = evalBioPoint(m, wakeMin, awakeTotal, sleepHours);
    bioCurve.push({ min: m, readiness: pt.readiness, c: pt.processC, s: pt.processS });
  }

  // Wake-anchored tide samples (48 points spanning waking day for Large Atlas graph)
  const tideCurve = [];
  for (let i = 0; i <= 48; i++) {
    const off = (awakeTotal * i) / 48;
    const m = modDay(wakeMin + off);
    const pt = evalBioPoint(m, wakeMin, awakeTotal, sleepHours);
    tideCurve.push({ frac: i / 48, min: m, c: pt.processC, s: pt.processS, readiness: pt.readiness });
  }

  // Three Biological Gates
  const srOff = offsetFrom(solar.sunrise, wakeMin);
  const lightMin = srOff > 0 && srOff < 180 ? solar.sunrise : wakeMin;
  const lightOff = offsetFrom(lightMin, wakeMin);
  const caffMin = modDay(bedMin - 540);
  const caffOff = offsetFrom(caffMin, wakeMin);
  const dlmoMin = modDay(bedMin - 120);
  const dlmoOff = offsetFrom(dlmoMin, wakeMin);

  const gates = [
    {
      id: "light",
      label: "Light Anchor",
      short: "Light",
      min: lightMin,
      off: lightOff,
      color: "#E8B24A",
      active: nowOff >= lightOff && nowOff < lightOff + 90,
      passed: nowOff >= lightOff + 90,
      minsUntil: nowOff < lightOff ? lightOff - nowOff : nowOff < lightOff + 90 ? lightOff + 90 - nowOff : DAY_MIN - nowOff + lightOff,
    },
    {
      id: "caffeine",
      label: "Caffeine Cutoff",
      short: "Caffeine",
      min: caffMin,
      off: caffOff,
      color: "#C78652",
      active: Math.abs(nowOff - caffOff) <= 25,
      passed: nowOff >= caffOff && nowOff < awakeTotal,
      minsUntil: nowOff < caffOff ? caffOff - nowOff : DAY_MIN - nowOff + caffOff,
    },
    {
      id: "dlmo",
      label: "Melatonin Rise",
      short: "Melatonin",
      min: dlmoMin,
      off: dlmoOff,
      color: "#8C84C4",
      active: nowOff >= dlmoOff && nowOff < awakeTotal,
      passed: nowOff >= awakeTotal,
      minsUntil: nowOff < dlmoOff ? dlmoOff - nowOff : nowOff < awakeTotal ? awakeTotal - nowOff : DAY_MIN - nowOff + dlmoOff,
    },
  ];

  // Pick the single most meaningful NEXT biological inflection for Lock Screen & Medium
  let nextInflection = `Next → ${next.short}`;
  const activeGate = gates.find((g) => g.active);
  const soonGate = gates.find((g) => !g.passed && !g.active && g.minsUntil <= 90);
  if (activeGate && activeGate.id === "light") {
    nextInflection = `Morning light open · ${fmtDur(activeGate.minsUntil)} left`;
  } else if (activeGate && activeGate.id === "dlmo") {
    nextInflection = `Dim lights · Sleep in ${fmtDur(activeGate.minsUntil)}`;
  } else if (soonGate && soonGate.id === "caffeine") {
    nextInflection = `Caffeine cutoff in ${fmtDur(soonGate.minsUntil)}`;
  } else if (soonGate && soonGate.id === "dlmo") {
    nextInflection = `Melatonin rise in ${fmtDur(soonGate.minsUntil)}`;
  } else if (sleepDebtH >= 1.2 && isAwake) {
    nextInflection = `~${sleepDebtH}h sleep debt · Protect recharge`;
  }

  // Remaining opportunities
  const oppMeta = {
    focus: ["Focus", "#2B7EC0"],
    movement: ["Fitness", "#DF7332"],
    recharge: ["Recharge", "#4E986E"],
    personal: ["Personal", "#D45554"],
    winddown: ["Wind down", "#7B71B0"],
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
    nowOff,
    wakeMin,
    bedMin,
    awakeTotal,
    phases,
    awakePhases: phases.filter((p) => !p.isSleep),
    active,
    next,
    isAwake,
    sinceWaking: isAwake ? nowOff : 0,
    untilSleep: isAwake ? Math.max(0, awakeTotal - nowOff) : 0,
    asleep: isAwake ? 0 : Math.max(0, nowOff - awakeTotal),
    untilWake: isAwake ? 0 : Math.max(0, DAY_MIN - nowOff),
    awakePercent: isAwake ? Math.min(100, Math.max(0, Math.round((nowOff / awakeTotal) * 100))) : 100,
    opportunities,
    nextInflection,
    bio: {
      alertness: bioNow.processC,
      pressure: bioNow.processS,
      readiness: bioNow.readiness,
      state: bioState,
      sleepDebtH,
      curve: bioCurve,
      tideCurve,
      gates,
      nextGate: activeGate || gates.find((g) => !g.passed) || gates[0],
    },
  };
}

// -------------------- Solar & Continuous Atmospheric Sky Palette --------------------
function computeSolar(lat, lon) {
  const now = new Date();
  const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const g = ((2 * Math.PI) / 365) * (doy - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const latR = (lat * Math.PI) / 180;
  const cosHa = Math.max(-0.99, Math.min(0.99, Math.cos((90.833 * Math.PI) / 180) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl)));
  const ha = (Math.acos(cosHa) * 180) / Math.PI;
  const browserTz = -now.getTimezoneOffset();
  const lonTz = Math.round(lon / 15) * 60;
  const tzOffset =
    Math.abs(browserTz - lonTz) <= 150
      ? browserTz
      : lat >= 6 && lat <= 38 && lon >= 68 && lon <= 98
        ? 330
        : lonTz;
  const noon = modDay(720 - 4 * lon - eq + tzOffset);
  return { sunrise: Math.round(modDay(noon - 4 * ha)), sunset: Math.round(modDay(noon + 4 * ha)), daylight: Math.round(8 * ha) };
}

function rgbToHex(rgb) {
  return "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

function lerpRgb(a, b, t) {
  const k = t * t * (3 - 2 * t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function computeSkyTheme(nowMin, solar) {
  const sr = solar.sunrise;
  const ss = solar.sunset;
  const noon = Math.round((sr + ss) / 2);

  const stops = [
    { min: 0, top: [8, 13, 24], bot: [16, 25, 44], d: 1, stars: 0.72 },
    { min: Math.max(60, sr - 65), top: [11, 17, 32], bot: [25, 35, 58], d: 0.96, stars: 0.58 },
    { min: Math.max(85, sr - 14), top: [26, 35, 62], bot: [62, 52, 74], d: 0.88, stars: 0.25 },
    { min: sr + 8, top: [248, 240, 224], bot: [241, 218, 184], d: 0, stars: 0 },
    { min: sr + 120, top: [249, 246, 238], bot: [237, 232, 218], d: 0, stars: 0 },
    { min: noon, top: [242, 247, 253], bot: [226, 237, 248], d: 0, stars: 0 },
    { min: Math.max(noon + 80, ss - 65), top: [249, 242, 228], bot: [242, 220, 192], d: 0, stars: 0 },
    { min: Math.max(noon + 100, ss - 6), top: [251, 236, 212], bot: [242, 204, 164], d: 0, stars: 0 },
    { min: ss + 14, top: [22, 30, 54], bot: [58, 44, 68], d: 0.92, stars: 0.34 },
    { min: Math.min(1410, ss + 80), top: [11, 17, 30], bot: [23, 33, 54], d: 0.98, stars: 0.64 },
    { min: 1440, top: [8, 13, 24], bot: [16, 25, 44], d: 1, stars: 0.72 },
  ].sort((a, b) => a.min - b.min);

  let prev = stops[0];
  let next = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (nowMin >= stops[i].min && nowMin <= stops[i + 1].min) {
      prev = stops[i];
      next = stops[i + 1];
      break;
    }
  }
  const t = Math.max(0, Math.min(1, (nowMin - prev.min) / Math.max(1, next.min - prev.min)));
  const top = lerpRgb(prev.top, next.top, t);
  const bot = lerpRgb(prev.bot, next.bot, t);
  const isDark = prev.d + (next.d - prev.d) * t >= 0.48;
  const starOpacity = prev.stars + (next.stars - prev.stars) * t;

  return {
    isDark,
    bgTop: rgbToHex(top),
    bgBot: rgbToHex(bot),
    text: isDark ? "#F5F8FD" : "#151A24",
    sub: isDark ? "#CFDCEF" : "#424D60",
    muted: isDark ? "#96A8C7" : "#677387",
    track: isDark ? "#FFFFFF" : "#161B24",
    face: isDark ? "#0D1528" : "#FFFFFF",
    cardFill: isDark ? "#17223B" : "#FFFFFF",
    starOpacity,
  };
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
  const cachePath = fm.joinPath(fm.cacheDirectory(), "rhythm_widget_v3_weather.json");
  let cached = null;

  if (fm.fileExists(cachePath)) {
    try {
      cached = JSON.parse(fm.readString(cachePath));
      if (cached && Date.now() - cached.fetchedAt < 20 * 60 * 1000) return cached;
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
    const parseIso = (iso, fb) => {
      if (!iso || !iso.includes("T")) return fb;
      const [h, m] = iso.split("T")[1].split(":").map((x) => parseInt(x, 10));
      return isNaN(h) ? fb : modDay(h * 60 + (m || 0));
    };
    const fb = computeSolar(cfg.latitude, cfg.longitude);
    const isDay = Boolean(cur.is_day);
    const fresh = {
      temp: Math.round(cur.temperature_2m ?? 25),
      label: wmoToLabel(cur.weather_code ?? 0, isDay),
      isDay,
      sunrise: parseIso(daily.sunrise?.[0], fb.sunrise),
      sunset: parseIso(daily.sunset?.[0], fb.sunset),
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

// -------------------- Horology Drawing Primitives --------------------
function polarPt(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return new Point(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
}

function addAnnularSector(dc, cx, cy, rIn, rOut, startDeg, sweepDeg, fillHex, alpha) {
  const steps = Math.max(4, Math.ceil(sweepDeg / 1.8));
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
  const steps = Math.max(4, Math.ceil(sweepDeg / 2));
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

function drawRoundedPill(dc, x, y, w, h, hex, alpha, radius = null) {
  const r = radius !== null ? radius : h / 2;
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), r, r);
  dc.addPath(p);
  dc.setFillColor(new Color(hex, alpha));
  dc.fillPath();
}

function drawNightStars(dc, w, h, starOpacity, skyLimitRatio = 1.0) {
  if (starOpacity <= 0.05) return;
  const pts = [
    [0.08, 0.14, 1.1], [0.18, 0.08, 0.85], [0.31, 0.12, 1.0], [0.46, 0.07, 0.9],
    [0.64, 0.11, 1.15], [0.81, 0.09, 0.9], [0.92, 0.18, 1.05], [0.12, 0.86, 0.85],
    [0.88, 0.82, 0.95], [0.54, 0.22, 0.75], [0.74, 0.28, 0.8],
  ];
  for (const [fx, fy, r] of pts) {
    if (fy > skyLimitRatio) continue;
    dc.setFillColor(new Color("#E6EEFF", starOpacity * 0.72));
    dc.fillEllipse(new Rect(w * fx - r, h * fy - r, r * 2, r * 2));
  }
}

/** Bespoke geometric vector phase glyphs (zero platform emojis) */
function drawPhaseGlyph(dc, cat, cx, cy, r, hex, alpha = 0.96) {
  const lw = Math.max(1.35, r * 0.17);
  dc.setStrokeColor(new Color(hex, alpha));
  dc.setFillColor(new Color(hex, alpha));
  dc.setLineWidth(lw);

  if (cat === "focus") {
    dc.strokeEllipse(new Rect(cx - r * 0.82, cy - r * 0.82, r * 1.64, r * 1.64));
    dc.strokeEllipse(new Rect(cx - r * 0.28, cy - r * 0.28, r * 0.56, r * 0.56));
    for (const deg of [0, 90, 180, 270]) {
      const p = new Path();
      p.move(polarPt(cx, cy, r * 0.85, deg));
      p.addLine(polarPt(cx, cy, r * 1.12, deg));
      dc.addPath(p);
      dc.strokePath();
    }
    return;
  }

  if (cat === "wake" || cat === "personal") {
    const hY = cy + r * 0.34;
    const hp = new Path();
    hp.move(new Point(cx - r, hY));
    hp.addLine(new Point(cx + r, hY));
    dc.addPath(hp);
    dc.strokePath();
    drawArcStroke(dc, cx, hY, r * 0.54, 270, 180, hex, alpha, lw);
    if (cat === "wake") {
      const rp = new Path();
      rp.move(new Point(cx, cy - r * 0.92));
      rp.addLine(new Point(cx, cy - r * 0.62));
      dc.addPath(rp);
      dc.strokePath();
    }
    return;
  }

  if (cat === "movement") {
    const p = new Path();
    p.move(new Point(cx - r, cy + r * 0.1));
    p.addLine(new Point(cx - r * 0.45, cy + r * 0.1));
    p.addLine(new Point(cx - r * 0.14, cy - r * 0.7));
    p.addLine(new Point(cx + r * 0.24, cy + r * 0.64));
    p.addLine(new Point(cx + r * 0.54, cy + r * 0.1));
    p.addLine(new Point(cx + r, cy + r * 0.1));
    dc.addPath(p);
    dc.strokePath();
    return;
  }

  if (cat === "sleep") {
    drawArcStroke(dc, cx, cy, r * 0.7, 25, 225, hex, alpha, lw * 1.15);
    dc.fillEllipse(new Rect(cx + r * 0.26, cy - r * 0.66, r * 0.26, r * 0.26));
    return;
  }

  if (cat === "winddown") {
    const p = new Path();
    p.move(new Point(cx - r * 0.85, cy - r * 0.4));
    p.addLine(new Point(cx, cy - r * 0.1));
    p.addLine(new Point(cx + r * 0.85, cy - r * 0.4));
    p.addLine(new Point(cx + r * 0.85, cy + r * 0.5));
    p.addLine(new Point(cx, cy + r * 0.72));
    p.addLine(new Point(cx - r * 0.85, cy + r * 0.5));
    p.closeSubpath();
    dc.addPath(p);
    dc.strokePath();
    return;
  }

  // Recharge: organic leaf silhouette
  const lp = new Path();
  lp.move(new Point(cx - r * 0.68, cy + r * 0.64));
  lp.addLine(new Point(cx + r * 0.64, cy - r * 0.62));
  dc.addPath(lp);
  dc.strokePath();
  dc.strokeEllipse(new Rect(cx - r * 0.66, cy - r * 0.66, r * 1.32, r * 1.32));
}

/** Draw the sculpted 24-hour Living Biological Dial directly onto any DrawContext at (cx, cy, diameter) */
function drawHorologicalDialOn(dc, snap, solar, theme, cx, cy, diameter, centerMode) {
  const s = diameter / 280;
  const activeHex = theme.isDark ? snap.active.night : snap.active.color;

  const bezelR = 135 * s;
  const solarR = 129 * s;
  const gateR = 119 * s;
  const rInBase = 92 * s;
  const rOutBase = 112 * s;
  const rInAct = 89 * s;
  const rOutAct = 116 * s;
  const bioBaseR = 74 * s;
  const bioAmpR = 12 * s;
  const faceR = 71 * s;

  // 1. Machined hairline bezel
  dc.setStrokeColor(new Color(theme.track, theme.isDark ? 0.13 : 0.09));
  dc.setLineWidth(1 * s);
  dc.strokeEllipse(new Rect(cx - bezelR, cy - bezelR, bezelR * 2, bezelR * 2));

  // 2. Real local sunrise-to-sunset golden solar daylight arc
  const srAngle = dialAngle(solar.sunrise);
  const dlSweep = (cycDur(solar.sunrise, solar.sunset) / DAY_MIN) * 360;
  drawArcStroke(dc, cx, cy, solarR, srAngle, dlSweep, "#E8A642", theme.isDark ? 0.64 : 0.88, 2.2 * s);

  // Subtle 24h chapter ticks (cardinals slightly longer)
  for (let i = 0; i < 24; i++) {
    const deg = i * 15;
    const isCard = i % 6 === 0;
    const p = new Path();
    p.move(polarPt(cx, cy, 118 * s, deg));
    p.addLine(polarPt(cx, cy, (isCard ? 124.5 : 121.5) * s, deg));
    dc.addPath(p);
    dc.setStrokeColor(new Color(theme.track, isCard ? 0.36 : 0.14));
    dc.setLineWidth((isCard ? 1.5 : 0.9) * s);
    dc.strokePath();
  }

  // 3. Colored 24h circadian phase arcs
  const gap = snap.phases.length > 8 ? 1.5 : 2.1;
  for (const p of snap.phases) {
    const st = dialAngle(p.start) + gap / 2;
    const sw = Math.max(1, (p.dur / DAY_MIN) * 360 - gap);
    const isA = p.status === "active";
    const hex = theme.isDark ? p.night : p.color;
    const alpha = isA ? 0.98 : p.status === "completed" ? (theme.isDark ? 0.2 : 0.22) : (theme.isDark ? 0.46 : 0.62);
    addAnnularSector(dc, cx, cy, isA ? rInAct : rInBase, isA ? rOutAct : rOutBase, st, sw, hex, alpha);
  }

  // Active phase delicate white elapsed filament
  const actSt = dialAngle(snap.active.start) + gap / 2;
  const actSw = Math.max(1, ((snap.active.dur / DAY_MIN) * 360 - gap) * snap.active.progress);
  drawArcStroke(dc, cx, cy, rInAct + 1.8 * s, actSt, actSw, "#FFFFFF", 0.8, 2.2 * s);

  // 4. Three Biological Gate Jewels on bezel (Light Anchor, Caffeine Cutoff, Melatonin Rise)
  for (const g of snap.bio.gates) {
    const gp = polarPt(cx, cy, gateR, dialAngle(g.min));
    const gr = (g.active ? 3.8 : g.passed ? 2.3 : 3.1) * s;
    if (g.active) {
      dc.setFillColor(new Color(g.color, 0.28));
      dc.fillEllipse(new Rect(gp.x - gr * 1.9, gp.y - gr * 1.9, gr * 3.8, gr * 3.8));
    }
    dc.setFillColor(new Color(g.color, g.passed ? 0.45 : 0.98));
    dc.fillEllipse(new Rect(gp.x - gr, gp.y - gr, gr * 2, gr * 2));
    dc.setStrokeColor(new Color(theme.isDark ? "#080D18" : "#FFFFFF", 0.95));
    dc.setLineWidth(1.1 * s);
    dc.strokeEllipse(new Rect(gp.x - gr, gp.y - gr, gr * 2, gr * 2));
  }

  // 5. Living Borbély Biological Readiness Ribbon inside the phase ring
  const bioPath = new Path();
  snap.bio.curve.forEach((pt, idx) => {
    const p = polarPt(cx, cy, bioBaseR + pt.readiness * bioAmpR, dialAngle(pt.min));
    if (idx === 0) bioPath.move(p);
    else bioPath.addLine(p);
  });
  bioPath.closeSubpath();
  dc.addPath(bioPath);
  dc.setFillColor(new Color(activeHex, theme.isDark ? 0.17 : 0.13));
  dc.fillPath();
  dc.addPath(bioPath);
  dc.setStrokeColor(new Color(theme.track, theme.isDark ? 0.44 : 0.28));
  dc.setLineWidth(1.35 * s);
  dc.strokePath();

  // 6. Recessed sapphire crystal inner face
  const faceRect = new Rect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
  dc.setFillColor(new Color(theme.face, theme.isDark ? 0.9 : 0.84));
  dc.fillEllipse(faceRect);
  dc.setStrokeColor(new Color(theme.track, theme.isDark ? 0.14 : 0.1));
  dc.setLineWidth(1 * s);
  dc.strokeEllipse(faceRect);

  // 7. Moving current-time radial pointer & sun/moon jewel
  const nowAng = dialAngle(snap.nowMin);
  const needle = new Path();
  needle.move(polarPt(cx, cy, rInAct - 3.5 * s, nowAng));
  needle.addLine(polarPt(cx, cy, rOutAct + 5.5 * s, nowAng));
  dc.addPath(needle);
  dc.setStrokeColor(new Color(theme.isDark ? "#F7F9FC" : "#151A24", 0.98));
  dc.setLineWidth(2.6 * s);
  dc.strokePath();

  const orbR = 4.6 * s;
  const orb = polarPt(cx, cy, rOutAct + 1.5 * s, nowAng);
  dc.setFillColor(new Color(theme.isDark ? "#DCE6FA" : "#FFF6DD", 1));
  dc.fillEllipse(new Rect(orb.x - orbR, orb.y - orbR, orbR * 2, orbR * 2));
  dc.setStrokeColor(new Color(theme.isDark ? "#080D18" : "#FFFFFF", 1));
  dc.setLineWidth(1.5 * s);
  dc.strokeEllipse(new Rect(orb.x - orbR, orb.y - orbR, orbR * 2, orbR * 2));

  // 8. Center Face Typography
  dc.setTextAlignedCenter();
  if (centerMode === "small-hero") {
    drawPhaseGlyph(dc, snap.active.cat, cx, cy - 31 * s, 11 * s, activeHex, 0.98);

    dc.setFont(Font.lightSystemFont(29 * s));
    dc.setTextColor(new Color(theme.text, 0.96));
    dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining), true), new Rect(cx - 64 * s, cy - 11 * s, 128 * s, 34 * s));

    dc.setFont(Font.semiboldSystemFont(9.5 * s));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect(snap.active.short.toUpperCase(), new Rect(cx - 56 * s, cy + 25 * s, 112 * s, 16 * s));
  } else {
    drawPhaseGlyph(dc, snap.active.cat, cx, cy - 12 * s, 17 * s, activeHex, 0.98);

    dc.setFont(Font.semiboldSystemFont(13 * s));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect(snap.isAwake ? `${snap.awakePercent}% day` : "Rest", new Rect(cx - 50 * s, cy + 17 * s, 100 * s, 18 * s));
  }
}

function drawCapsuleBarOn(dc, x, y, w, h, progress, fillHex, trackHex, count = 10) {
  const filled = Math.max(1, Math.min(count, Math.round(progress * count)));
  const gap = 3.5;
  const segW = (w - gap * (count - 1)) / count;
  for (let i = 0; i < count; i++) {
    drawRoundedPill(dc, x + i * (segW + gap), y, segW, h, i < filled ? fillHex : trackHex, i < filled ? 0.96 : 0.14);
  }
}

// -------------------- Surface-Specific Full-Canvas Renderers --------------------

/** 1. Lock Screen Circular (76x76 logical): Pure Solar Horizon Complication */
function renderLockCircular(snap) {
  const S = 148;
  const cx = S / 2;
  const cy = S / 2;
  const dc = new DrawContext();
  dc.size = new Size(S, S);
  dc.opaque = false;
  dc.respectScreenScale = true;

  // Faint horizon bisecting daylight (top) and night (bottom)
  const hLine = new Path();
  hLine.move(new Point(18, cy));
  hLine.addLine(new Point(S - 18, cy));
  dc.addPath(hLine);
  dc.setStrokeColor(new Color("#FFFFFF", 0.16));
  dc.setLineWidth(1.5);
  dc.strokePath();

  // Outer 24h track + illuminated active phase segment
  drawArcStroke(dc, cx, cy, 62, 0, 359, "#FFFFFF", 0.24, 9);
  const actStart = dialAngle(snap.active.start);
  const actSweep = Math.max(10, (snap.active.dur / DAY_MIN) * 360);
  drawArcStroke(dc, cx, cy, 62, actStart, actSweep, "#FFFFFF", 0.96, 9);

  // Moving jewel dot
  const orb = polarPt(cx, cy, 62, dialAngle(snap.nowMin));
  dc.setFillColor(new Color("#FFFFFF", 1));
  dc.fillEllipse(new Rect(orb.x - 6.5, orb.y - 6.5, 13, 13));

  // Center glyph + countdown
  drawPhaseGlyph(dc, snap.active.cat, cx, cy - 17, 13, "#FFFFFF", 0.96);
  dc.setTextAlignedCenter();
  dc.setFont(Font.semiboldSystemFont(18));
  dc.setTextColor(new Color("#FFFFFF", 0.98));
  dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining)), new Rect(cx - 48, cy + 8, 96, 24));
  return dc.getImage();
}

/** 2. Home Screen Small (158x158): Pure Horological Watch Dial (Zero Clutter) */
function renderSmallDialCanvas(snap, solar, theme) {
  const W = 158;
  const H = 158;
  const dc = new DrawContext();
  dc.size = new Size(W, H);
  dc.opaque = false;
  dc.respectScreenScale = true;

  drawNightStars(dc, W, H, theme.starOpacity);
  drawHorologicalDialOn(dc, snap, solar, theme, W / 2, H / 2 - 4, 132, "small-hero");

  // Single ultra-quiet whisper at bottom: biological state or next phase
  dc.setTextAlignedCenter();
  dc.setFont(Font.mediumSystemFont(8.5));
  dc.setTextColor(new Color(theme.muted, 0.92));
  dc.drawTextInRect(snap.bio.state, new Rect(10, H - 15, W - 20, 12));
  return dc.getImage();
}

/** 3A. Home Screen Medium — Flagship Biological Timepiece (338x158) */
function renderMediumDialCanvas(cfg, snap, solar, weather, theme) {
  const W = 338;
  const H = 158;
  const dc = new DrawContext();
  dc.size = new Size(W, H);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const activeHex = theme.isDark ? snap.active.night : snap.active.color;

  drawNightStars(dc, W, H, theme.starOpacity);

  // Left: Sculpted 24h Biological Dial
  drawHorologicalDialOn(dc, snap, solar, theme, 76, H / 2, 130, "glyph");

  // Right: Museum-grade typographic hierarchy
  const rx = 154;
  const rw = W - rx - 14;

  // Top row: Phase name + subtle live weather right-aligned
  dc.setTextAlignedLeft();
  dc.setFont(Font.boldSystemFont(9.5));
  dc.setTextColor(new Color(theme.text, 0.92));
  dc.drawTextInRect(snap.active.name.toUpperCase(), new Rect(rx, 16, rw - 64, 14));

  if (weather) {
    dc.setTextAlignedRight();
    dc.setFont(Font.mediumSystemFont(9.5));
    dc.setTextColor(new Color(theme.muted, 0.94));
    dc.drawTextInRect(`${weather.temp}° ${cfg.cityName}`, new Rect(rx + rw - 92, 16, 92, 14));
  }

  // Hero countdown (full width — zero collision with biological state)
  dc.setTextAlignedLeft();
  dc.setFont(Font.lightSystemFont(29));
  dc.setTextColor(new Color(theme.text, 0.98));
  dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining), true), new Rect(rx, 31, rw, 34));

  // Crisp 10-capsule vector progress bar
  drawCapsuleBarOn(dc, rx, 69, rw, 4.5, snap.active.progress, activeHex, theme.track, 10);

  // Biological state subtitle in active phase hue
  dc.setTextAlignedLeft();
  dc.setFont(Font.semiboldSystemFont(9.5));
  dc.setTextColor(new Color(activeHex, 0.96));
  dc.drawTextInRect(snap.bio.state, new Rect(rx, 79, rw, 13));

  // Action prompt (clean 2-line max)
  dc.setFont(Font.regularSystemFont(10.5));
  dc.setTextColor(new Color(theme.sub, 0.92));
  dc.drawTextInRect(snap.active.prompt, new Rect(rx, 94, rw, 28));

  // Subtle hairline divider + Next biological inflection
  drawRoundedPill(dc, rx, 128, rw, 0.8, theme.track, 0.1, 0);
  dc.setFont(Font.mediumSystemFont(9.5));
  dc.setTextColor(new Color(theme.muted, 0.94));
  const bottomLine = cfg.showClockTime
    ? `${fmtClock(snap.nowMin, cfg.use24Hour)} · ${snap.nextInflection}`
    : snap.nextInflection;
  dc.drawTextInRect(bottomLine, new Rect(rx, 134, rw, 14));

  return dc.getImage();
}

/** 3B. Home Screen Medium — Living Day Horizon & Remaining Opportunities (338x158, parameter="awake") */
function renderMediumHorizonCanvas(cfg, snap, theme) {
  const W = 338;
  const H = 158;
  const dc = new DrawContext();
  dc.size = new Size(W, H);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const activeHex = theme.isDark ? snap.active.night : snap.active.color;

  drawNightStars(dc, W, H, theme.starOpacity);

  const px = 16;
  const pw = W - 32;

  // Header
  dc.setTextAlignedLeft();
  dc.setFont(Font.boldSystemFont(9.5));
  dc.setTextColor(new Color(theme.muted, 0.92));
  dc.drawTextInRect(snap.isAwake ? "YOUR AWAKE HORIZON" : "NOCTURNAL RECOVERY", new Rect(px, 14, 160, 14));

  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(9.5));
  dc.setTextColor(new Color(activeHex, 0.95));
  dc.drawTextInRect(snap.bio.state, new Rect(px + 140, 14, pw - 140, 14));

  // Hero percentage + remaining before sleep
  dc.setTextAlignedLeft();
  dc.setFont(Font.lightSystemFont(30));
  dc.setTextColor(new Color(theme.text, 0.98));
  dc.drawTextInRect(snap.isAwake ? `${snap.awakePercent}%` : "Resting", new Rect(px, 30, 120, 34));

  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(11.5));
  dc.setTextColor(new Color(theme.sub, 0.94));
  dc.drawTextInRect(
    snap.isAwake ? `${fmtDur(snap.untilSleep)} before sleep` : `${fmtDur(snap.untilWake)} until wake`,
    new Rect(px + 115, 42, pw - 115, 16)
  );

  // Proportional Living Waking-Day Phase Ribbon (past faded, active glowing, upcoming calm, NOW jewel)
  const ribY = 74;
  const ribH = 9;
  let curX = px;
  const gap = 2.5;
  const totalGaps = gap * Math.max(0, snap.awakePhases.length - 1);
  const availW = pw - totalGaps;

  for (const p of snap.awakePhases) {
    const segW = Math.max(6, (p.dur / snap.awakeTotal) * availW);
    const hex = theme.isDark ? p.night : p.color;
    const alpha = p.status === "active" ? 0.98 : p.status === "completed" ? 0.22 : (theme.isDark ? 0.5 : 0.65);
    drawRoundedPill(dc, curX, ribY, segW, ribH, hex, alpha, 4);
    curX += segW + gap;
  }

  // Crisp circular NOW watch jewel on the horizon ribbon
  if (snap.isAwake) {
    const nowX = px + Math.max(0.02, Math.min(0.98, snap.nowOff / snap.awakeTotal)) * pw;
    const nowY = ribY + ribH / 2;
    dc.setFillColor(new Color(theme.isDark ? "#090E1B" : "#FFFFFF", 0.98));
    dc.fillEllipse(new Rect(nowX - 6.5, nowY - 6.5, 13, 13));
    dc.setStrokeColor(new Color(theme.isDark ? "#FFFFFF" : "#151A24", 0.92));
    dc.setLineWidth(1.6);
    dc.strokeEllipse(new Rect(nowX - 5.5, nowY - 5.5, 11, 11));
    dc.setFillColor(new Color(activeHex, 1));
    dc.fillEllipse(new Rect(nowX - 2.6, nowY - 2.6, 5.2, 5.2));
  }

  // Remaining Opportunities 3-column architectural row
  drawRoundedPill(dc, px, 96, pw, 0.8, theme.track, 0.1, 0);

  const opps = snap.opportunities.slice(0, 3);
  if (opps.length > 0) {
    const colW = pw / opps.length;
    opps.forEach((item, idx) => {
      const cx = px + idx * colW;
      dc.setFillColor(new Color(item.color, 0.95));
      dc.fillEllipse(new Rect(cx, 108, 6, 6));
      dc.setTextAlignedLeft();
      dc.setFont(Font.mediumSystemFont(9.5));
      dc.setTextColor(new Color(theme.muted, 0.94));
      dc.drawTextInRect(item.label, new Rect(cx + 10, 105, colW - 14, 13));
      dc.setFont(Font.semiboldSystemFont(14));
      dc.setTextColor(new Color(theme.text, 0.95));
      dc.drawTextInRect(fmtDur(item.rem), new Rect(cx, 121, colW - 6, 18));
    });
  } else {
    dc.setTextAlignedLeft();
    dc.setFont(Font.regularSystemFont(11.5));
    dc.setTextColor(new Color(theme.sub, 0.92));
    dc.drawTextInRect("Today’s waking windows are complete. Rest deeply.", new Rect(px, 112, pw, 22));
  }

  // Quiet right-aligned gate reminder
  const nextG = snap.bio.nextGate;
  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(9));
  dc.setTextColor(new Color(theme.muted, 0.88));
  dc.drawTextInRect(`${nextG.short} ${fmtClock(nextG.min, cfg.use24Hour)}`, new Rect(px + pw - 105, H - 17, 105, 12));

  return dc.getImage();
}

/** 4. Home Screen Large — The Chronobiology Atlas (338x354) */
function renderLargeAtlasCanvas(cfg, snap, solar, weather, theme) {
  const W = 338;
  const H = 354;
  const dc = new DrawContext();
  dc.size = new Size(W, H);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const activeHex = theme.isDark ? snap.active.night : snap.active.color;

  drawNightStars(dc, W, H, theme.starOpacity, 0.48);

  const px = 16;
  const pw = W - 32;

  // Top Header
  dc.setTextAlignedLeft();
  dc.setFont(Font.semiboldSystemFont(10));
  dc.setTextColor(new Color(theme.muted, 0.9));
  dc.drawTextInRect("R H Y T H M", new Rect(px, 14, 120, 14));

  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(10));
  dc.setTextColor(new Color(theme.sub, 0.92));
  dc.drawTextInRect(
    weather ? `${weather.temp}° ${weather.label} · ${cfg.cityName}` : `${cfg.cityName} · Solar`,
    new Rect(px + 100, 14, pw - 100, 14)
  );

  // BAND 1: Sculpted Dial + Countdown
  drawHorologicalDialOn(dc, snap, solar, theme, 74, 96, 122, "glyph");

  const rx = 148;
  const rw = W - rx - 16;
  dc.setTextAlignedLeft();
  dc.setFont(Font.boldSystemFont(10.5));
  dc.setTextColor(new Color(theme.text, 0.94));
  dc.drawTextInRect(snap.active.name.toUpperCase(), new Rect(rx, 42, rw, 14));

  dc.setFont(Font.lightSystemFont(30));
  dc.setTextColor(new Color(theme.text, 0.98));
  dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining), true), new Rect(rx, 58, rw, 35));

  drawCapsuleBarOn(dc, rx, 98, rw, 4.5, snap.active.progress, activeHex, theme.track, 10);

  dc.setFont(Font.semiboldSystemFont(10.5));
  dc.setTextColor(new Color(activeHex, 0.96));
  dc.drawTextInRect(snap.bio.state, new Rect(rx, 109, rw, 14));

  dc.setFont(Font.regularSystemFont(10.5));
  dc.setTextColor(new Color(theme.muted, 0.92));
  dc.drawTextInRect(`Next → ${snap.next.name}`, new Rect(rx, 125, rw, 14));

  // BAND 2: Continuous Dual-Curve Biological Tide Graph (Process C vs Process S across Waking Day)
  const gTop = 166;
  const gBoxH = 104;
  drawRoundedPill(dc, px, gTop, pw, gBoxH, theme.cardFill, theme.isDark ? 0.45 : 0.56, 14);

  dc.setTextAlignedLeft();
  dc.setFont(Font.boldSystemFont(8.5));
  dc.setTextColor(new Color(theme.muted, 0.92));
  dc.drawTextInRect("ESTIMATED BIOLOGICAL TIDE", new Rect(px + 12, gTop + 9, 175, 12));

  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(8.5));
  dc.setTextColor(new Color(theme.sub, 0.9));
  dc.drawTextInRect(
    `Alertness ${Math.round(snap.bio.alertness * 100)}% · Pressure ${Math.round(snap.bio.pressure * 100)}%`,
    new Rect(px + 135, gTop + 9, pw - 147, 12)
  );

  // Graph plotting area
  const plotX = px + 12;
  const plotY = gTop + 26;
  const plotW = pw - 24;
  const plotH = 52;

  // Subtle horizontal midline
  drawRoundedPill(dc, plotX, plotY + plotH * 0.5, plotW, 0.7, theme.track, 0.08, 0);

  // Process S (Adenosine Sleep Pressure) smooth dashed/soft lavender curve
  const sPath = new Path();
  snap.bio.tideCurve.forEach((pt, idx) => {
    const x = plotX + pt.frac * plotW;
    const y = plotY + plotH * (1 - pt.s * 0.88 - 0.06);
    if (idx === 0) sPath.move(new Point(x, y));
    else sPath.addLine(new Point(x, y));
  });
  dc.addPath(sPath);
  dc.setStrokeColor(new Color("#8C84C4", 0.72));
  dc.setLineWidth(1.6);
  dc.strokePath();

  // Process C (Circadian Alertness) luminous primary wave
  const cPath = new Path();
  snap.bio.tideCurve.forEach((pt, idx) => {
    const x = plotX + pt.frac * plotW;
    const y = plotY + plotH * (1 - pt.c * 0.88 - 0.06);
    if (idx === 0) cPath.move(new Point(x, y));
    else cPath.addLine(new Point(x, y));
  });
  dc.addPath(cPath);
  dc.setStrokeColor(new Color(activeHex, 0.96));
  dc.setLineWidth(2.1);
  dc.strokePath();

  // Vertical NOW cursor on tide graph
  if (snap.isAwake) {
    const nx = plotX + Math.max(0, Math.min(1, snap.nowOff / snap.awakeTotal)) * plotW;
    const np = new Path();
    np.move(new Point(nx, plotY));
    np.addLine(new Point(nx, plotY + plotH));
    dc.addPath(np);
    dc.setStrokeColor(new Color(theme.track, 0.35));
    dc.setLineWidth(1);
    dc.strokePath();

    const ny = plotY + plotH * (1 - snap.bio.alertness * 0.88 - 0.06);
    dc.setFillColor(new Color(activeHex, 0.28));
    dc.fillEllipse(new Rect(nx - 6.5, ny - 6.5, 13, 13));
    dc.setFillColor(new Color(theme.isDark ? "#0D1528" : "#FFFFFF", 0.98));
    dc.fillEllipse(new Rect(nx - 4.4, ny - 4.4, 8.8, 8.8));
    dc.setFillColor(new Color(activeHex, 1));
    dc.fillEllipse(new Rect(nx - 2.8, ny - 2.8, 5.6, 5.6));
  }

  // 3 Biological Gates anchored neatly along bottom of tide card (proportional widths for iOS SF Pro)
  const gateY = gTop + 84;
  const gateFracs = [0.29, 0.34, 0.37];
  let gCursorX = plotX;
  snap.bio.gates.forEach((g, idx) => {
    const colW = (plotW + 4) * (gateFracs[idx] || 0.33);
    dc.setFillColor(new Color(g.color, g.passed ? 0.45 : 0.96));
    dc.fillEllipse(new Rect(gCursorX, gateY + 2.6, 5, 5));
    dc.setTextAlignedLeft();
    dc.setFont(Font.mediumSystemFont(8.3));
    dc.setTextColor(new Color(theme.sub, g.passed ? 0.55 : 0.95));
    dc.drawTextInRect(`${g.short} ${fmtClock(g.min, cfg.use24Hour)}`, new Rect(gCursorX + 7, gateY, colW - 8, 12));
    gCursorX += colW;
  });

  // BAND 3: Awake Day % + 3-Column Remaining Opportunities + Quiet Horizon Note
  const b3Top = 282;
  dc.setTextAlignedLeft();
  dc.setFont(Font.boldSystemFont(9));
  dc.setTextColor(new Color(theme.muted, 0.9));
  dc.drawTextInRect(
    snap.isAwake ? `AWAKE DAY · ${snap.awakePercent}% COMPLETED` : "NOCTURNAL RECOVERY",
    new Rect(px, b3Top, 180, 12)
  );

  dc.setTextAlignedRight();
  dc.setFont(Font.mediumSystemFont(9));
  dc.setTextColor(new Color(theme.sub, 0.9));
  dc.drawTextInRect(
    snap.isAwake ? `${fmtDur(snap.untilSleep)} to sleep` : `${fmtDur(snap.untilWake)} to wake`,
    new Rect(px + 180, b3Top, pw - 180, 12)
  );

  const opps = snap.opportunities.slice(0, 3);
  if (opps.length > 0) {
    const colW = pw / opps.length;
    opps.forEach((item, idx) => {
      const cx = px + idx * colW;
      dc.setFillColor(new Color(item.color, 0.95));
      dc.fillEllipse(new Rect(cx, b3Top + 22, 6, 6));
      dc.setTextAlignedLeft();
      dc.setFont(Font.mediumSystemFont(9.5));
      dc.setTextColor(new Color(theme.muted, 0.92));
      dc.drawTextInRect(item.label, new Rect(cx + 10, b3Top + 19, colW - 14, 13));
      dc.setFont(Font.semiboldSystemFont(14));
      dc.setTextColor(new Color(theme.text, 0.96));
      dc.drawTextInRect(fmtDur(item.rem), new Rect(cx, b3Top + 34, colW - 6, 18));
    });
  } else {
    dc.setTextAlignedLeft();
    dc.setFont(Font.regularSystemFont(11));
    dc.setTextColor(new Color(theme.sub, 0.92));
    dc.drawTextInRect("All waking windows complete. Let deep recovery run.", new Rect(px, b3Top + 22, pw, 22));
  }

  // Scientific honesty + inflection footnote
  dc.setTextAlignedLeft();
  dc.setFont(Font.regularSystemFont(8.5));
  dc.setTextColor(new Color(theme.muted, 0.8));
  dc.drawTextInRect(`${snap.nextInflection} · Estimated model`, new Rect(px, H - 15, pw, 12));

  return dc.getImage();
}

// -------------------- Assemble iOS Widget --------------------
function applySkyGradient(widget, theme) {
  const g = new LinearGradient();
  g.locations = [0, 1];
  g.colors = [new Color(theme.bgTop), new Color(theme.bgBot)];
  widget.backgroundGradient = g;
}

function buildWidget(cfg, snap, solar, weather) {
  const family = config.widgetFamily || "medium";
  const theme = computeSkyTheme(snap.nowMin, solar);
  const widget = new ListWidget();
  widget.url = cfg.appUrl;
  // Smart refresh: align with next phase boundary or 5 minutes, whichever is sooner
  const minsToNext = Math.max(1, Math.min(5, Math.ceil(snap.active.remaining)));
  widget.refreshAfterDate = new Date(Date.now() + minsToNext * 60 * 1000);

  // 1. Lock Screen — Inline (Pure biological compass above iOS clock)
  if (family === "accessoryInline") {
    widget.addText(`${snap.active.short} · ${fmtDur(Math.ceil(snap.active.remaining))} left`);
    return widget;
  }

  // 2. Lock Screen — Circular (Solar Horizon Complication)
  if (family === "accessoryCircular") {
    widget.setPadding(0, 0, 0, 0);
    const img = widget.addImage(renderLockCircular(snap));
    img.centerAlignImage();
    img.applyFittingContentMode();
    return widget;
  }

  // 3. Lock Screen — Rectangular (Active Phase + Biological Wind + Next Inflection)
  if (family === "accessoryRectangular") {
    widget.setPadding(2, 4, 2, 4);
    const t1 = widget.addText(`${snap.active.name.toUpperCase()} · ${fmtDur(Math.ceil(snap.active.remaining))}`);
    t1.font = Font.boldSystemFont(11.5);
    t1.lineLimit = 1;
    t1.minimumScaleFactor = 0.82;

    const t2 = widget.addText(`${progressFilament(snap.active.progress, 6)} ${snap.bio.state}`);
    t2.font = Font.mediumSystemFont(10.5);
    t2.textOpacity = 0.88;
    t2.lineLimit = 1;
    t2.minimumScaleFactor = 0.78;

    const t3 = widget.addText(snap.nextInflection);
    t3.font = Font.regularSystemFont(10);
    t3.textOpacity = 0.74;
    t3.lineLimit = 1;
    t3.minimumScaleFactor = 0.82;
    return widget;
  }

  // Home Screen full-bleed sky gradient + precision Retina canvas
  applySkyGradient(widget, theme);
  widget.setPadding(0, 0, 0, 0);

  let canvasImg;
  if (family === "small") {
    canvasImg = renderSmallDialCanvas(snap, solar, theme);
  } else if (family === "medium" && cfg.cardStyle === "awake") {
    canvasImg = renderMediumHorizonCanvas(cfg, snap, theme);
  } else if (family === "medium") {
    canvasImg = renderMediumDialCanvas(cfg, snap, solar, weather, theme);
  } else {
    canvasImg = renderLargeAtlasCanvas(cfg, snap, solar, weather, theme);
  }

  const node = widget.addImage(canvasImg);
  node.centerAlignImage();
  node.applyFittingContentMode();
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
