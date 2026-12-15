// ============================================================================
// RHYTHM — Your Body Clock (iPhone Home Screen & Lock Screen Widget)
// For the free iOS "Scriptable" app (App Store)
//
// Supported Widget Sizes:
//   • Lock Screen: Inline (above time), Circular (dial), Rectangular (phase + bar)
//   • Home Screen: Small (living 24h dial), Medium (dial + countdown + weather),
//                  Large (dial + Awake Day % + remaining opportunities)
//
// Optional per-widget customization via iOS "Edit Widget -> Parameter":
//   • Leave empty to use CONFIG below
//   • "personal"                  -> Bengaluru SWE workday/weekend rhythm
//   • "personal,10:00,02:00"      -> Personal rhythm with custom wake & bedtime
//   • "reference,07:00,23:00"     -> Reference rhythm with custom wake & bedtime
// ============================================================================

const CONFIG = {
  appUrl: "https://tamil5839.github.io/RHYTHM/",
  mode: "reference", // "reference" (7 phases) or "personal" (11 phases Bengaluru)
  wakeTime: "06:00", // HH:MM (24h) — e.g. "08:00" or "10:00"
  bedTime: "22:30",  // HH:MM (24h) — e.g. "00:00" or "02:00"
  cityName: "Bengaluru",
  latitude: 12.9716,
  longitude: 77.5946,
  showClockTime: false, // Keep timeless by default; set true to show wall clock
  use24Hour: false,
};

// -------------------- Parse Optional iOS Widget Parameter --------------------
function resolveConfig() {
  const cfg = { ...CONFIG };
  const raw = (args.widgetParameter || "").trim();
  if (!raw) return cfg;

  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts[0]) {
    const m = parts[0].toLowerCase();
    if (m === "personal" || m === "reference") {
      cfg.mode = m;
      if (m === "personal" && parts.length === 1) {
        cfg.wakeTime = "08:00";
        cfg.bedTime = "00:00";
      }
    }
  }
  if (parts[1] && /^\d{1,2}:\d{2}$/.test(parts[1])) cfg.wakeTime = parts[1];
  if (parts[2] && /^\d{1,2}:\d{2}$/.test(parts[2])) cfg.bedTime = parts[2];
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

function progressBlocks(progress, total = 10) {
  const filled = Math.max(1, Math.min(total, Math.round(progress * total)));
  return "▰".repeat(filled) + "▱".repeat(total - filled);
}

// -------------------- Phase Templates --------------------
const REFERENCE_PHASES = [
  { id: "r1", name: "Morning Reset", short: "Morning", emoji: "🌅", prompt: "Sunlight, water, and a calm start.", start: 360, end: 540, color: "#E5A832", night: "#F0BC52", cat: "wake" },
  { id: "r2", name: "Deep Focus", short: "Focus", emoji: "🧠", prompt: "Solve difficult problems. Build something.", start: 540, end: 720, color: "#2F82C4", night: "#57A5E5", cat: "focus" },
  { id: "r3", name: "Recharge", short: "Recharge", emoji: "🌿", prompt: "Lunch, a short walk, and mental reset.", start: 720, end: 900, color: "#559E74", night: "#76C195", cat: "recharge" },
  { id: "r4", name: "Physical Activity", short: "Activity", emoji: "⚡", prompt: "Move your body. Release built-up energy.", start: 900, end: 1080, color: "#E47835", night: "#F29357", cat: "movement" },
  { id: "r5", name: "Evening Relaxation", short: "Relaxation", emoji: "🌇", prompt: "Unwind and let the workday dissolve.", start: 1080, end: 1260, color: "#D85A58", night: "#E77B79", cat: "personal" },
  { id: "r6", name: "Digital Sunset", short: "Sunset", emoji: "📖", prompt: "Dim screens. Read and slow down.", start: 1260, end: 1350, color: "#7D74B2", night: "#A199D1", cat: "winddown" },
  { id: "r7", name: "Sleep & Recovery", short: "Recovery", emoji: "🌙", prompt: "Deep rest. Let your body repair.", start: 1350, end: 360, color: "#2B406E", night: "#4A66A1", cat: "sleep", isSleep: true },
];

