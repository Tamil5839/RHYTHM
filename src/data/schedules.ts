import type {
  AppSettings,
  DayProfile,
  LocationConfig,
  PhaseDefinition,
  PhaseOverride,
  RhythmMode,
  SolarTimes,
} from '../types/rhythm';
import { cyclicDuration, modDay } from '../engine/timeMath';

export const BENGALURU_LOCATION: LocationConfig = {
  name: 'Bengaluru',
  region: 'Karnataka, India',
  latitude: 12.9716,
  longitude: 77.5946,
  timezone: 'Asia/Kolkata',
  source: 'default',
};

/** Mode 1 — Exact 7-phase Reference Rhythm */
export const REFERENCE_PHASES: PhaseDefinition[] = [
  {
    id: 'ref-morning-reset',
    name: 'Morning Reset',
    shortName: 'Morning Reset',
    emoji: '🌅',
    prompt: 'Step into daylight, hydrate, and gently anchor your mind.',
    transitionCue: 'Good morning, {name}. Your day begins.',
    startMin: 360, // 6:00 AM
    endMin: 540, // 9:00 AM
    color: '#E5A832',
    nightColor: '#F0BC52',
    category: 'wake',
  },
  {
    id: 'ref-deep-focus',
    name: 'Deep Focus',
    shortName: 'Deep Focus',
    emoji: '🧠',
    prompt: 'Solve difficult problems. Build something.',
    transitionCue: 'Your focus window is open.',
    startMin: 540, // 9:00 AM
    endMin: 720, // 12:00 PM
    color: '#2F82C4',
    nightColor: '#57A5E5',
    category: 'focus',
  },
  {
    id: 'ref-recharge',
    name: 'Recharge',
    shortName: 'Recharge',
    emoji: '🌿',
    prompt: 'Lunch, unhurried movement, and mental decompression.',
    transitionCue: 'Step away and take a short walk.',
    startMin: 720, // 12:00 PM
    endMin: 900, // 3:00 PM
    color: '#559E74',
    nightColor: '#76C195',
    category: 'recharge',
  },
  {
    id: 'ref-physical-activity',
    name: 'Physical Activity',
    shortName: 'Activity',
    emoji: '⚡',
    prompt: 'Move your body. Release energy and restore momentum.',
    transitionCue: 'Time to move.',
    startMin: 900, // 3:00 PM
    endMin: 1080, // 6:00 PM
    color: '#E47835',
    nightColor: '#F29357',
    category: 'movement',
  },
  {
    id: 'ref-evening-relaxation',
    name: 'Evening Relaxation',
    shortName: 'Relaxation',
    emoji: '🌇',
    prompt: 'Unwind, share a meal, and let the workday dissolve.',
    transitionCue: 'Your workday is ending.',
    startMin: 1080, // 6:00 PM
    endMin: 1260, // 9:00 PM
    color: '#D85A58',
    nightColor: '#E77B79',
    category: 'personal',
  },
  {
    id: 'ref-digital-sunset',
    name: 'Digital Sunset',
    shortName: 'Digital Sunset',
    emoji: '📖',
    prompt: 'Dim screens. Read, reflect, and quiet the nervous system.',
    transitionCue: 'Tomorrow can wait.',
    startMin: 1260, // 9:00 PM
    endMin: 1350, // 10:30 PM
    color: '#7D74B2',
    nightColor: '#A199D1',
    category: 'winddown',
  },
  {
    id: 'ref-sleep-recovery',
    name: 'Sleep & Recovery',
    shortName: 'Recovery',
    emoji: '🌙',
    prompt: 'Deep rest. Let memory consolidate and your body repair.',
    transitionCue: 'Your recovery window begins.',
    startMin: 1350, // 10:30 PM
    endMin: 360, // 6:00 AM
    color: '#2B406E',
    nightColor: '#4A66A1',
    category: 'sleep',
    isSleep: true,
  },
];

