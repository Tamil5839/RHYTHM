import type {
  BioCurvePoint,
  BioLogStore,
  BioSnapshot,
  BiologicalGate,
  EnergyCheckIn,
  PersonalPeakInsight,
  SolarAlignmentInfo,
  SolarTimes,
  WeatherData,
} from '../types/rhythm';
import { cyclicDuration, formatClockTime, formatDuration, modDay, offsetFromAnchor } from './timeMath';

/**
 * Biophysical Circadian & Homeostatic Engine (Estimated Model)
 *
 * Grounded in established chronobiology literature:
 * 1. Borbély & Achermann Two-Process Model of Sleep Regulation:
 *    - Process C (Circadian Alertness): anchored to estimated Core Body Temperature
 *      Minimum (CBTmin ≈ habitual wake - 2h), capturing morning cognitive crest,
 *      post-prandial circadian dip (~7-8h post-wake), wake maintenance zone
 *      (~10-12.5h post-wake), and Dim Light Melatonin Onset (DLMO ≈ bedtime - 2h).
 *    - Process S (Homeostatic Sleep Pressure / Adenosine): exponential saturation
 *      while awake (τ_rise ≈ 18.2h) and exponential clearance during sleep (τ_decay ≈ 4.2h).
 * 2. Caffeine pharmacokinetics: ~5.5h mean adult elimination half-life; masks
 *    adenosine receptors without eliminating homeostatic pressure.
 * 3. Personal Chronotype Kernel: circular Gaussian smoothing over the user's own
 *    1-tap energy pulses to surface observed personal peak windows.
 *
 * Scientific honesty: All physiological curves are transparent estimates derived from
 * schedule anchors, self-reported sleep/caffeine, and solar math — not direct biometric sensors.
 */

const CAFFEINE_DOSE_MG = 95; // ~1 espresso or South Indian filter coffee
const CAFFEINE_HALF_LIFE_H = 5.5;
const TAU_RISE_H = 18.2;
const TAU_DECAY_H = 4.2;

function circularHourDist(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 24;
  return d > 12 ? 24 - d : d;
}

function circularMinDist(m1: number, m2: number): number {
  const d = Math.abs(modDay(m1) - modDay(m2));
  return d > 720 ? 1440 - d : d;
}

/** Estimate remaining active caffeine (mg) at targetMin from today's wake-anchored logs */
export function computeActiveCaffeineMg(
  caffeineLogsMin: number[],
  targetMin: number,
  wakeMin: number,
): number {
  if (caffeineLogsMin.length === 0) return 0;
  const targetOff = offsetFromAnchor(targetMin, wakeMin);
  let totalMg = 0;

  for (const logMin of caffeineLogsMin) {
    const logOff = offsetFromAnchor(logMin, wakeMin);
    const elapsedMin = targetOff - logOff;
    if (elapsedMin < 0) continue;
    const elapsedHours = elapsedMin / 60;
    // Smooth 25-minute absorption ramp into peak plasma concentration
    const absorption = elapsedMin < 25 ? 0.15 + 0.85 * (elapsedMin / 25) : 1;
    const remaining = CAFFEINE_DOSE_MG * absorption * Math.pow(0.5, elapsedHours / CAFFEINE_HALF_LIFE_H);
    totalMg += remaining;
  }

  return Math.round(totalMg);
}