const PERSONAL_WEEKDAY = [
  { id: "p1", name: "Wake & Reset", short: "Wake", emoji: "🌅", prompt: "Sunlight, freshen up, and breakfast.", start: 480, end: 540, color: "#E5A832", night: "#F0BC52", cat: "wake" },
  { id: "p2", name: "Preparation", short: "Prep", emoji: "🚶", prompt: "Get ready and commute calmly.", start: 540, end: 630, color: "#C89B45", night: "#DFB664", cat: "wake" },
  { id: "p3", name: "Deep Focus", short: "Focus", emoji: "🧠", prompt: "Coding and complex engineering problems.", start: 630, end: 780, color: "#2F82C4", night: "#57A5E5", cat: "focus" },
  { id: "p4", name: "Recharge", short: "Recharge", emoji: "🍃", prompt: "Lunch and a gentle walk outside.", start: 780, end: 840, color: "#559E74", night: "#76C195", cat: "recharge" },
  { id: "p5", name: "Light Work", short: "Light Work", emoji: "💻", prompt: "Reviews, testing, and team syncs.", start: 840, end: 960, color: "#4B8EA8", night: "#6EB2CC", cat: "focus" },
  { id: "p6", name: "Second Focus", short: "Focus II", emoji: "🚀", prompt: "Development and problem-solving.", start: 960, end: 1140, color: "#2872B2", night: "#4E98D9", cat: "focus" },
  { id: "p7", name: "Movement", short: "Move", emoji: "🏋️", prompt: "Commute and gym session.", start: 1140, end: 1230, color: "#E47835", night: "#F29357", cat: "movement" },
  { id: "p8", name: "Relaxation", short: "Relax", emoji: "🌇", prompt: "Dinner and unhurried personal time.", start: 1230, end: 1320, color: "#D85A58", night: "#E77B79", cat: "personal" },
  { id: "p9", name: "Creation", short: "Create", emoji: "💡", prompt: "AI experiments and side projects.", start: 1320, end: 1380, color: "#C76D8E", night: "#DE8EAD", cat: "personal" },
  { id: "p10", name: "Digital Sunset", short: "Sunset", emoji: "📖", prompt: "Reading and winding down.", start: 1380, end: 0, color: "#7D74B2", night: "#A199D1", cat: "winddown" },
  { id: "p11", name: "Recovery", short: "Recovery", emoji: "🌙", prompt: "Deep sleep and restoration.", start: 0, end: 480, color: "#2B406E", night: "#4A66A1", cat: "sleep", isSleep: true },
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

function computeSnapshot(cfg) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const wakeMin = parseHM(cfg.wakeTime);
  const bedMin = parseHM(cfg.bedTime);
  const tpl = cfg.mode === "personal" ? PERSONAL_WEEKDAY : REFERENCE_PHASES;
  const phasesRaw = scaleSchedule(tpl, wakeMin, bedMin);
  const awakeTotal = cycDur(wakeMin, bedMin);
  const nowOff = modDay(nowMin - wakeMin);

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

  // Remaining opportunities
  const oppMeta = {
    focus: ["🧠", "Focus", "#2F82C4"],
    movement: ["🏋️", "Fitness", "#E47835"],
    recharge: ["🌿", "Recharge", "#559E74"],
    personal: ["🌇", "Personal", "#D85A58"],
    winddown: ["📖", "Wind down", "#7D74B2"],
  };
  const buckets = {};
  for (const p of phases) {
    if (p.isSleep || p.status === "completed") continue;
    const rem = p.status === "active" ? p.remaining : p.dur;
    if (oppMeta[p.cat]) buckets[p.cat] = (buckets[p.cat] || 0) + rem;
  }
  const opportunities = Object.keys(oppMeta)
    .filter((k) => (buckets[k] || 0) >= 5)
    .map((k) => ({ emoji: oppMeta[k][0], label: oppMeta[k][1], color: oppMeta[k][2], rem: buckets[k] }));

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

function wmoToEmojiLabel(code, isDay) {
  if (code === 0) return [isDay ? "☀️" : "🌙", isDay ? "Clear" : "Clear"];
  if (code <= 2) return [isDay ? "⛅" : "☁️", "Partly cloudy"];
  if (code === 3) return ["☁️", "Overcast"];
  if (code === 45 || code === 48) return ["🌫️", "Misty"];
  if (code >= 51 && code <= 67) return ["🌧️", "Rain"];
  if (code >= 80 && code <= 82) return ["🌦️", "Showers"];
  if (code >= 95) return ["⛈️", "Storm"];
  return [isDay ? "🌤️" : "🌙", "Fair"];
}

async function loadWeather(cfg) {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), "rhythm_widget_weather.json");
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
    const [emoji, label] = wmoToEmojiLabel(cur.weather_code ?? 0, isDay);
    const fresh = {
      temp: Math.round(cur.temperature_2m ?? 25),
      emoji,
      label,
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
    return { isDark: false, bgTop: "#F9F4E8", bgBot: "#EEE1C6", text: "#181C24", sub: "#4C5566", muted: "#6F7889", track: "#181C24", face: "#FFFFFF" };
  }
  if (nowMin >= sr + 160 && nowMin < ss - 70) {
    return { isDark: false, bgTop: "#F3F7FC", bgBot: "#E2ECF7", text: "#161B24", sub: "#465163", muted: "#697589", track: "#161B24", face: "#FFFFFF" };
  }
  if (nowMin >= ss - 70 && nowMin < ss + 20) {
    return { isDark: false, bgTop: "#F8ECDC", bgBot: "#E8C5A2", text: "#1D1A18", sub: "#52463E", muted: "#75655B", track: "#1D1A18", face: "#FFFDF9" };
  }
  return { isDark: true, bgTop: "#0B1120", bgBot: "#141E36", text: "#F4F7FC", sub: "#C8D4E8", muted: "#93A4C2", track: "#FFFFFF", face: "#0F172A" };
}

