import { useEffect, useRef, useState } from 'react';
import {
  describeArcSector,
  describeStrokeArc,
  formatClockTime,
  formatCountdown,
  formatDuration,
  minuteToDialAngle,
  polarToCartesian,
} from '../engine/timeMath';
import type {
  ComputedPhase,
  DaySnapshot,
  SkyPalette,
  SolarTimes,
} from '../types/rhythm';

interface RhythmDialProps {
  snapshot: DaySnapshot;
  sky: SkyPalette;
  solarTimes: SolarTimes;
  showClockNumbers: boolean;
  use24HourFormat: boolean;
  weatherCue: string;
  isSimulating: boolean;
  onTogglePeekTime?: () => void;
}

const CX = 280;
const CY = 280;
const OUTER_BEZEL_R = 258;
const SOLAR_ARC_R = 247;
const TICK_INNER_R = 231;
const TICK_OUTER_R = 237;
const TICK_CARDINAL_OUTER_R = 242;
const PHASE_INNER_R = 178;
const PHASE_OUTER_R = 216;
const ACTIVE_INNER_R = 174;
const ACTIVE_OUTER_R = 222;
const FACE_R = 165;
const SEGMENTS_COUNT = 10;

export function RhythmDial({
  snapshot,
  sky,
  solarTimes,
  showClockNumbers,
  use24HourFormat,
  weatherCue,
  isSimulating,
}: RhythmDialProps) {
  const [inspectedPhaseId, setInspectedPhaseId] = useState<string | null>(null);
  const [peekTimeVisible, setPeekTimeVisible] = useState(false);
  const peekTimerRef = useRef<number | null>(null);

  const inspectedPhase: ComputedPhase | null = inspectedPhaseId
    ? snapshot.phases.find((p) => p.id === inspectedPhaseId) ?? null
    : null;

  const displayPhase = inspectedPhase ?? snapshot.activePhase;
  const isInspectingOther = Boolean(
    inspectedPhase && inspectedPhase.id !== snapshot.activePhase.id,
  );

  // Tap center dial to reveal regular wall-clock time softly for 4.5s
  const handleCenterTap = () => {
    if (isInspectingOther) {
      setInspectedPhaseId(null);
      return;
    }
    if (showClockNumbers) return;
    setPeekTimeVisible((prev) => {
      const next = !prev;
      if (peekTimerRef.current !== null) {
        window.clearTimeout(peekTimerRef.current);
      }
      if (next) {
        peekTimerRef.current = window.setTimeout(() => {
          setPeekTimeVisible(false);
        }, 4500);
      }
      return next;
    });
  };

  useEffect(() => {
    return () => {
      if (peekTimerRef.current !== null) {
        window.clearTimeout(peekTimerRef.current);
      }
    };
  }, []);

  // Angles & celestial indicator geometry
  const nowAngle = minuteToDialAngle(snapshot.nowMin);
  const indicatorOuter = polarToCartesian(CX, CY, ACTIVE_OUTER_R + 7, nowAngle);
  const indicatorInner = polarToCartesian(CX, CY, ACTIVE_INNER_R - 4, nowAngle);
  const indicatorOrb = polarToCartesian(CX, CY, ACTIVE_OUTER_R + 1, nowAngle);

  // Real local daylight solar arc along outer perimeter
  const sunriseAngle = minuteToDialAngle(solarTimes.sunriseMin);
  const daylightSweep = (solarTimes.daylightMin / 1440) * 360;
  const solarArcPath = describeStrokeArc(
    CX,
    CY,
    SOLAR_ARC_R,
    sunriseAngle,
    daylightSweep,
  );
  const sunriseTickA = polarToCartesian(CX, CY, SOLAR_ARC_R - 4, sunriseAngle);
  const sunriseTickB = polarToCartesian(CX, CY, SOLAR_ARC_R + 4, sunriseAngle);
  const sunsetAngle = minuteToDialAngle(solarTimes.sunsetMin);
  const sunsetTickA = polarToCartesian(CX, CY, SOLAR_ARC_R - 4, sunsetAngle);
  const sunsetTickB = polarToCartesian(CX, CY, SOLAR_ARC_R + 4, sunsetAngle);

  const activeColor = sky.isDark
    ? displayPhase.nightColor
    : displayPhase.color;

  const countdown = formatCountdown(displayPhase.remainingMin);
  const filledSegments = isInspectingOther
    ? displayPhase.status === 'completed'
      ? SEGMENTS_COUNT
      : 0
    : Math.max(
        1,
        Math.min(SEGMENTS_COUNT, Math.round(displayPhase.progress * SEGMENTS_COUNT)),
      );

  const shouldShowWallClock = showClockNumbers || peekTimeVisible || isSimulating;
  const formattedWallTime = formatClockTime(snapshot.nowMin, use24HourFormat);

  // Subtle solar cardinal labels (only rendered when conventional time numbers are enabled)
  const cardinalMarkers = [
    { angle: 0, label: use24HourFormat ? '12:00' : '12P' },
    { angle: 90, label: use24HourFormat ? '18:00' : '6P' },
    { angle: 180, label: use24HourFormat ? '00:00' : '12A' },
    { angle: 270, label: use24HourFormat ? '06:00' : '6A' },
  ];

  // Hour ticks around 24-hour perimeter
  const hourTicks = Array.from({ length: 48 }, (_, idx) => {
    const angle = idx * 7.5;
    const isHour = idx % 2 === 0;
    const isCardinal = idx % 12 === 0;
    const r1 = isHour ? TICK_INNER_R : TICK_INNER_R + 2.5;
    const r2 = isCardinal
      ? TICK_CARDINAL_OUTER_R
      : isHour
        ? TICK_OUTER_R
        : TICK_INNER_R + 5;
    const p1 = polarToCartesian(CX, CY, r1, angle);
    const p2 = polarToCartesian(CX, CY, r2, angle);
    return { angle, isHour, isCardinal, p1, p2 };
  });

  // Active phase internal progress trace
  const activeStartAngle = minuteToDialAngle(snapshot.activePhase.startMin);
  const activeTotalSweep = (snapshot.activePhase.durationMin / 1440) * 360;
  const activeGap = snapshot.phases.length > 8 ? 1.1 : 1.7;
  const activeProgressSweep = Math.max(
    0.4,
    (activeTotalSweep - activeGap) * snapshot.activePhase.progress,
  );
  const activeProgressArc = describeStrokeArc(
    CX,
    CY,
    ACTIVE_INNER_R + 2.5,
    activeStartAngle + activeGap / 2,
    activeProgressSweep,
  );

  const nextPhaseForDisplay = isInspectingOther
    ? snapshot.phases[
        (snapshot.phases.findIndex((p) => p.id === displayPhase.id) + 1) %
          snapshot.phases.length
      ]
    : snapshot.nextPhase;

  return (
    <section className="dial-stage" aria-label="24-hour circadian rhythm clock">
      <div className="dial-wrapper">
        <svg
          className="rhythm-dial-svg"
          viewBox="0 0 560 560"
          role="img"
          aria-label={`${snapshot.activePhase.name}, ${countdown.compact} remaining`}
          onMouseLeave={() => setInspectedPhaseId(null)}
        >
          <defs>
            {/* Soft ambient glow behind the currently illuminated phase */}
            <filter id="active-phase-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Subtle elevation shadow for the moving current-time jewel */}
            <filter id="indicator-shadow" x="-60%" y="-60%" width="220%" height="220%">
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="3.5"
                floodColor="#000000"
                floodOpacity={sky.isDark ? '0.6' : '0.28'}
              />
            </filter>

            {/* Subtle recessed crystal radial highlight for the inner watch face */}
            <radialGradient id="dial-face-sheen" cx="50%" cy="24%" r="76%">
              <stop
                offset="0%"
                stopColor={sky.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.86)'}
              />
              <stop
                offset="65%"
                stopColor={sky.isDark ? 'rgba(13,19,33,0.74)' : 'rgba(255,255,255,0.58)'}
              />
              <stop
                offset="100%"
                stopColor={sky.isDark ? 'rgba(8,12,24,0.88)' : 'rgba(242,244,248,0.68)'}
              />
            </radialGradient>

            {/* Solar daylight arc warm gradient */}
            <linearGradient id="solar-daylight-arc" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#F2B45A" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#FCE09B" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#E68857" stopOpacity="0.82" />
            </linearGradient>
          </defs>

          {/* Outer hairline bezel & recessed ring track */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_BEZEL_R}
            fill="none"
            stroke={sky.glassBorder}
            strokeWidth="1"
          />
          <circle
            cx={CX}
            cy={CY}
            r={(PHASE_INNER_R + PHASE_OUTER_R) / 2}
            fill="none"
            stroke={sky.dialRingTrack}
            strokeWidth={PHASE_OUTER_R - PHASE_INNER_R + 4}
          />

          {/* Real local solar daylight arc (sunrise -> sunset) */}
          <path
            d={solarArcPath}
            fill="none"
            stroke="url(#solar-daylight-arc)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={sky.isDark ? 0.52 : 0.72}
          />
          <line
            x1={sunriseTickA.x}
            y1={sunriseTickA.y}
            x2={sunriseTickB.x}
            y2={sunriseTickB.y}
            stroke="#EAA849"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity={0.78}
          />
          <line
            x1={sunsetTickA.x}
            y1={sunsetTickA.y}
            x2={sunsetTickB.x}
            y2={sunsetTickB.y}
            stroke="#DF7D57"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity={0.78}
          />

          {/* Precision 24-hour perimeter ticks */}
          <g className="dial-ticks" aria-hidden="true">
            {hourTicks.map((tick) => (
              <line
                key={tick.angle}
                x1={tick.p1.x}
                y1={tick.p1.y}
                x2={tick.p2.x}
                y2={tick.p2.y}
                stroke={sky.dialTick}
                strokeWidth={tick.isCardinal ? 1.5 : tick.isHour ? 1.05 : 0.75}
                strokeLinecap="round"
                opacity={tick.isCardinal ? 0.9 : tick.isHour ? 0.65 : 0.35}
              />
            ))}
          </g>

          {/* Optional conventional time markers around bezel (ONLY when explicitly enabled) */}
          <g
            className={`dial-cardinal-labels ${showClockNumbers ? 'is-visible' : ''}`}
            aria-hidden={!showClockNumbers}
          >
            {cardinalMarkers.map((m) => {
              const pt = polarToCartesian(CX, CY, OUTER_BEZEL_R + 14, m.angle);
              return (
                <text
                  key={m.angle}
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={sky.textMuted}
                  fontSize="10.5"
                  fontWeight="500"
                  letterSpacing="0.08em"
                >
                  {m.label}
                </text>
              );
            })}
          </g>

          {/* Colored Phase Arcs */}
          <g className="dial-phases">
            {snapshot.phases.map((phase) => {
              const startAngle = minuteToDialAngle(phase.startMin);
              const sweepDeg = (phase.durationMin / 1440) * 360;
              const gapDeg = snapshot.phases.length > 8 ? 1.1 : 1.7;
              const drawStart = startAngle + gapDeg / 2;
              const drawSweep = Math.max(0.8, sweepDeg - gapDeg);

              const isActive = phase.status === 'active';
              const isCompleted = phase.status === 'completed';
              const isHovered = inspectedPhaseId === phase.id;

              const innerR = isActive
                ? ACTIVE_INNER_R
                : isHovered
                  ? PHASE_INNER_R - 2
                  : PHASE_INNER_R;
              const outerR = isActive
                ? ACTIVE_OUTER_R
                : isHovered
                  ? PHASE_OUTER_R + 3
                  : PHASE_OUTER_R;

              const pathD = describeArcSector(
                CX,
                CY,
                innerR,
                outerR,
                drawStart,
                drawSweep,
              );

              const fillColor = sky.isDark ? phase.nightColor : phase.color;
              const baseOpacity = isActive
                ? 0.98
                : isHovered
                  ? 0.88
                  : isCompleted
                    ? sky.isDark
                      ? 0.2
                      : 0.23
                    : sky.isDark
                      ? 0.46
                      : 0.62;

              return (
                <g key={phase.id} className="phase-arc-group">
                  {isActive && (
                    <path
                      d={pathD}
                      fill={fillColor}
                      opacity={sky.isDark ? 0.34 : 0.26}
                      filter="url(#active-phase-glow)"
                      style={{ pointerEvents: 'none' }}
                    />
                  )}
                  <path
                    d={pathD}
                    fill={fillColor}
                    opacity={baseOpacity}
                    className={`phase-arc ${isActive ? 'is-active' : ''} ${isCompleted ? 'is-completed' : ''}`}
                    onMouseEnter={() => setInspectedPhaseId(phase.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setInspectedPhaseId((prev) =>
                        prev === phase.id ? null : phase.id,
                      );
                    }}
                  >
                    <title>{`${phase.emoji} ${phase.name} (${formatDuration(phase.durationMin)})`}</title>
                  </path>
                </g>
              );
            })}
          </g>

          {/* Delicate elapsed-progress filament inside the active phase */}
          <path
            d={activeProgressArc}
            fill="none"
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth="2.4"
            strokeLinecap="round"
            style={{ pointerEvents: 'none' }}
          />

          {/* Inner physical watch face crystal */}
          <circle
            cx={CX}
            cy={CY}
            r={FACE_R}
            fill="url(#dial-face-sheen)"
            stroke={sky.glassBorder}
            strokeWidth="1"
            className="dial-face-crystal"
          />

          {/* Continuously moving current-time radial pointer & celestial orb */}
          <g
            className="dial-now-indicator"
            filter="url(#indicator-shadow)"
            style={{ pointerEvents: 'none' }}
          >
            <line
              x1={indicatorInner.x}
              y1={indicatorInner.y}
              x2={indicatorOuter.x}
              y2={indicatorOuter.y}
              stroke={sky.isDark ? '#F7F9FC' : '#161B24'}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle
              cx={indicatorOrb.x}
              cy={indicatorOrb.y}
              r="5.5"
              fill={sky.sunElevation >= 0 ? '#FFF6DD' : '#DCE6FA'}
              stroke={sky.isDark ? '#0D1322' : '#FFFFFF'}
              strokeWidth="2"
            />
          </g>
        </svg>

        {/* Centered Interactive Face Overlay */}
        <button
          type="button"
          id="dial-center-button"
          className="dial-center-overlay"
          onClick={handleCenterTap}
          aria-label={
            isInspectingOther
              ? 'Return to live current phase'
              : 'Tap to reveal or hide regular clock time'
          }
        >
          {/* Subtle top badge when inspecting another phase or previewing */}
          {isInspectingOther && (
            <span className="center-status-tag">
              {displayPhase.status === 'completed' ? 'Completed' : 'Upcoming'} · Tap for Now
            </span>
          )}

          {/* Phase Emoji & Title */}
          <div className="center-phase-header">
            <span className="center-phase-emoji" aria-hidden="true">
              {displayPhase.emoji}
            </span>
            <h1 className="center-phase-name">{displayPhase.name}</h1>
          </div>

          {/* Primary Countdown or Duration */}
          <div className="center-countdown-block">
            <span className="center-countdown-value">
              {isInspectingOther
                ? formatDuration(displayPhase.durationMin, true)
                : countdown.primary}
            </span>
            <span className="center-countdown-label">
              {isInspectingOther
                ? showClockNumbers
                  ? `${formatClockTime(displayPhase.startMin, use24HourFormat)} – ${formatClockTime(displayPhase.endMin, use24HourFormat)}`
                  : 'phase window'
                : 'remaining'}
            </span>
          </div>

          {/* Tactile 10-segment progress indicator (▰▰▰▰▰▰▱▱▱▱) */}
          <div
            className="center-segments"
            role="progressbar"
            aria-valuenow={Math.round(displayPhase.progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Current phase completion"
          >
            {Array.from({ length: SEGMENTS_COUNT }, (_, idx) => {
              const isFilled = idx < filledSegments;
              return (
                <span
                  key={idx}
                  className={`segment-pill ${isFilled ? 'is-filled' : ''}`}
                  style={isFilled ? { backgroundColor: activeColor } : undefined}
                />
              );
            })}
          </div>

          {/* Action Prompt */}
          <p className="center-prompt">{displayPhase.prompt}</p>

          {/* Next Phase */}
          <div className="center-next">
            <span className="center-next-arrow">Next →</span>
            <span className="center-next-name">{nextPhaseForDisplay.name}</span>
          </div>

          {/* Conventional wall-clock time (hidden by default; fades in on tap or toggle) */}
          <div
            className={`center-clock-peek ${shouldShowWallClock ? 'is-visible' : ''}`}
            aria-live="polite"
          >
            <span>{formattedWallTime}</span>
            {isSimulating && <span className="peek-sim-dot">Preview</span>}
          </div>
        </button>
      </div>

      {/* Wake / Sleep Horizon Readout */}
      <div className="horizon-metrics" aria-label="Waking and sleep horizon">
        {snapshot.isAwake ? (
          <>
            <div className="horizon-metric">
              <span className="horizon-emoji" aria-hidden="true">☀️</span>
              <span className="horizon-value">
                {formatDuration(snapshot.minutesSinceWaking)}
              </span>
              <span className="horizon-label">since waking</span>
            </div>
            <span className="horizon-divider" aria-hidden="true" />
            <div className="horizon-metric">
              <span className="horizon-emoji" aria-hidden="true">🌙</span>
              <span className="horizon-value">
                {formatDuration(snapshot.minutesUntilSleep)}
              </span>
              <span className="horizon-label">until sleep</span>
            </div>
          </>
        ) : (
          <>
            <div className="horizon-metric">
              <span className="horizon-emoji" aria-hidden="true">🌙</span>
              <span className="horizon-value">
                {formatDuration(snapshot.minutesAsleep)}
              </span>
              <span className="horizon-label">in recovery</span>
            </div>
            <span className="horizon-divider" aria-hidden="true" />
            <div className="horizon-metric">
              <span className="horizon-emoji" aria-hidden="true">☀️</span>
              <span className="horizon-value">
                {formatDuration(snapshot.minutesUntilWake)}
              </span>
              <span className="horizon-label">until waking</span>
            </div>
          </>
        )}
      </div>

      {/* Quiet Circadian Weather & Solar Context Line */}
      <p className="circadian-weather-cue">{weatherCue}</p>
    </section>
  );
}
