import { formatClockTime } from '../engine/timeMath';
import type { SkyPalette, SolarTimes } from '../types/rhythm';
import { PauseIcon, PlayIcon, XIcon } from './Icons';

interface TimeSimulatorProps {
  nowMin: number;
  sky: SkyPalette;
  solarTimes: SolarTimes;
  isPlaying: boolean;
  use24HourFormat: boolean;
  onChangeMin: (min: number) => void;
  onTogglePlay: () => void;
  onResetLive: () => void;
}

export function TimeSimulator({
  nowMin,
  sky,
  solarTimes,
  isPlaying,
  use24HourFormat,
  onChangeMin,
  onTogglePlay,
  onResetLive,
}: TimeSimulatorProps) {
  const quickPoints = [
    { label: 'Sunrise', min: solarTimes.sunriseMin + 10 },
    { label: 'Midday', min: 720 },
    { label: 'Sunset', min: solarTimes.sunsetMin - 20 },
    { label: 'Night', min: 1380 },
  ];

  return (
    <div className="simulator-dock" role="region" aria-label="24-hour time simulator">
      <div className="simulator-header">
        <div className="simulator-meta">
          <span className="simulator-badge">24h Preview</span>
          <span className="simulator-time">
            {formatClockTime(nowMin, use24HourFormat)}
          </span>
          <span className="simulator-period">{sky.periodLabel}</span>
        </div>

        <div className="simulator-actions">
          <button
            type="button"
            id="sim-play-btn"
            className="sim-btn"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause 24-hour timelapse' : 'Play 24-hour timelapse'}
          >
            {isPlaying ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            id="sim-live-btn"
            className="sim-btn sim-btn--primary"
            onClick={onResetLive}
          >
            <span>Live</span>
            <XIcon size={13} />
          </button>
        </div>
      </div>

      <div className="simulator-slider-row">
        <input
          id="sim-time-range"
          type="range"
          min={0}
          max={1439}
          step={1}
          value={Math.floor(nowMin)}
          onChange={(e) => onChangeMin(Number(e.target.value))}
          className="sim-range"
          aria-label="Scrub time across 24 hours"
        />
      </div>

      <div className="simulator-presets">
        {quickPoints.map((pt) => (
          <button
            key={pt.label}
            type="button"
            className="sim-preset-chip"
            onClick={() => onChangeMin(pt.min)}
          >
            {pt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
