export type RhythmMode = 'reference' | 'personal' | 'adaptive';

export type DayProfile = 'auto' | 'weekday' | 'weekend';

export type AppView = 'clock' | 'awake';

export type PhaseCategory =
  | 'wake'
  | 'focus'
  | 'recharge'
  | 'movement'
  | 'personal'
  | 'winddown'
  | 'sleep';

export interface PhaseDefinition {
  id: string;
  name: string;
  shortName: string;
  emoji: string;
  /** Prompt answering "What should I be doing right now?" */
  prompt: string;
  /** Gentle transition whisper shown when entering this phase */
  transitionCue: string;
  /** Default start time in minutes since midnight [0, 1440) */
  startMin: number;
  /** Default end time in minutes since midnight [0, 1440) */
  endMin: number;
  /** Base color in hex for daylight clarity */
  color: string;
  /** Slightly softer luminous variant for dark/night themes */
  nightColor: string;
  /** Category for "Today's remaining opportunities" aggregation & bespoke horology glyphs */
  category: PhaseCategory;
  isSleep?: boolean;
}

export interface ComputedPhase extends PhaseDefinition {
  /** Duration in minutes */
  durationMin: number;
  /** Offset from wake time in minutes [0, 1440) */
  startOffset: number;
  /** End offset from wake time in minutes (0, 1440] */
  endOffset: number;
  status: 'completed' | 'active' | 'upcoming';
  /** 0..1 progress if active, 1 if completed, 0 if upcoming */
  progress: number;
  elapsedMin: number;
  remainingMin: number;
}

export interface OpportunitySlice {
  category: PhaseCategory;
  label: string;
  emoji: string;
  color: string;
  remainingMin: number;
}

export interface DaySnapshot {
  nowMin: number;
  nowSeconds: number;
  wakeMin: number;
  bedMin: number;
  awakeDurationMin: number;
  sleepDurationMin: number;
  phases: ComputedPhase[];
  activePhase: ComputedPhase;
  nextPhase: ComputedPhase;
  isAwake: boolean;
  minutesSinceWaking: number;
  minutesUntilSleep: number;
  minutesAsleep: number;
  minutesUntilWake: number;
  awakePercent: number;
  remainingOpportunities: OpportunitySlice[];
}

export interface LocationConfig {
  name: string;
  region?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  source: 'default' | 'gps' | 'search';
}

export interface WeatherData {
  temperatureC: number;
  apparentTemperatureC: number;
  humidity: number;
  weatherCode: number;
  conditionLabel: string;
  iconKey:
    | 'clear-day'
    | 'clear-night'
    | 'partly-cloudy-day'
    | 'partly-cloudy-night'
    | 'cloudy'
    | 'fog'
    | 'drizzle'
    | 'rain'
    | 'storm'
    | 'snow';
  cloudCover: number;
  windSpeedKmh: number;
  uvIndex: number;
  uvMax: number;
  tempMinC: number;
  tempMaxC: number;
  precipitationProb: number;
  isDay: boolean;
  /** Minutes since midnight in local time */
  sunriseMin: number;
  /** Minutes since midnight in local time */
  sunsetMin: number;
  daylightMin: number;
  fetchedAt: number;
  locationName: string;
  isCached?: boolean;
}

export interface SolarTimes {
  sunriseMin: number;
  sunsetMin: number;
  daylightMin: number;
  solarNoonMin: number;
}

export interface SkyPalette {
  /** Period name for display & debugging */
  period: 'night' | 'dawn' | 'morning' | 'midday' | 'afternoon' | 'golden' | 'dusk';
  periodLabel: string;
  /** Whether the interface should use light-on-dark typography */
  isDark: boolean;
  /** Background linear/radial gradient stops */
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  /** Ambient horizon radial glow color */
  horizonGlow: string;
  /** Theme color meta for iOS Safari / Dynamic Island blending */
  themeColor: string;
  /** Primary & secondary text colors */
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  /** Dial face & chrome surfaces */
  dialSurface: string;
  dialRingTrack: string;
  dialTick: string;
  glassBg: string;
  glassBorder: string;
  glassHover: string;
  /** Atmospheric visual intensities 0..1 */
  starOpacity: number;
  cloudOpacity: number;
  sunWarmth: number;
  /** Normalized sun elevation -1..1 */
  sunElevation: number;
}

export interface PhaseOverride {
  name?: string;
  prompt?: string;
}