// -------------------- Precision Retina 24h Dial Drawing --------------------
function addAnnularSector(dc, cx, cy, rIn, rOut, startDeg, sweepDeg, fillHex, alpha) {
  const steps = Math.max(4, Math.ceil(sweepDeg / 2));
  const path = new Path();
  const pt = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return new Point(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
  };
  path.move(pt(rOut, startDeg));
  for (let i = 1; i <= steps; i++) {
    path.addLine(pt(rOut, startDeg + (sweepDeg * i) / steps));
  }
  for (let i = steps; i >= 0; i--) {
    path.addLine(pt(rIn, startDeg + (sweepDeg * i) / steps));
  }
  path.closeSubpath();
  dc.addPath(path);
  dc.setFillColor(new Color(fillHex, alpha));
  dc.fillPath();
}

function drawArcStroke(dc, cx, cy, radius, startDeg, sweepDeg, strokeHex, alpha, lineWidth) {
  const steps = Math.max(4, Math.ceil(sweepDeg / 2.5));
  const path = new Path();
  const pt = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return new Point(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
  };
  path.move(pt(radius, startDeg));
  for (let i = 1; i <= steps; i++) {
    path.addLine(pt(radius, startDeg + (sweepDeg * i) / steps));
  }
  dc.addPath(path);
  dc.setStrokeColor(new Color(strokeHex, alpha));
  dc.setLineWidth(lineWidth);
  dc.strokePath();
}