/** Evaluate Process C, Process S, and net cognitive readiness at any minute of the 24h cycle */
function evaluatePoint(
  tMin: number,
  wakeMin: number,
  awakeSpanMin: number,
  sleepHours: number,
  caffeineLogsMin: number[],
): { processC: number; processS: number; readiness: number } {
  const cbtMin = modDay(wakeMin - 120);
  const hrsFromCbt = offsetFromAnchor(tMin, cbtMin) / 60;
  const phi = (2 * Math.PI * hrsFromCbt) / 24;
  const awakeSpanHours = awakeSpanMin / 60;

  // Dynamic DLMO position anchored ~1.5h before bedtime (relative to CBTmin = awakeSpanHours + 0.5)
  const dlmoCenterFromCbt = Math.min(20.5, Math.max(15.5, awakeSpanHours + 1.2));

  const baseCircadian = 0.52 - 0.36 * Math.cos(phi);
  const morningCrest = 0.28 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 6.2) / 2.5, 2));
  const afternoonDip = -0.26 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 10.2) / 1.85, 2));
  const eveningCrest = 0.20 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, 13.8) / 2.2, 2));
  const dlmoDrop = -0.24 * Math.exp(-Math.pow(circularHourDist(hrsFromCbt, dlmoCenterFromCbt) / 2.2, 2));

  const processC = Math.max(
    0.08,
    Math.min(0.96, baseCircadian + morningCrest + afternoonDip + eveningCrest + dlmoDrop),
  );

  const offWake = offsetFromAnchor(tMin, wakeMin);
  const isAwake = offWake < awakeSpanMin;
  // Shorter sleep leaves higher residual morning adenosine S0
  const s0 = Math.min(0.48, Math.max(0.08, 0.12 + Math.max(0, 7.8 - sleepHours) * 0.085));

  let processS: number;
  if (isAwake) {
    processS = 1 - (1 - s0) * Math.exp(-(offWake / 60) / TAU_RISE_H);
  } else {
    const sBed = 1 - (1 - s0) * Math.exp(-awakeSpanHours / TAU_RISE_H);
    const hrsAsleep = (offWake - awakeSpanMin) / 60;
    processS = sBed * Math.exp(-hrsAsleep / TAU_DECAY_H);
  }

  // Sleep inertia clears exponentially in the first ~45–60 minutes after waking
  const inertia = isAwake ? 0.24 * Math.exp(-(offWake / 60) / 0.55) : 0;

  // Caffeine temporarily masks perceived sleep pressure without erasing Process S
  const activeCaffMg = isAwake ? computeActiveCaffeineMg(caffeineLogsMin, tMin, wakeMin) : 0;
  const caffBoost = Math.min(0.11, (activeCaffMg / 140) * 0.08);

  const readiness = isAwake
    ? Math.max(0.14, Math.min(0.96, processC * 0.84 + (1 - processS) * 0.28 - 0.1 + caffBoost - inertia))
    : Math.max(0.06, Math.min(0.26, processC * 0.38));

  return { processC, processS, readiness };
}

/** Smooth circular kernel estimate of personal logged energy from 1-tap check-ins */
function evaluatePersonalEnergy(history: EnergyCheckIn[], targetMin: number): number | null {
  if (history.length < 3) return null;

  const nowMs = Date.now();
  const sigmaMin = 75;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const entry of history) {
    const dist = circularMinDist(entry.minuteOfDay, targetMin);
    if (dist > sigmaMin * 2.5) continue;
    // Recency half-life of 21 days so your curve evolves with your life
    const ageDays = Math.max(0, (nowMs - entry.timestamp) / 86_400_000);
    const recencyW = Math.pow(0.5, ageDays / 21);
    const kernelW = Math.exp(-0.5 * Math.pow(dist / sigmaMin, 2));
    const w = kernelW * recencyW;
    // Map level 1..3 -> 0.25, 0.60, 0.92
    const val = entry.level === 3 ? 0.92 : entry.level === 2 ? 0.6 : 0.25;
    weightedSum += val * w;
    totalWeight += w;
  }

  if (totalWeight < 0.35) return null;
  return Math.max(0.15, Math.min(0.95, weightedSum / totalWeight));
}

function computePersonalInsight(history: EnergyCheckIn[]): PersonalPeakInsight | null {
  if (history.length < 3) return null;

  let bestMin = 630;
  let bestVal = -1;
  let worstMin = 870;
  let worstVal = 2;

  for (let m = 0; m < 1440; m += 15) {
    const val = evaluatePersonalEnergy(history, m);
    if (val === null) continue;
    if (val > bestVal) {
      bestVal = val;
      bestMin = m;
    }
    if (val < worstVal) {
      worstVal = val;
      worstMin = m;
    }
  }

  if (bestVal < 0) return null;

  return {
    sampleCount: history.length,
    peakStartMin: modDay(bestMin - 45),
    peakEndMin: modDay(bestMin + 60),
    lowStartMin: modDay(worstMin - 45),
    lowEndMin: modDay(worstMin + 45),
    confidence: history.length >= 10 ? 'clear' : 'emerging',
  };
}