/** Mode 2 — Personal Rhythm (Kalai's Bengaluru SWE Weekday Routine) */
export const PERSONAL_WEEKDAY_PHASES: PhaseDefinition[] = [
  {
    id: 'per-wake-reset',
    name: 'Wake & Reset',
    shortName: 'Wake & Reset',
    emoji: '🌅',
    prompt: 'Morning light, freshen up, and a grounded breakfast.',
    transitionCue: 'Good morning, {name}. Your day begins.',
    startMin: 480, // 8:00 AM
    endMin: 540, // 9:00 AM
    color: '#E5A832',
    nightColor: '#F0BC52',
    category: 'wake',
  },
  {
    id: 'per-preparation',
    name: 'Preparation',
    shortName: 'Preparation',
    emoji: '🚶',
    prompt: 'Get ready, commute calmly, and set your top intention.',
    transitionCue: 'Ease into the day ahead.',
    startMin: 540, // 9:00 AM
    endMin: 630, // 10:30 AM
    color: '#C89B45',
    nightColor: '#DFB664',
    category: 'wake',
  },
  {
    id: 'per-deep-focus',
    name: 'Deep Focus',
    shortName: 'Deep Focus',
    emoji: '🧠',
    prompt: 'Architecture, coding, and hard engineering problems.',
    transitionCue: 'Your focus window is open.',
    startMin: 630, // 10:30 AM
    endMin: 780, // 1:00 PM
    color: '#2F82C4',
    nightColor: '#57A5E5',
    category: 'focus',
  },
  {
    id: 'per-recharge',
    name: 'Recharge',
    shortName: 'Recharge',
    emoji: '🍃',
    prompt: 'Step away from screens for lunch and a gentle walk.',
    transitionCue: 'Take a short walk and refuel.',
    startMin: 780, // 1:00 PM
    endMin: 840, // 2:00 PM
    color: '#559E74',
    nightColor: '#76C195',
    category: 'recharge',
  },
  {
    id: 'per-light-work',
    name: 'Light Work',
    shortName: 'Light Work',
    emoji: '💻',
    prompt: 'Code reviews, testing, syncs, and collaborative flow.',
    transitionCue: 'Ease back in with lighter tasks.',
    startMin: 840, // 2:00 PM
    endMin: 960, // 4:00 PM
    color: '#4B8EA8',
    nightColor: '#6EB2CC',
    category: 'focus',
  },
  {
    id: 'per-second-focus',
    name: 'Second Focus',
    shortName: 'Second Focus',
    emoji: '🚀',
    prompt: 'Ship features, debug deeply, and close open loops.',
    transitionCue: 'Second wind — finish strong.',
    startMin: 960, // 4:00 PM
    endMin: 1140, // 7:00 PM
    color: '#2872B2',
    nightColor: '#4E98D9',
    category: 'focus',
  },
  {
    id: 'per-movement',
    name: 'Movement',
    shortName: 'Movement',
    emoji: '🏋️',
    prompt: 'Leave work behind — commute, lift, or run.',
    transitionCue: 'Time to move.',
    startMin: 1140, // 7:00 PM
    endMin: 1230, // 8:30 PM
    color: '#E47835',
    nightColor: '#F29357',
    category: 'movement',
  },
  {
    id: 'per-relaxation',
    name: 'Relaxation',
    shortName: 'Relaxation',
    emoji: '🌇',
    prompt: 'Dinner, conversation, and unhurried personal time.',
    transitionCue: 'Your workday is ending.',
    startMin: 1230, // 8:30 PM
    endMin: 1320, // 10:00 PM
    color: '#D85A58',
    nightColor: '#E77B79',
    category: 'personal',
  },
  {
    id: 'per-creation',
    name: 'Creation',
    shortName: 'Creation',
    emoji: '💡',
    prompt: 'Curiosity hour — AI experiments and personal projects.',
    transitionCue: 'Build something purely for yourself.',
    startMin: 1320, // 10:00 PM
    endMin: 1380, // 11:00 PM
    color: '#C76D8E',
    nightColor: '#DE8EAD',
    category: 'personal',
  },
  {
    id: 'per-digital-sunset',
    name: 'Digital Sunset',
    shortName: 'Digital Sunset',
    emoji: '📖',
    prompt: 'Put the phone down. Read and slow your breathing.',
    transitionCue: 'Tomorrow can wait.',
    startMin: 1380, // 11:00 PM
    endMin: 0, // 12:00 AM
    color: '#7D74B2',
    nightColor: '#A199D1',
    category: 'winddown',
  },
  {
    id: 'per-recovery',
    name: 'Recovery',
    shortName: 'Recovery',
    emoji: '🌙',
    prompt: 'Deep sleep. Restore focus for tomorrow.',
    transitionCue: 'Your recovery window begins.',
    startMin: 0, // 12:00 AM
    endMin: 480, // 8:00 AM
    color: '#2B406E',
    nightColor: '#4A66A1',
    category: 'sleep',
    isSleep: true,
  },
];