function drawDialImage(snap, solar, theme, sizePx, centerMode) {
  const dc = new DrawContext();
  dc.size = new Size(sizePx, sizePx);
  dc.opaque = false;
  dc.respectScreenScale = true;

  const cx = sizePx / 2;
  const cy = sizePx / 2;
  const scale = sizePx / 260;

  const solarR = 118 * scale;
  const rInBase = 82 * scale;
  const rOutBase = 104 * scale;
  const rInAct = 79 * scale;
  const rOutAct = 108 * scale;
  const faceR = 74 * scale;

  // Subtle solar daylight outer hairline
  const srAngle = dialAngle(solar.sunrise);
  const dlSweep = (cycDur(solar.sunrise, solar.sunset) / DAY_MIN) * 360;
  drawArcStroke(dc, cx, cy, solarR, srAngle, dlSweep, "#EAA849", theme.isDark ? 0.6 : 0.85, 2.2 * scale);

  // Subtle bezel ticks (4 cardinals)
  for (const deg of [0, 90, 180, 270]) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const p1 = new Point(cx + 109 * scale * Math.cos(rad), cy + 109 * scale * Math.sin(rad));
    const p2 = new Point(cx + 114 * scale * Math.cos(rad), cy + 114 * scale * Math.sin(rad));
    const tp = new Path();
    tp.move(p1);
    tp.addLine(p2);
    dc.addPath(tp);
    dc.setStrokeColor(new Color(theme.track, 0.28));
    dc.setLineWidth(1.5 * scale);
    dc.strokePath();
  }

  // Colored circadian phase arcs
  const gap = snap.phases.length > 8 ? 1.6 : 2.2;
  for (const p of snap.phases) {
    const start = dialAngle(p.start) + gap / 2;
    const sweep = Math.max(1, (p.dur / DAY_MIN) * 360 - gap);
    const isA = p.status === "active";
    const hex = theme.isDark ? p.night : p.color;
    const alpha = isA ? 0.98 : p.status === "completed" ? (theme.isDark ? 0.22 : 0.24) : (theme.isDark ? 0.48 : 0.62);
    addAnnularSector(dc, cx, cy, isA ? rInAct : rInBase, isA ? rOutAct : rOutBase, start, sweep, hex, alpha);
  }

  // Inner crystal face
  const faceRect = new Rect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
  dc.setFillColor(new Color(theme.face, theme.isDark ? 0.84 : 0.78));
  dc.fillEllipse(faceRect);
  dc.setStrokeColor(new Color(theme.track, 0.1));
  dc.setLineWidth(1 * scale);
  dc.strokeEllipse(faceRect);

  // Moving current-time indicator needle & celestial orb
  const nowAng = dialAngle(snap.nowMin);
  const rad = ((nowAng - 90) * Math.PI) / 180;
  const pIn = new Point(cx + (rInAct - 3 * scale) * Math.cos(rad), cy + (rInAct - 3 * scale) * Math.sin(rad));
  const pOut = new Point(cx + (rOutAct + 5 * scale) * Math.cos(rad), cy + (rOutAct + 5 * scale) * Math.sin(rad));
  const np = new Path();
  np.move(pIn);
  np.addLine(pOut);
  dc.addPath(np);
  dc.setStrokeColor(new Color(theme.isDark ? "#FFFFFF" : "#161B24", 0.96));
  dc.setLineWidth(2.8 * scale);
  dc.strokePath();

  const orbR = 4.6 * scale;
  const ox = cx + (rOutAct + 1 * scale) * Math.cos(rad);
  const oy = cy + (rOutAct + 1 * scale) * Math.sin(rad);
  dc.setFillColor(new Color(theme.isDark ? "#DCE6FA" : "#FFF6DD", 1));
  dc.fillEllipse(new Rect(ox - orbR, oy - orbR, orbR * 2, orbR * 2));
  dc.setStrokeColor(new Color(theme.isDark ? "#0B1120" : "#FFFFFF", 1));
  dc.setLineWidth(1.6 * scale);
  dc.strokeEllipse(new Rect(ox - orbR, oy - orbR, orbR * 2, orbR * 2));

  // Center text inside dial
  dc.setTextAlignedCenter();
  if (centerMode === "countdown") {
    dc.setFont(Font.systemFont(28 * scale));
    dc.drawTextInRect(snap.active.emoji, new Rect(cx - 56 * scale, cy - 42 * scale, 112 * scale, 34 * scale));

    dc.setFont(Font.lightSystemFont(24 * scale));
    dc.setTextColor(new Color(theme.text, 0.96));
    dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining), true), new Rect(cx - 64 * scale, cy - 4 * scale, 128 * scale, 30 * scale));

    dc.setFont(Font.mediumSystemFont(10.5 * scale));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect("remaining", new Rect(cx - 56 * scale, cy + 24 * scale, 112 * scale, 16 * scale));
  } else {
    dc.setFont(Font.systemFont(40 * scale));
    dc.drawTextInRect(snap.active.emoji, new Rect(cx - 50 * scale, cy - 30 * scale, 100 * scale, 48 * scale));

    dc.setFont(Font.semiboldSystemFont(13 * scale));
    dc.setTextColor(new Color(theme.muted, 0.95));
    dc.drawTextInRect(`${snap.awakePercent}%`, new Rect(cx - 50 * scale, cy + 20 * scale, 100 * scale, 18 * scale));
  }

  return dc.getImage();
}