export interface AppSettings {
  userName: string;
  mode: RhythmMode;
  dayProfile: DayProfile;
  /** Custom wake time in minutes since midnight for Reference/Personal */
  referenceWakeMin: number;
  referenceBedMin: number;
  personalWakeMin: number;
  personalBedMin: number;
  weekendWakeMin: number;
  weekendBedMin: number;
  /** Adaptive mode: actual wake time recorded today */
  adaptiveWakeMin: number;
  adaptiveWakeDate: string; // YYYY-MM-DD
  adaptiveSleepTargetMin: number; // e.g. 480 (8h)
  /** Show or hide conventional wall-clock numbers (hidden by default!) */
  showClockNumbers: boolean;
  /** Show or hide the living biological alertness curve & gates on the dial */
  showBioWave: boolean;
  /** Current active view */
  activeView: AppView;
  /** Use 12h or 24h when time is revealed */
  use24HourFormat: boolean;
  /** Enable browser notifications on phase transitions */
  notificationsEnabled: boolean;
  /** Location for live weather & real sunrise/sunset */
  location: LocationConfig;
  /** Optional custom names/prompts per phase id */
  phaseOverrides: Record<string, PhaseOverride>;
}

/* ===========================
   Biophysical & Personal Pulse Types
   =========================== */

export type EnergyLevel = 1 | 2 | 3; // 1 = Low, 2 = Steady, 3 = Sharp

export interface EnergyCheckIn {
  id: string;
  dateKey: string;
  minuteOfDay: number;
  level: EnergyLevel;
  timestamp: number;
}

export interface DailyBioLog {
  dateKey: string;
  /** Self-reported hours slept last night (null = assume habitual schedule duration) */
  lastNightSleepHours: number | null;
  /** Whether the user anchored their clock with outdoor morning light today */
  gotMorningLight: boolean;
  /** Minutes-of-day when the user had caffeine today (each cup ~95mg) */
  caffeineLogsMin: number[];
}

export interface BioLogStore {
  daily: DailyBioLog;
  history: EnergyCheckIn[];
}

export type BioGateId = 'light-anchor' | 'caffeine-cutoff' | 'melatonin-onset';

export interface BiologicalGate {
  id: BioGateId;
  label: string;
  shortLabel: string;
  minuteOfDay: number;
  endMinuteOfDay?: number;
  color: string;
  status: 'passed' | 'active' | 'upcoming';
  minutesUntil: number;
  /** Crisp physiological explanation clearly framed as circadian science */
  scienceNote: string;
}

export interface BioCurvePoint {
  minuteOfDay: number;
  /** Process C: circadian alertness drive [0..1] */
  processC: number;
  /** Process S: homeostatic sleep pressure / adenosine [0..1] */
  processS: number;
  /** Combined net cognitive readiness [0..1] */
  readiness: number;
  /** Optional personal observed energy from user check-ins [0..1] */
  personalEnergy: number | null;
}

export interface PersonalPeakInsight {
  sampleCount: number;
  peakStartMin: number;
  peakEndMin: number;
  lowStartMin: number;
  lowEndMin: number;
  confidence: 'emerging' | 'clear';
}

export interface SolarAlignmentInfo {
  /** Minutes sleep midpoint sits after (positive) or before (negative) solar midnight */
  driftMinutes: number;
  status: 'aligned' | 'mild-drift' | 'delayed';
  label: string;
  note: string;
}

export interface BioSnapshot {
  /** Current modeled Process C alertness [0..1] */
  alertness: number;
  /** Current modeled Process S sleep pressure [0..1] */
  sleepPressure: number;
  /** Net felt readiness combining Process C, Process S, inertia & caffeine [0..1] */
  readiness: number;
  /** Short human biological state label (e.g. "Morning Crest", "Circadian Dip", "Melatonin Rise") */
  stateLabel: string;
  /** Gentle adaptive insight based on biology, sleep debt, caffeine, or recent pulse */
  bioGuidance: string;
  /** Estimated Core Body Temperature Minimum (CBTmin) in minutes of day */
  cbtMin: number;
  /** Residual active caffeine at current time (mg equivalent, 5.5h half-life) */
  caffeineActiveMg: number;
  /** Projected remaining caffeine at bedtime (mg equivalent) */
  caffeineAtBedtimeMg: number;
  /** Sleep debt in hours relative to target (0 if well rested) */
  sleepDebtHours: number;
  /** The 3 actionable biological gates on today's 24h dial */
  gates: BiologicalGate[];
  /** Next upcoming or currently active gate */
  nextGate: BiologicalGate;
  /** Solar midpoint alignment vs local astronomical solar midnight */
  solarAlignment: SolarAlignmentInfo;
  /** 96-point 24-hour curve (every 15 min) for smooth SVG rendering on the dial */
  curve24h: BioCurvePoint[];
  /** Learned personal peak window from user's own 1-tap check-ins (null if < 3 logs) */
  personalInsight: PersonalPeakInsight | null;
  /** Most recent check-in logged today (within last 2 hours) */
  recentCheckIn: EnergyCheckIn | null;
}

export interface UltradianSession {
  mode: 'focus' | 'rest';
  durationMin: number;
  startedAtMs: number;
  endsAtMs: number;
  isPaused: boolean;
  remainingSecWhenPaused: number | null;
}
