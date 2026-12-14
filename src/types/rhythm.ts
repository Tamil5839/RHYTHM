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
  /** Category for "Today's remaining opportunities" aggregation */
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
