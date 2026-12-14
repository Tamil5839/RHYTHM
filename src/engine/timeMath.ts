import type {
  ComputedPhase,
  DaySnapshot,
  OpportunitySlice,
  PhaseCategory,
  PhaseDefinition,
} from '../types/rhythm';

export const MINUTES_PER_DAY = 1440;

/** Normalize any minute value into [0, 1440) */
export function modDay(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** Forward circular distance from `start` to `end` in (0, 1440] */
export function cyclicDuration(startMin: number, endMin: number): number {
  const diff = modDay(endMin - startMin);
  return diff === 0 ? MINUTES_PER_DAY : diff;
}

/** Offset of `minuteOfDay` relative to `anchorMin` in [0, 1440) */
export function offsetFromAnchor(minuteOfDay: number, anchorMin: number): number {
  return modDay(minuteOfDay - anchorMin);
}

/**
 * Map minute-of-day [0, 1440) to compass angle in degrees (0° = top, clockwise).
 * 12:00 PM (720) -> 0° (top / solar zenith)
 *  6:00 PM (1080) -> 90° (right / sunset)
 * 12:00 AM (0)    -> 180° (bottom / midnight nadir)
 *  6:00 AM (360)  -> 270° (left / sunrise)
 */
export function minuteToDialAngle(minuteOfDay: number): number {
  return (modDay(minuteOfDay - 720) / MINUTES_PER_DAY) * 360;
}

/** Convert compass degrees (0° = top, clockwise) to SVG Cartesian point */
export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/** Build an SVG annular sector (donut slice) path clockwise from startDeg by sweepDeg */
export function describeArcSector(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startDeg: number,
  sweepDeg: number,
): string {
  const clampedSweep = Math.min(Math.max(sweepDeg, 0.2), 359.8);
  const endDeg = startDeg + clampedSweep;
  const largeArc = clampedSweep > 180 ? 1 : 0;

  const outerStart = polarToCartesian(cx, cy, outerRadius, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerRadius, endDeg);
  const innerEnd = polarToCartesian(cx, cy, innerRadius, endDeg);
  const innerStart = polarToCartesian(cx, cy, innerRadius, startDeg);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerRadius.toFixed(2)} ${outerRadius.toFixed(2)} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerRadius.toFixed(2)} ${innerRadius.toFixed(2)} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/** Build a stroked SVG arc path clockwise from startDeg by sweepDeg */
export function describeStrokeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  sweepDeg: number,
): string {
  const clampedSweep = Math.min(Math.max(sweepDeg, 0.2), 359.8);
  const endDeg = startDeg + clampedSweep;
  const largeArc = clampedSweep > 180 ? 1 : 0;

  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);

  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/** Format duration cleanly like "01h 23m" or "42m" */
export function formatDuration(totalMinutes: number, paddedHours = false): string {
  const safeMin = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMin / 60);
  const mins = safeMin % 60;

  if (hours === 0) {
    return `${mins}m`;
  }
  const hStr = paddedHours ? String(hours).padStart(2, '0') : String(hours);
  if (mins === 0) {
    return `${hStr}h`;
  }
  const mStr = String(mins).padStart(2, '0');
  return `${hStr}h ${mStr}m`;
}

/** Format compact countdown like "1h 23m" or "01h 23m" for the center dial */
export function formatCountdown(totalMinutes: number): {
  primary: string;
  compact: string;
} {
  const safeMin = Math.max(0, Math.ceil(totalMinutes));
  const hours = Math.floor(safeMin / 60);
  const mins = safeMin % 60;

  if (hours === 0) {
    const label = `${mins}m`;
    return { primary: `${String(mins).padStart(2, '0')}m`, compact: label };
  }
  const hPadded = String(hours).padStart(2, '0');
  const mPadded = String(mins).padStart(2, '0');
  return {
    primary: `${hPadded}h ${mPadded}m`,
    compact: mins === 0 ? `${hours}h` : `${hours}h ${mins}m`,
  };
}

