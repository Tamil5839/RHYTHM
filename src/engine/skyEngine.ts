import type { SkyPalette, SolarTimes, WeatherData } from '../types/rhythm';
import { modDay } from './timeMath';

type RGB = [number, number, number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerpRgb(c1: RGB, c2: RGB, t: number): RGB {
  const k = smoothstep(t);
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k)),
  ];
}

function rgbCss(c: RGB, alpha?: number): string {
  if (alpha !== undefined) {
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
  }
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function rgbToHex(c: RGB): string {
  return (
    '#' +
    c
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

interface SkyStop {
  /** Normalized solar progress or minute mark */
  min: number;
  top: RGB;
  mid: RGB;
  bottom: RGB;
  glow: RGB;
  glowAlpha: number;
  darkness: number; // 0 = bright day, 1 = deep night
  starOpacity: number;
  sunWarmth: number;
}

/**
 * Build dynamic sky stops anchored to today's actual sunrise and sunset times.
 * Creates an authentic, calm Apple-caliber circadian sky transition:
 * Deep Night -> Dawn Rose/Gold -> Fresh Morning -> Clear Daylight -> Golden Hour -> Slate Dusk -> Night
 */
export function computeSkyPalette(
  nowMinRaw: number,
  solar: SolarTimes,
  weather: WeatherData | null,
): SkyPalette {
  const nowMin = modDay(nowMinRaw);
  const sr = solar.sunriseMin; // e.g., ~390 (6:30 AM)
  const ss = solar.sunsetMin; // e.g., ~1080 (6:00 PM)
  const noon = Math.round((sr + ss) / 2);

  // Subtle weather desaturation / softening on heavy overcast or rain
  const overcastFactor =
    weather && weather.cloudCover > 55
      ? clamp01((weather.cloudCover - 55) / 45) * 0.28
      : 0;

  const stops: SkyStop[] = [
    {
      min: 0,
      top: [7, 11, 20],
      mid: [11, 18, 32],
      bottom: [16, 25, 42],
      glow: [58, 86, 138],
      glowAlpha: 0.14,
      darkness: 1,
      starOpacity: 0.85,
      sunWarmth: 0,
    },
    {
      min: Math.max(60, sr - 75), // Pre-dawn night
      top: [9, 14, 26],
      mid: [15, 22, 39],
      bottom: [24, 34, 56],
      glow: [84, 98, 144],
      glowAlpha: 0.18,
      darkness: 0.96,
      starOpacity: 0.72,
      sunWarmth: 0.1,
    },
    {
      min: Math.max(90, sr - 25), // First dawn glow
      top: [32, 43, 68],
      mid: [78, 76, 98],
      bottom: [188, 132, 108],
      glow: [242, 168, 106],
      glowAlpha: 0.42,
      darkness: 0.68,
      starOpacity: 0.22,
      sunWarmth: 0.72,
    },
    {
      min: sr + 20, // Sunrise golden warmth
      top: [236, 227, 212],
      mid: [248, 236, 214],
      bottom: [244, 218, 184],
      glow: [247, 191, 104],
      glowAlpha: 0.44,
      darkness: 0.04,
      starOpacity: 0,
      sunWarmth: 0.85,
    },
    {
      min: sr + 120, // Crisp morning
      top: [248, 245, 236],
      mid: [244, 240, 229],
      bottom: [236, 231, 216],
      glow: [244, 204, 128],
      glowAlpha: 0.26,
      darkness: 0,
      starOpacity: 0,
      sunWarmth: 0.48,
    },
    {
      min: noon, // Clear energetic midday
      top: [241, 246, 252],
      mid: [235, 243, 250],
      bottom: [226, 237, 247],
      glow: [148, 198, 244],
      glowAlpha: 0.24,
      darkness: 0,
      starOpacity: 0,
      sunWarmth: 0.16,
    },
    {
      min: Math.max(noon + 60, ss - 140), // Late afternoon clarity
      top: [245, 246, 248],
      mid: [244, 241, 236],
      bottom: [239, 231, 219],
      glow: [240, 184, 118],
      glowAlpha: 0.26,
      darkness: 0,
      starOpacity: 0,
      sunWarmth: 0.45,
    },
    {
      min: Math.max(noon + 90, ss - 55), // Cinematic golden hour onset
      top: [247, 236, 220],
      mid: [245, 220, 192],
      bottom: [236, 194, 158],
      glow: [240, 150, 88],
      glowAlpha: 0.42,
      darkness: 0.05,
      starOpacity: 0,
      sunWarmth: 0.92,
    },
    {
      min: Math.max(noon + 100, ss - 6), // Luminous sunset crest (keeps ink crisp until dusk)
      top: [249, 232, 208],
      mid: [244, 212, 178],
      bottom: [234, 184, 146],
      glow: [242, 138, 78],
      glowAlpha: 0.46,
      darkness: 0.08,
      starOpacity: 0,
      sunWarmth: 0.98,
    },
    {
      min: ss + 14, // Civil twilight (clean leap to dark navy so contrast stays sharp)
      top: [24, 32, 56],
      mid: [42, 42, 66],
      bottom: [88, 58, 72],
      glow: [218, 116, 84],
      glowAlpha: 0.34,
      darkness: 0.88,
      starOpacity: 0.32,
      sunWarmth: 0.52,
    },
    {
      min: Math.min(1410, ss + 90), // Calm slate dusk -> early night
      top: [12, 17, 30],
      mid: [18, 25, 43],
      bottom: [26, 35, 56],
      glow: [76, 98, 148],
      glowAlpha: 0.18,
      darkness: 0.96,
      starOpacity: 0.72,
      sunWarmth: 0.08,
    },
    {
      min: 1440,
      top: [7, 11, 20],
      mid: [11, 18, 32],
      bottom: [16, 25, 42],
      glow: [58, 86, 138],
      glowAlpha: 0.14,
      darkness: 1,
      starOpacity: 0.85,
      sunWarmth: 0,
    },
  ];

  // Ensure monotonic sort
  stops.sort((a, b) => a.min - b.min);

  // Locate surrounding stops
  let prev = stops[0];
  let next = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (nowMin >= stops[i].min && nowMin <= stops[i + 1].min) {
      prev = stops[i];
      next = stops[i + 1];
      break;
    }
  }

  const span = Math.max(1, next.min - prev.min);
  const t = clamp01((nowMin - prev.min) / span);

  let top = lerpRgb(prev.top, next.top, t);
  let mid = lerpRgb(prev.mid, next.mid, t);
  let bottom = lerpRgb(prev.bottom, next.bottom, t);
  const glow = lerpRgb(prev.glow, next.glow, t);
  const glowAlpha = lerp(prev.glowAlpha, next.glowAlpha, t) * (1 - overcastFactor * 0.5);
  const darkness = lerp(prev.darkness, next.darkness, t);
  const starOpacity =
    lerp(prev.starOpacity, next.starOpacity, t) *
    (weather ? Math.max(0.18, 1 - (weather.cloudCover / 100) * 0.75) : 1);
  const sunWarmth = lerp(prev.sunWarmth, next.sunWarmth, t);

  // Apply gentle overcast slate softening during daytime
  if (overcastFactor > 0 && darkness < 0.5) {
    const cloudSlate: RGB = [212, 219, 228];
    top = lerpRgb(top, cloudSlate, overcastFactor);
    mid = lerpRgb(mid, cloudSlate, overcastFactor * 0.9);
    bottom = lerpRgb(bottom, cloudSlate, overcastFactor * 0.8);
  }

  const isDark = darkness >= 0.48;

  // Approximate normalized sun elevation (-1 at midnight, +1 at solar noon)
  let sunElevation: number;
  if (nowMin >= sr && nowMin <= ss) {
    const dayProgress = (nowMin - sr) / Math.max(1, ss - sr);
    sunElevation = Math.sin(dayProgress * Math.PI);
  } else {
    const nightLen = 1440 - (ss - sr);
    const nightElapsed = nowMin > ss ? nowMin - ss : nowMin + (1440 - ss);
    sunElevation = -Math.sin((nightElapsed / Math.max(1, nightLen)) * Math.PI);
  }

  // Classify named solar period
  let period: SkyPalette['period'] = 'night';
  let periodLabel = 'Night';
  if (nowMin >= sr - 45 && nowMin < sr + 35) {
    period = 'dawn';
    periodLabel = 'Dawn';
  } else if (nowMin >= sr + 35 && nowMin < sr + 210) {
    period = 'morning';
    periodLabel = 'Morning';
  } else if (nowMin >= sr + 210 && nowMin < noon + 120) {
    period = 'midday';
    periodLabel = 'Daylight';
  } else if (nowMin >= noon + 120 && nowMin < ss - 65) {
    period = 'afternoon';
    periodLabel = 'Afternoon';
  } else if (nowMin >= ss - 65 && nowMin < ss + 15) {
    period = 'golden';
    periodLabel = 'Golden Hour';
  } else if (nowMin >= ss + 15 && nowMin < ss + 85) {
    period = 'dusk';
    periodLabel = 'Twilight';
  }

  const cloudOpacity = isDark
    ? 0.08 + (weather ? (weather.cloudCover / 100) * 0.14 : 0.05)
    : 0.25 + (weather ? (weather.cloudCover / 100) * 0.45 : 0.18);

  return {
    period,
    periodLabel,
    isDark,
    bgTop: rgbCss(top),
    bgMid: rgbCss(mid),
    bgBottom: rgbCss(bottom),
    horizonGlow: rgbCss(glow, glowAlpha),
    themeColor: rgbToHex(top),
    textPrimary: isDark ? 'rgba(246, 249, 255, 0.96)' : 'rgba(22, 26, 34, 0.92)',
    textSecondary: isDark ? 'rgba(220, 230, 246, 0.82)' : 'rgba(38, 46, 60, 0.72)',
    textMuted: isDark ? 'rgba(194, 208, 230, 0.66)' : 'rgba(54, 64, 80, 0.54)',
    dialSurface: isDark ? 'rgba(13, 19, 33, 0.72)' : 'rgba(255, 255, 255, 0.62)',
    dialRingTrack: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 28, 40, 0.065)',
    dialTick: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(24, 32, 46, 0.2)',
    glassBg: isDark ? 'rgba(20, 28, 46, 0.6)' : 'rgba(255, 255, 255, 0.62)',
    glassBorder: isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(24, 32, 48, 0.1)',
    glassHover: isDark ? 'rgba(34, 46, 72, 0.76)' : 'rgba(255, 255, 255, 0.84)',
    starOpacity,
    cloudOpacity,
    sunWarmth,
    sunElevation,
  };
}