/** Mode 2 — Relaxed Weekend Routine */
export const PERSONAL_WEEKEND_PHASES: PhaseDefinition[] = [
  {
    id: 'wkd-slow-morning',
    name: 'Slow Morning',
    shortName: 'Slow Morning',
    emoji: '🌅',
    prompt: 'Coffee, sunlight, and no rush.',
    transitionCue: 'Good morning, {name}. Take the morning slowly.',
    startMin: 540, // 9:00 AM
    endMin: 660, // 11:00 AM
    color: '#E5A832',
    nightColor: '#F0BC52',
    category: 'wake',
  },
  {
    id: 'wkd-deep-craft',
    name: 'Personal Flow',
    shortName: 'Personal Flow',
    emoji: '🧠',
    prompt: 'Deep reading, side projects, or learning something new.',
    transitionCue: 'Uninterrupted flow time.',
    startMin: 660, // 11:00 AM
    endMin: 810, // 1:30 PM
    color: '#2F82C4',
    nightColor: '#57A5E5',
    category: 'focus',
  },
  {
    id: 'wkd-recharge',
    name: 'Lunch & Recharge',
    shortName: 'Recharge',
    emoji: '🌿',
    prompt: 'A proper meal, rest, or catching up with friends.',
    transitionCue: 'Slow down and recharge.',
    startMin: 810, // 1:30 PM
    endMin: 960, // 4:00 PM
    color: '#559E74',
    nightColor: '#76C195',
    category: 'recharge',
  },
  {
    id: 'wkd-movement',
    name: 'Outdoors & Move',
    shortName: 'Movement',
    emoji: '⚡',
    prompt: 'Long walk, sport, or exploring the city.',
    transitionCue: 'Time to move and step outside.',
    startMin: 960, // 4:00 PM
    endMin: 1110, // 6:30 PM
    color: '#E47835',
    nightColor: '#F29357',
    category: 'movement',
  },
  {
    id: 'wkd-evening',
    name: 'Evening Unwind',
    shortName: 'Evening',
    emoji: '🌇',
    prompt: 'Dinner, music, film, or quiet companionship.',
    transitionCue: 'Enjoy a peaceful evening.',
    startMin: 1110, // 6:30 PM
    endMin: 1320, // 10:00 PM
    color: '#D85A58',
    nightColor: '#E77B79',
    category: 'personal',
  },
  {
    id: 'wkd-creation',
    name: 'Evening Spark',
    shortName: 'Creation',
    emoji: '💡',
    prompt: 'Light tinkering, journaling, or setting up the week.',
    transitionCue: 'Capture a few ideas before winding down.',
    startMin: 1320, // 10:00 PM
    endMin: 1410, // 11:30 PM
    color: '#C76D8E',
    nightColor: '#DE8EAD',
    category: 'personal',
  },
  {
    id: 'wkd-digital-sunset',
    name: 'Digital Sunset',
    shortName: 'Digital Sunset',
    emoji: '📖',
    prompt: 'Warm light, book in hand, screens asleep.',
    transitionCue: 'Tomorrow can wait.',
    startMin: 1410, // 11:30 PM
    endMin: 30, // 12:30 AM
    color: '#7D74B2',
    nightColor: '#A199D1',
    category: 'winddown',
  },
  {
    id: 'wkd-recovery',
    name: 'Deep Recovery',
    shortName: 'Recovery',
    emoji: '🌙',
    prompt: 'Full nocturnal recovery.',
    transitionCue: 'Your recovery window begins.',
    startMin: 30, // 12:30 AM
    endMin: 540, // 9:00 AM
    color: '#2B406E',
    nightColor: '#4A66A1',
    category: 'sleep',
    isSleep: true,
  },
];