// Lock Screen circular ring graphic (monochrome friendly)
function drawLockCircularImage(snap) {
  const S = 140;
  const cx = S / 2;
  const cy = S / 2;
  const dc = new DrawContext();
  dc.size = new Size(S, S);
  dc.opaque = false;
  dc.respectScreenScale = true;

  // Outer 24h track + active segment
  drawArcStroke(dc, cx, cy, 58, 0, 359, "#FFFFFF", 0.24, 9);
  const actStart = dialAngle(snap.active.start);
  const actSweep = Math.max(8, (snap.active.dur / DAY_MIN) * 360);
  drawArcStroke(dc, cx, cy, 58, actStart, actSweep, "#FFFFFF", 0.95, 9);

  // Now dot
  const rad = ((dialAngle(snap.nowMin) - 90) * Math.PI) / 180;
  const ox = cx + 58 * Math.cos(rad);
  const oy = cy + 58 * Math.sin(rad);
  dc.setFillColor(new Color("#FFFFFF", 1));
  dc.fillEllipse(new Rect(ox - 6.5, oy - 6.5, 13, 13));

  dc.setTextAlignedCenter();
  dc.setFont(Font.systemFont(28));
  dc.drawTextInRect(snap.active.emoji, new Rect(cx - 36, cy - 31, 72, 34));

  dc.setFont(Font.semiboldSystemFont(17));
  dc.setTextColor(new Color("#FFFFFF", 0.95));
  dc.drawTextInRect(fmtDur(Math.ceil(snap.active.remaining)), new Rect(cx - 44, cy + 7, 88, 22));

  return dc.getImage();
}

