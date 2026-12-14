import type { SkyPalette, SolarTimes, WeatherData } from '../types/rhythm';

interface LivingSkyProps {
  sky: SkyPalette;
  solarTimes: SolarTimes;
  nowMin: number;
  weather: WeatherData | null;
}

interface StarPoint {
  x: number;
  y: number;
  r: number;
  delay: number;
  opacity: number;
}

// Deterministic calm starfield layout (avoids random re-renders and feels celestial, not noisy)
const STARS: StarPoint[] = [
  { x: 8, y: 11, r: 1.1, delay: 0.2, opacity: 0.75 },
  { x: 14, y: 24, r: 0.9, delay: 1.8, opacity: 0.55 },
  { x: 21, y: 9, r: 1.3, delay: 3.1, opacity: 0.85 },
  { x: 27, y: 19, r: 0.8, delay: 0.9, opacity: 0.45 },
  { x: 34, y: 7, r: 1.0, delay: 2.5, opacity: 0.65 },
  { x: 41, y: 15, r: 0.85, delay: 4.0, opacity: 0.5 },
  { x: 49, y: 6, r: 1.25, delay: 1.2, opacity: 0.8 },
  { x: 56, y: 18, r: 0.8, delay: 2.9, opacity: 0.5 },
  { x: 63, y: 10, r: 1.15, delay: 0.4, opacity: 0.78 },
  { x: 71, y: 16, r: 0.9, delay: 3.6, opacity: 0.6 },
  { x: 77, y: 8, r: 1.35, delay: 2.1, opacity: 0.88 },
  { x: 84, y: 21, r: 0.9, delay: 0.7, opacity: 0.52 },
  { x: 91, y: 12, r: 1.1, delay: 3.3, opacity: 0.74 },
  { x: 11, y: 39, r: 0.85, delay: 2.7, opacity: 0.45 },
  { x: 18, y: 52, r: 1.0, delay: 1.4, opacity: 0.5 },
  { x: 86, y: 42, r: 0.95, delay: 4.3, opacity: 0.55 },
  { x: 93, y: 31, r: 0.8, delay: 1.1, opacity: 0.48 },
  { x: 6, y: 67, r: 0.9, delay: 3.7, opacity: 0.42 },
  { x: 89, y: 62, r: 1.05, delay: 2.0, opacity: 0.46 },
  { x: 31, y: 31, r: 0.75, delay: 4.6, opacity: 0.4 },
  { x: 68, y: 28, r: 0.8, delay: 1.9, opacity: 0.44 },
  { x: 79, y: 51, r: 0.75, delay: 3.0, opacity: 0.38 },
];

export function LivingSky({ sky, solarTimes, nowMin, weather }: LivingSkyProps) {
  // Horizontal sun position tracks real daylight progress from East (15%) -> Noon (50%) -> West (85%)
  const daySpan = Math.max(1, solarTimes.sunsetMin - solarTimes.sunriseMin);
  const rawProgress = (nowMin - solarTimes.sunriseMin) / daySpan;
  const clampedDayProgress = Math.max(0, Math.min(1, rawProgress));
  const glowX = sky.isDark ? 50 : 14 + clampedDayProgress * 72;
  const glowY = sky.isDark
    ? 86
    : 64 - Math.sin(clampedDayProgress * Math.PI) * 44;

  const isRainy =
    weather &&
    (weather.iconKey === 'rain' ||
      weather.iconKey === 'drizzle' ||
      weather.iconKey === 'storm');

  return (
    <div className="living-sky" aria-hidden="true">
      {/* Primary atmospheric sky gradient */}
      <div
        className="sky-gradient"
        style={{
          background: `linear-gradient(180deg, ${sky.bgTop} 0%, ${sky.bgMid} 54%, ${sky.bgBottom} 100%)`,
        }}
      />

      {/* Solar / lunar directional atmospheric glow */}
      <div
        className="sky-solar-glow"
        style={{
          background: `radial-gradient(ellipse 68% 58% at ${glowX.toFixed(1)}% ${glowY.toFixed(1)}%, ${sky.horizonGlow} 0%, transparent 72%)`,
        }}
      />

      {/* Soft slow-drifting translucent clouds */}
      <div
        className="sky-clouds"
        style={{ opacity: sky.cloudOpacity }}
      >
        <div
          className="cloud-wisp cloud-wisp--one"
          style={{
            background: sky.isDark
              ? 'radial-gradient(ellipse at center, rgba(168, 190, 232, 0.22) 0%, transparent 70%)'
              : 'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.72) 0%, transparent 70%)',
          }}
        />
        <div
          className="cloud-wisp cloud-wisp--two"
          style={{
            background: sky.isDark
              ? 'radial-gradient(ellipse at center, rgba(140, 165, 212, 0.16) 0%, transparent 70%)'
              : 'radial-gradient(ellipse at center, rgba(255, 252, 245, 0.56) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Starfield for twilight & nocturnal recovery */}
      <svg
        className="sky-stars"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ opacity: sky.starOpacity }}
      >
        {STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.14}
            fill="rgba(235, 242, 255, 0.95)"
            className="sky-star"
            style={{
              opacity: star.opacity,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
      </svg>

      {/* Delicate ambient rain mist when live weather reports rain */}
      {isRainy && <div className={`sky-rain ${sky.isDark ? 'is-dark' : ''}`} />}

      {/* Tactile fine analog paper/glass grain */}
      <div className="sky-grain" />
    </div>
  );
}