/** Format minute-of-day as conventional time string ("10:37 AM" or "10:37") */
export function formatClockTime(minuteOfDay: number, use24Hour = false): string {
  const normalized = Math.floor(modDay(minuteOfDay));
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const mStr = String(m).padStart(2, '0');

  if (use24Hour) {
    return `${String(h24).padStart(2, '0')}:${mStr}`;
  }
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mStr} ${suffix}`;
}

/** Parse "HH:MM" input string to minutes since midnight */
export function parseTimeInput(value: string): number {
  const [hStr, mStr] = value.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return modDay(h * 60 + m);
}

/** Format minutes since midnight as "HH:MM" for native time inputs */
export function toTimeInputValue(minuteOfDay: number): string {
  const normalized = Math.floor(modDay(minuteOfDay));
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const OPPORTUNITY_META: Record<
  Exclude<PhaseCategory, 'sleep'>,
  { label: string; emoji: string; defaultColor: string }
> = {
  focus: { label: 'Focus & Deep Work', emoji: '🧠', defaultColor: '#3A86C8' },
  movement: { label: 'Movement & Fitness', emoji: '🏋️', defaultColor: '#E67E3B' },
  recharge: { label: 'Recharge & Rest', emoji: '🌿', defaultColor: '#5FA47C' },
  personal: { label: 'Personal & Creation', emoji: '🌇', defaultColor: '#D95B5B' },
  wake: { label: 'Morning & Prep', emoji: '🌅', defaultColor: '#E5A93C' },
  winddown: { label: 'Wind Down', emoji: '📖', defaultColor: '#8479B8' },
};

const OPPORTUNITY_ORDER: Array<Exclude<PhaseCategory, 'sleep'>> = [
  'focus',
  'movement',
  'recharge',
  'personal',
  'wake',
  'winddown',
];

/**
 * Evaluate the full circadian day state for any fractional minute of day.
 * Anchor-based math handles arbitrary midnight-crossing schedules cleanly.
 */
export function computeDaySnapshot(
  phases: PhaseDefinition[],
  nowMinExact: number,
  nowSeconds: number,
  wakeMin: number,
  bedMin: number,
): DaySnapshot {
  const nowMin = modDay(nowMinExact);
  const awakeDurationMin = cyclicDuration(wakeMin, bedMin);
  const sleepDurationMin = MINUTES_PER_DAY - awakeDurationMin;
  const nowOffset = offsetFromAnchor(nowMin, wakeMin);

  // Build ordered wake-anchored phases
  let cursor = 0;
  const computed: ComputedPhase[] = phases.map((phase) => {
    const durationMin = cyclicDuration(phase.startMin, phase.endMin);
    const startOffset = cursor;
    const endOffset = cursor + durationMin;
    cursor = endOffset;

    let status: ComputedPhase['status'] = 'upcoming';
    let elapsedMin = 0;
    let remainingMin = durationMin;
    let progress = 0;

    if (nowOffset >= startOffset && nowOffset < endOffset) {
      status = 'active';
      elapsedMin = nowOffset - startOffset;
      remainingMin = endOffset - nowOffset;
      progress = Math.min(1, Math.max(0, elapsedMin / durationMin));
    } else if (nowOffset >= endOffset) {
      status = 'completed';
      elapsedMin = durationMin;
      remainingMin = 0;
      progress = 1;
    }

    return {
      ...phase,
      durationMin,
      startOffset,
      endOffset,
      status,
      progress,
      elapsedMin,
      remainingMin,
    };
  });

  let activeIndex = computed.findIndex((p) => p.status === 'active');
  if (activeIndex === -1) {
    activeIndex = 0;
    computed[0] = {
      ...computed[0],
      status: 'active',
      progress: 0,
      elapsedMin: 0,
      remainingMin: computed[0].durationMin,
    };
  }

  const activePhase = computed[activeIndex];
  const nextPhase = computed[(activeIndex + 1) % computed.length];

  const isAwake = !activePhase.isSleep && nowOffset < awakeDurationMin;
  const minutesSinceWaking = isAwake ? nowOffset : 0;
  const minutesUntilSleep = isAwake ? Math.max(0, awakeDurationMin - nowOffset) : 0;
  const minutesAsleep = isAwake ? 0 : Math.max(0, nowOffset - awakeDurationMin);
  const minutesUntilWake = isAwake ? 0 : Math.max(0, MINUTES_PER_DAY - nowOffset);
  const awakePercent = isAwake
    ? Math.min(100, Math.max(0, Math.round((nowOffset / awakeDurationMin) * 100)))
    : 100;

  // Aggregate remaining awake opportunities by category
  const bucketMap = new Map<
    Exclude<PhaseCategory, 'sleep'>,
    { remainingMin: number; color: string }
  >();

  for (const phase of computed) {
    if (phase.isSleep || phase.category === 'sleep') continue;
    if (phase.status === 'completed') continue;
    const rem = phase.status === 'active' ? phase.remainingMin : phase.durationMin;
    if (rem <= 1) continue;

    const existing = bucketMap.get(phase.category);
    if (existing) {
      existing.remainingMin += rem;
    } else {
      bucketMap.set(phase.category, { remainingMin: rem, color: phase.color });
    }
  }

  const remainingOpportunities: OpportunitySlice[] = [];
  for (const cat of OPPORTUNITY_ORDER) {
    const entry = bucketMap.get(cat);
    if (entry && entry.remainingMin >= 5) {
      const meta = OPPORTUNITY_META[cat];
      remainingOpportunities.push({
        category: cat,
        label: meta.label,
        emoji: meta.emoji,
        color: entry.color || meta.defaultColor,
        remainingMin: entry.remainingMin,
      });
    }
  }

  return {
    nowMin,
    nowSeconds,
    wakeMin,
    bedMin,
    awakeDurationMin,
    sleepDurationMin,
    phases: computed,
    activePhase,
    nextPhase,
    isAwake,
    minutesSinceWaking,
    minutesUntilSleep,
    minutesAsleep,
    minutesUntilWake,
    awakePercent,
    remainingOpportunities,
  };
}