function computeSolarAlignment(
  wakeMin: number,
  bedMin: number,
  solar: SolarTimes,
): SolarAlignmentInfo {
  const sleepDur = cyclicDuration(bedMin, wakeMin);
  const sleepMidpoint = modDay(bedMin + sleepDur / 2);
  const solarMidnight = modDay(solar.solarNoonMin + 720);

  // Signed circular difference: positive means sleeping later than solar night
  let drift = modDay(sleepMidpoint - solarMidnight);
  if (drift > 720) drift -= 1440;

  const absDrift = Math.abs(drift);
  if (absDrift <= 135) {
    return {
      driftMinutes: Math.round(drift),
      status: 'aligned',
      label: 'Solar-aligned',
      note: 'Your sleep window tracks local solar night closely.',
    };
  }
  if (absDrift <= 240) {
    return {
      driftMinutes: Math.round(drift),
      status: 'mild-drift',
      label: `${formatDuration(absDrift)} ${drift > 0 ? 'later' : 'earlier'} than solar night`,
      note: 'Moderate social-solar offset. Bright morning outdoor light helps keep your anchor crisp.',
    };
  }
  return {
    driftMinutes: Math.round(drift),
    status: 'delayed',
    label: `${formatDuration(absDrift)} ${drift > 0 ? 'after' : 'before'} solar midnight`,
    note: 'Late chronotype / schedule offset. Morning sunlight immediately after waking is your strongest anchor if you ever want to shift earlier.',
  };
}

function classifyBiologicalState(
  nowMin: number,
  wakeMin: number,
  awakeSpanMin: number,
  readiness: number,
  sleepPressure: number,
): string {
  const offWake = offsetFromAnchor(nowMin, wakeMin);
  if (offWake >= awakeSpanMin) return 'Nocturnal Recovery';

  const hrsAwake = offWake / 60;
  const minsUntilBed = awakeSpanMin - offWake;

  if (hrsAwake < 0.85) return 'Sleep Inertia Clearing';
  if (minsUntilBed <= 125) return 'Melatonin Rise (DLMO)';
  if (hrsAwake >= 6.8 && hrsAwake <= 9.2 && readiness < 0.68) return 'Post-Lunch Circadian Dip';
  if (hrsAwake >= 2.2 && hrsAwake <= 6.2 && readiness >= 0.68) return 'Morning Cognitive Crest';
  if (hrsAwake >= 9.5 && minsUntilBed > 150 && readiness >= 0.72) return 'Second-Wind Peak';
  if (sleepPressure >= 0.62) return 'Rising Sleep Pressure';
  return 'Steady Baseline';
}