/**
 * Scale an ordered schedule template cleanly into any [wakeMin, bedMin) awake window.
 * Preserves exact reference minutes when wake/bed match template defaults.
 */
export function scaleScheduleToWindow(
  template: PhaseDefinition[],
  wakeMin: number,
  bedMin: number,
  overrides: Record<string, PhaseOverride> = {},
  userName = 'Kalai',
): PhaseDefinition[] {
  const safeWake = modDay(wakeMin);
  const safeBed = modDay(bedMin);
  const awakePhases = template.filter((p) => !p.isSleep);
  const sleepPhase = template.find((p) => p.isSleep) ?? template[template.length - 1];

  const defaultWake = template[0].startMin;
  const defaultBed = sleepPhase.startMin;
  const targetAwakeTotal = Math.max(240, Math.min(1260, cyclicDuration(safeWake, safeBed)));
  const effectiveBed = modDay(safeWake + targetAwakeTotal);

  const isExactDefault = safeWake === defaultWake && effectiveBed === defaultBed;

  const baseDurations = awakePhases.map((p) => cyclicDuration(p.startMin, p.endMin));
  const baseTotal = baseDurations.reduce((acc, d) => acc + d, 0);

  let allocatedDurations: number[];
  if (isExactDefault) {
    allocatedDurations = baseDurations;
  } else {
    // Proportional allocation rounded to nearest 5 minutes with exact remainder conservation
    const raw = baseDurations.map((d) => (d / baseTotal) * targetAwakeTotal);
    const rounded = raw.map((d) => Math.max(20, Math.round(d / 5) * 5));
    let delta = targetAwakeTotal - rounded.reduce((a, b) => a + b, 0);

    // Adjust largest phases by +/-5 or +/-1 min until exact sum matches targetAwakeTotal
    const indicesBySize = rounded
      .map((val, idx) => ({ val, idx }))
      .sort((a, b) => b.val - a.val)
      .map((x) => x.idx);

    let stepCursor = 0;
    while (delta !== 0 && stepCursor < 500) {
      const idx = indicesBySize[stepCursor % indicesBySize.length];
      const step = Math.abs(delta) >= 5 ? 5 * Math.sign(delta) : Math.sign(delta);
      if (rounded[idx] + step >= 15) {
        rounded[idx] += step;
        delta -= step;
      }
      stepCursor += 1;
    }
    allocatedDurations = rounded;
  }

  let cursorMin = safeWake;
  const result: PhaseDefinition[] = awakePhases.map((phase, idx) => {
    const startMin = modDay(cursorMin);
    const endMin = modDay(cursorMin + allocatedDurations[idx]);
    cursorMin = endMin;

    const override = overrides[phase.id];
    return {
      ...phase,
      name: override?.name?.trim() || phase.name,
      prompt: override?.prompt?.trim() || phase.prompt,
      transitionCue: phase.transitionCue.replace('{name}', userName || 'friend'),
      startMin,
      endMin,
    };
  });

  const sleepOverride = overrides[sleepPhase.id];
  result.push({
    ...sleepPhase,
    name: sleepOverride?.name?.trim() || sleepPhase.name,
    prompt: sleepOverride?.prompt?.trim() || sleepPhase.prompt,
    transitionCue: sleepPhase.transitionCue.replace('{name}', userName || 'friend'),
    startMin: effectiveBed,
    endMin: safeWake,
    isSleep: true,
  });

  return result;
}

export function resolveEffectiveDayType(profile: DayProfile, date: Date): 'weekday' | 'weekend' {
  if (profile === 'weekday' || profile === 'weekend') return profile;
  const day = date.getDay();
  return day === 0 || day === 6 ? 'weekend' : 'weekday';
}

export interface ActiveScheduleResult {
  phases: PhaseDefinition[];
  wakeMin: number;
  bedMin: number;
  modeLabel: string;
  subtitle: string;
  dayType: 'weekday' | 'weekend';
}

/**
 * Resolve the active phase list and wake/bed anchors from settings + solar context.
 */