// -------------------- Build iOS Widget Layouts --------------------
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

  // 1. Lock Screen — Inline (top line above time)
  if (family === "accessoryInline") {
    widget.addText(`${snap.active.emoji} ${snap.active.short} · ${fmtDur(Math.ceil(snap.active.remaining))}`);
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
    const t1 = widget.addText(`${snap.active.emoji} ${snap.active.name.toUpperCase()}`);
    t1.font = Font.boldSystemFont(12);
    t1.lineLimit = 1;

    const t2 = widget.addText(`${fmtDur(Math.ceil(snap.active.remaining))} left · ${progressBlocks(snap.active.progress, 8)}`);
    t2.font = Font.mediumSystemFont(11);
    t2.textOpacity = 0.9;
    t2.lineLimit = 1;

    const t3 = widget.addText(`Next → ${snap.next.name}`);
    t3.font = Font.regularSystemFont(10.5);
    t3.textOpacity = 0.72;
    t3.lineLimit = 1;
    return widget;
  }

  // Home Screen Widgets (Small / Medium / Large)
  applySkyBackground(widget, theme);

  // 4. Home Screen — Small
  if (family === "small") {
    widget.setPadding(10, 10, 10, 10);
    const dial = widget.addImage(drawDialImage(snap, solar, theme, 220, "countdown"));
    dial.imageSize = new Size(108, 108);
    dial.centerAlignImage();

    widget.addSpacer(4);
    const title = widget.addText(snap.active.name.toUpperCase());
    title.font = Font.boldSystemFont(10.5);
    title.textColor = new Color(theme.text);
    title.centerAlignText();
    title.lineLimit = 1;

    const nextTxt = widget.addText(`Next → ${snap.next.short}`);
    nextTxt.font = Font.mediumSystemFont(9.5);
    nextTxt.textColor = new Color(theme.muted);
    nextTxt.centerAlignText();
    nextTxt.lineLimit = 1;
    return widget;
  }

  // 5. Home Screen — Medium (Dial + Countdown + Segmented Bar + Weather)
  if (family === "medium") {
    widget.setPadding(12, 14, 12, 14);
    const row = widget.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();

    const dialImg = row.addImage(drawDialImage(snap, solar, theme, 260, "emoji"));
    dialImg.imageSize = new Size(122, 122);

    row.addSpacer(14);

    const right = row.addStack();
    right.layoutVertically();

    // Header row: Phase name + live weather
    const topRow = right.addStack();
    topRow.layoutHorizontally();
    topRow.centerAlignContent();

    const phaseLbl = topRow.addText(snap.active.name.toUpperCase());
    phaseLbl.font = Font.boldSystemFont(11);
    phaseLbl.textColor = new Color(theme.text);
    phaseLbl.lineLimit = 1;

    topRow.addSpacer();
    if (weather) {
      const wLbl = topRow.addText(`${weather.emoji} ${weather.temp}°`);
      wLbl.font = Font.semiboldSystemFont(10.5);
      wLbl.textColor = new Color(theme.sub);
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

    right.addSpacer(3);

    // Segmented progress bar
    const bar = right.addText(progressBlocks(snap.active.progress, 10));
    bar.font = Font.systemFont(10);
    bar.textColor = new Color(activeHex);

    right.addSpacer(4);

    const prompt = right.addText(snap.active.prompt);
    prompt.font = Font.regularSystemFont(11);
    prompt.textColor = new Color(theme.sub);
    prompt.lineLimit = 2;

    right.addSpacer(5);

    const footerText = snap.isAwake
      ? `Next → ${snap.next.short} · 🌙 ${fmtDur(snap.untilSleep)}`
      : `Next → ${snap.next.short} · ☀️ ${fmtDur(snap.untilWake)}`;
    const foot = right.addText(cfg.showClockTime ? `${fmtClock(snap.nowMin, cfg.use24Hour)} · ${footerText}` : footerText);
    foot.font = Font.mediumSystemFont(10);
    foot.textColor = new Color(theme.muted);
    foot.lineLimit = 1;

    return widget;
  }

  // 6. Home Screen — Large (Living Dial + Awake Day % + Remaining Opportunities)
  widget.setPadding(16, 16, 14, 16);

  const head = widget.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  const brand = head.addText("RHYTHM");
  brand.font = Font.semiboldSystemFont(11);
  brand.textColor = new Color(theme.muted);
  head.addSpacer();
  const wText = weather ? `${weather.emoji} ${weather.temp}° · ${cfg.cityName}` : cfg.cityName;
  const wNode = head.addText(wText);
  wNode.font = Font.mediumSystemFont(11);
  wNode.textColor = new Color(theme.sub);

  widget.addSpacer(10);

  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  const dialLg = top.addImage(drawDialImage(snap, solar, theme, 260, "emoji"));
  dialLg.imageSize = new Size(124, 124);
  top.addSpacer(14);

  const info = top.addStack();
  info.layoutVertically();
  const pName = info.addText(snap.active.name.toUpperCase());
  pName.font = Font.boldSystemFont(12);
  pName.textColor = new Color(theme.text);

  const cd = info.addText(fmtDur(Math.ceil(snap.active.remaining), true));
  cd.font = Font.lightSystemFont(30);
  cd.textColor = new Color(theme.text);

  const barLg = info.addText(progressBlocks(snap.active.progress, 10));
  barLg.font = Font.systemFont(10.5);
  barLg.textColor = new Color(activeHex);

  info.addSpacer(4);
  const prLg = info.addText(snap.active.prompt);
  prLg.font = Font.regularSystemFont(11.5);
  prLg.textColor = new Color(theme.sub);
  prLg.lineLimit = 2;

  info.addSpacer(4);
  const nxLg = info.addText(`Next → ${snap.next.name}`);
  nxLg.font = Font.mediumSystemFont(10.5);
  nxLg.textColor = new Color(theme.muted);

  widget.addSpacer(14);

  // Awake Day % Section
  const awakeHdr = widget.addStack();
  awakeHdr.layoutHorizontally();
  const awTitle = awakeHdr.addText(snap.isAwake ? `YOUR AWAKE DAY · ${snap.awakePercent}%` : "NOCTURNAL RECOVERY");
  awTitle.font = Font.boldSystemFont(10.5);
  awTitle.textColor = new Color(theme.muted);
  awakeHdr.addSpacer();
  const awHor = awakeHdr.addText(snap.isAwake ? `🌙 ${fmtDur(snap.untilSleep)} to sleep` : `☀️ ${fmtDur(snap.untilWake)} to wake`);
  awHor.font = Font.mediumSystemFont(10.5);
  awHor.textColor = new Color(theme.sub);

  widget.addSpacer(6);

  if (snap.opportunities.length > 0) {
    for (const item of snap.opportunities.slice(0, 4)) {
      const oRow = widget.addStack();
      oRow.layoutHorizontally();
      const leftTxt = oRow.addText(`${item.emoji} ${item.label}`);
      leftTxt.font = Font.mediumSystemFont(12);
      leftTxt.textColor = new Color(theme.text);
      oRow.addSpacer();
      const durTxt = oRow.addText(fmtDur(item.rem));
      durTxt.font = Font.semiboldSystemFont(12);
      durTxt.textColor = new Color(theme.sub);
      widget.addSpacer(4);
    }
  } else {
    const restMsg = widget.addText("Today’s waking windows are complete. Rest deeply.");
    restMsg.font = Font.regularSystemFont(12);
    restMsg.textColor = new Color(theme.sub);
  }

  widget.addSpacer(6);
  const caffCutoff = modDay(snap.bedMin - 540);
  const dlmo = modDay(snap.bedMin - 120);
  const gatesLine = widget.addText(
    `☕ Caffeine cutoff ${fmtClock(caffCutoff, cfg.use24Hour)} · Melatonin rise ${fmtClock(dlmo, cfg.use24Hour)}`
  );
  gatesLine.font = Font.mediumSystemFont(10);
  gatesLine.textColor = new Color(theme.muted);
  gatesLine.lineLimit = 1;

  return widget;
}

// -------------------- Entry Point --------------------
async function run() {
  const cfg = resolveConfig();
  const snap = computeSnapshot(cfg);
  const solar = computeSolar(cfg.latitude, cfg.longitude);
  const weather = await loadWeather(cfg);
  const effectiveSolar = weather ? { sunrise: weather.sunrise, sunset: weather.sunset } : solar;
  const widget = buildWidget(cfg, snap, effectiveSolar, weather);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await run();