export function computeBioSnapshot(
  nowMinRaw: number,
  wakeMin: number,
  bedMin: number,
  solar: SolarTimes,
  weather: WeatherData | null,
  bioStore: BioLogStore,
  use24HourFormat: boolean,
): BioSnapshot {
  const nowMin = modDay(nowMinRaw);
  const awakeSpanMin = cyclicDuration(wakeMin, bedMin);
  const habitualSleepHours = (1440 - awakeSpanMin) / 60;
  const sleepHours = bioStore.daily.lastNightSleepHours ?? habitualSleepHours;
  const sleepDebtHours = Math.max(0, Math.round((habitualSleepHours - sleepHours) * 10) / 10);
  const cbtMin = modDay(wakeMin - 120);

  const current = evaluatePoint(
    nowMin,
    wakeMin,
    awakeSpanMin,
    sleepHours,
    bioStore.daily.caffeineLogsMin,
  );

  // Build 96-point 24-hour curve (every 15 minutes)
  const curve24h: BioCurvePoint[] = [];
  for (let i = 0; i < 96; i++) {
    const m = i * 15;
    const pt = evaluatePoint(
      m,
      wakeMin,
      awakeSpanMin,
      sleepHours,
      bioStore.daily.caffeineLogsMin,
    );
    curve24h.push({
      minuteOfDay: m,
      processC: pt.processC,
      processS: pt.processS,
      readiness: pt.readiness,
      personalEnergy: evaluatePersonalEnergy(bioStore.history, m),
    });
  }

  // Three Actionable Biological Gates
  const nowOff = offsetFromAnchor(nowMin, wakeMin);
  const srOff = offsetFromAnchor(solar.sunriseMin, wakeMin);
  // Morning light anchor begins at wake (or at sunrise if waking before dawn within 3h)
  const lightStartMin = srOff > 0 && srOff < 180 ? solar.sunriseMin : wakeMin;
  const lightStartOff = offsetFromAnchor(lightStartMin, wakeMin);
  const lightEndOff = lightStartOff + 90;
  const lightEndMin = modDay(lightStartMin + 90);

  const caffCutoffMin = modDay(bedMin - 540); // 9 hours prior to bedtime
  const caffCutoffOff = offsetFromAnchor(caffCutoffMin, wakeMin);

  const dlmoMin = modDay(bedMin - 120); // 2 hours prior to bedtime
  const dlmoOff = offsetFromAnchor(dlmoMin, wakeMin);

  const lightDurationAdvice =
    weather && weather.cloudCover >= 70
      ? '15–20 min outdoors (overcast sky still delivers ~10,000 lux)'
      : '8–12 min direct outdoor morning light';

  const gates: BiologicalGate[] = [
    {
      id: 'light-anchor',
      label: 'Morning Light Anchor',
      shortLabel: 'Light Anchor',
      minuteOfDay: lightStartMin,
      endMinuteOfDay: lightEndMin,
      color: '#E8B24A',
      status:
        bioStore.daily.gotMorningLight || nowOff >= lightEndOff
          ? 'passed'
          : nowOff >= lightStartOff
            ? 'active'
            : 'upcoming',
      minutesUntil:
        nowOff < lightStartOff
          ? lightStartOff - nowOff
          : nowOff < lightEndOff
            ? lightEndOff - nowOff
            : 1440 - nowOff + lightStartOff,
      scienceNote: bioStore.daily.gotMorningLight
        ? 'Anchored today — bright morning light sets tonight’s ~14–16h melatonin timer.'
        : `${lightDurationAdvice} suppresses residual melatonin and sharpens daytime alertness.`,
    },
    {
      id: 'caffeine-cutoff',
      label: 'Caffeine Cutoff',
      shortLabel: 'Caffeine Cutoff',
      minuteOfDay: caffCutoffMin,
      color: '#C78652',
      status:
        nowOff >= caffCutoffOff && nowOff < awakeSpanMin
          ? 'passed'
          : Math.abs(nowOff - caffCutoffOff) <= 30
            ? 'active'
            : 'upcoming',
      minutesUntil:
        nowOff < caffCutoffOff
          ? caffCutoffOff - nowOff
          : 1440 - nowOff + caffCutoffOff,
      scienceNote: `9h before bedtime (${formatClockTime(caffCutoffMin, use24HourFormat)}). With a ~5.5h half-life, stopping here protects deep slow-wave sleep.`,
    },
    {
      id: 'melatonin-onset',
      label: 'Melatonin Onset (DLMO)',
      shortLabel: 'Melatonin Rise',
      minuteOfDay: dlmoMin,
      color: '#8C84C4',
      status:
        nowOff >= awakeSpanMin
          ? 'passed'
          : nowOff >= dlmoOff
            ? 'active'
            : 'upcoming',
      minutesUntil:
        nowOff < dlmoOff
          ? dlmoOff - nowOff
          : nowOff < awakeSpanMin
            ? awakeSpanMin - nowOff
            : 1440 - nowOff + dlmoOff,
      scienceNote: `~2h before sleep (${formatClockTime(dlmoMin, use24HourFormat)}). Retinal light sensitivity peaks — warm, dim lighting lets natural melatonin rise.`,
    },
  ];

  // Pick the most relevant gate right now (active first, otherwise soonest upcoming)
  const activeGate = gates.find((g) => g.status === 'active');
  const upcomingGates = gates
    .filter((g) => g.status === 'upcoming')
    .sort((a, b) => a.minutesUntil - b.minutesUntil);
  const nextGate = activeGate ?? upcomingGates[0] ?? gates[0];

  const caffeineActiveMg = computeActiveCaffeineMg(
    bioStore.daily.caffeineLogsMin,
    nowMin,
    wakeMin,
  );
  const caffeineAtBedtimeMg = computeActiveCaffeineMg(
    bioStore.daily.caffeineLogsMin,
    bedMin,
    wakeMin,
  );

  // Recent check-in within the last 120 minutes today (guards against sub-minute rounding wrap)
  const nowTimestamp = Date.now();
  const recentCheckIn =
    bioStore.history
      .filter((c) => c.dateKey === bioStore.daily.dateKey)
      .filter((c) => {
        const withinClockWindow = circularMinDist(nowMin, c.minuteOfDay) <= 120;
        const withinRealTime = nowTimestamp - c.timestamp <= 120 * 60 * 1000;
        return withinClockWindow || withinRealTime;
      })
      .sort((a, b) => b.timestamp - a.timestamp)[0] ?? null;

  const stateLabel = classifyBiologicalState(
    nowMin,
    wakeMin,
    awakeSpanMin,
    current.readiness,
    current.processS,
  );

  // Adaptive biological guidance — empathetic, never scolding
  let bioGuidance: string;
  if (recentCheckIn?.level === 1 && nowOff < awakeSpanMin) {
    bioGuidance =
      'Low energy logged — skip friction. Try a 20m walk, water, or a lighter 45m sprint.';
  } else if (sleepDebtHours >= 1.2 && nowOff < awakeSpanMin) {
    bioGuidance = `~${sleepDebtHours}h sleep debt today — expect earlier sleep pressure; protect your midday recharge.`;
  } else if (caffeineAtBedtimeMg >= 35 && nowOff < awakeSpanMin) {
    bioGuidance = `~${caffeineAtBedtimeMg}mg caffeine may linger at bedtime — switch to water or herbal tea now.`;
  } else if (stateLabel === 'Morning Cognitive Crest') {
    bioGuidance = 'Estimated morning alertness crest — ideal window for deep architecture and hard problems.';
  } else if (stateLabel === 'Post-Lunch Circadian Dip') {
    bioGuidance = 'Natural mid-afternoon dip — favor walks, reviews, or a 15–20m non-sleep deep rest.';
  } else if (stateLabel === 'Second-Wind Peak') {
    bioGuidance = 'Late-day coordination & second-wind peak — strong window for shipping or training.';
  } else if (stateLabel === 'Melatonin Rise (DLMO)') {
    bioGuidance = 'Estimated melatonin onset window — dim overhead lights and step away from bright screens.';
  } else if (stateLabel === 'Sleep Inertia Clearing') {
    bioGuidance = bioStore.daily.gotMorningLight
      ? 'Morning light logged — alertness will climb naturally over the next hour.'
      : 'Sleep inertia clears over 45–60m — outdoor daylight accelerates the wake signal.';
  } else if (stateLabel === 'Nocturnal Recovery') {
    bioGuidance = `Adenosine clearing exponentially during sleep · Estimated nadir near ${formatClockTime(cbtMin, use24HourFormat)}.`;
  } else {
    bioGuidance = 'Steady biological baseline — match task difficulty to how your body actually feels.';
  }

  return {
    alertness: current.processC,
    sleepPressure: current.processS,
    readiness: current.readiness,
    stateLabel,
    bioGuidance,
    cbtMin,
    caffeineActiveMg,
    caffeineAtBedtimeMg,
    sleepDebtHours,
    gates,
    nextGate,
    solarAlignment: computeSolarAlignment(wakeMin, bedMin, solar),
    curve24h,
    personalInsight: computePersonalInsight(bioStore.history),
    recentCheckIn,
  };
}