export function buildActiveSchedule(
  settings: AppSettings,
  solarTimes: SolarTimes,
  referenceDate: Date = new Date(),
): ActiveScheduleResult {
  const dayType = resolveEffectiveDayType(settings.dayProfile, referenceDate);

  if (settings.mode === 'reference') {
    const wakeMin = settings.referenceWakeMin;
    const bedMin = settings.referenceBedMin;
    return {
      phases: scaleScheduleToWindow(
        REFERENCE_PHASES,
        wakeMin,
        bedMin,
        settings.phaseOverrides,
        settings.userName,
      ),
      wakeMin,
      bedMin,
      modeLabel: 'Reference Rhythm',
      subtitle: 'Classic 7-phase circadian arc',
      dayType,
    };
  }

  if (settings.mode === 'personal') {
    const isWeekend = dayType === 'weekend';
    const template = isWeekend ? PERSONAL_WEEKEND_PHASES : PERSONAL_WEEKDAY_PHASES;
    const wakeMin = isWeekend ? settings.weekendWakeMin : settings.personalWakeMin;
    const bedMin = isWeekend ? settings.weekendBedMin : settings.personalBedMin;
    return {
      phases: scaleScheduleToWindow(
        template,
        wakeMin,
        bedMin,
        settings.phaseOverrides,
        settings.userName,
      ),
      wakeMin,
      bedMin,
      modeLabel: 'Personal Rhythm',
      subtitle: isWeekend ? 'Weekend flow' : 'Bengaluru workday rhythm',
      dayType,
    };
  }

  // Mode 3 — Adaptive Rhythm: anchored to actual recorded wake time + sleep target + solar sunset cues
  const wakeMin = modDay(settings.adaptiveWakeMin);
  const sleepTarget = Math.max(360, Math.min(600, settings.adaptiveSleepTargetMin));
  const bedMin = modDay(wakeMin - sleepTarget);

  const baseTemplate =
    dayType === 'weekend' ? PERSONAL_WEEKEND_PHASES : REFERENCE_PHASES;

  // Enrich prompts gently with solar awareness while keeping planned schedule distinct from measured solar facts
  const adaptivePhases = scaleScheduleToWindow(
    baseTemplate,
    wakeMin,
    bedMin,
    settings.phaseOverrides,
    settings.userName,
  ).map((phase) => {
    if (phase.category === 'wake' && wakeMin > solarTimes.sunriseMin + 90) {
      return {
        ...phase,
        prompt: 'Later wake detected — bright outdoor light now helps reset your clock.',
      };
    }
    return phase;
  });

  return {
    phases: adaptivePhases,
    wakeMin,
    bedMin,
    modeLabel: 'Adaptive Rhythm',
    subtitle: 'Anchored to today’s wake & local sun',
    dayType,
  };
}

export const MODE_DESCRIPTIONS: Record<
  RhythmMode,
  { title: string; badge: string; description: string }
> = {
  reference: {
    title: 'Reference Rhythm',
    badge: '7 Phases',
    description: 'The timeless seven-phase circadian dial. Scales gently around your wake and sleep times.',
  },
  personal: {
    title: 'Personal Rhythm',
    badge: 'Workday & Weekend',
    description: 'Tailored around a deep-work engineering day in Bengaluru, with separate weekday and weekend profiles.',
  },
  adaptive: {
    title: 'Adaptive Rhythm',
    badge: 'Wake + Solar',
    description: 'Adapts flexible windows around your actual wake-up time today and aligns cues with local sunrise & sunset.',
  },
};

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSettings(): AppSettings {
  return {
    userName: 'Kalai',
    mode: 'reference',
    dayProfile: 'auto',
    referenceWakeMin: 360, // 6:00 AM
    referenceBedMin: 1350, // 10:30 PM
    personalWakeMin: 480, // 8:00 AM
    personalBedMin: 0, // 12:00 AM
    weekendWakeMin: 540, // 9:00 AM
    weekendBedMin: 30, // 12:30 AM
    adaptiveWakeMin: 510, // 8:30 AM
    adaptiveWakeDate: getTodayDateKey(),
    adaptiveSleepTargetMin: 480, // 8h target sleep
    showClockNumbers: false, // Hidden by default!
    showBioWave: true, // Living circadian alertness ribbon & biological gates
    activeView: 'clock',
    use24HourFormat: false,
    notificationsEnabled: false,
    location: BENGALURU_LOCATION,
    phaseOverrides: {},
  };
}
