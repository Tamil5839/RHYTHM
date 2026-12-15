import { useEffect, useMemo, useRef, useState } from 'react';
import {
  describeArcSector,
  describeStrokeArc,
  formatClockTime,
  formatCountdown,
  formatDuration,
  minuteToDialAngle,
  polarToCartesian,
} from '../engine/timeMath';
import type { UltradianState } from '../hooks/useUltradian';
import type {
  BioGateId,
  BioSnapshot,
  BiologicalGate,
  ComputedPhase,
  DaySnapshot,
  SkyPalette,
  SolarTimes,
} from '../types/rhythm';
import { MoonDotIcon, PhaseGlyph, SunDotIcon } from './Icons';

interface RhythmDialProps {
  snapshot: DaySnapshot;
  bio: BioSnapshot;
  ultradian: UltradianState;
  sky: SkyPalette;
  solarTimes: SolarTimes;
  showClockNumbers: boolean;
  showBioWave: boolean;
  use24HourFormat: boolean;
  weatherCue: string;
  isSimulating: boolean;
}

const CX = 280;
const CY = 280;
const OUTER_BEZEL_R = 260;
const SOLAR_ARC_R = 250;
const TICK_INNER_R = 234;
const TICK_OUTER_R = 240;
const TICK_CARDINAL_OUTER_R = 244;
const GATE_MARKER_R = 229;
const PHASE_INNER_R = 182;
const PHASE_OUTER_R = 216;
const ACTIVE_INNER_R = 178;
const ACTIVE_OUTER_R = 221;
const BIO_BASE_R = 157;
const BIO_AMP_R = 17; // Biological readiness ribbon breathes organically inside 157..174
const FACE_R = 152;
const ULTRADIAN_R = 148.5;
const SEGMENTS_COUNT = 10;

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Build a smooth closed polar SVG path from radial points around (CX, CY) */
function buildClosedPolarCurve(points: Array<{ x: number; y: number }>): string {
  if (points.length < 3) return '';
  const n = points.length;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    if (i === 0) {
      parts.push(`M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`);
    }

    // Catmull-Rom to cubic Bezier conversion (tension = 0.5)
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    parts.push(
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

export function RhythmDial({
  snapshot,
  bio,
  ultradian,
  sky,
  solarTimes,
  showClockNumbers,
  showBioWave,
  use24HourFormat,
  weatherCue,
  isSimulating,
}: RhythmDialProps) {
  const [pinnedPhaseId, setPinnedPhaseId] = useState<string | null>(null);
  const [hoveredPhaseId, setHoveredPhaseId] = useState<string | null>(null);
  const [pinnedGateId, setPinnedGateId] = useState<BioGateId | null>(null);
  const [hoveredGateId, setHoveredGateId] = useState<BioGateId | null>(null);
  const [peekTimeVisible, setPeekTimeVisible] = useState(false);
  const peekTimerRef = useRef<number | null>(null);

  const activeGateId = pinnedGateId ?? hoveredGateId;
  const activePhaseInspectId = activeGateId ? null : (pinnedPhaseId ?? hoveredPhaseId);

  const inspectedPhase: ComputedPhase | null = activePhaseInspectId
    ? snapshot.phases.find((p) => p.id === activePhaseInspectId) ?? null
    : null;

  const inspectedGate: BiologicalGate | null = activeGateId
    ? bio.gates.find((g) => g.id === activeGateId) ?? null
    : null;

  const displayPhase = inspectedPhase ?? snapshot.activePhase;
  const isInspectingOther = Boolean(
    inspectedPhase && inspectedPhase.id !== snapshot.activePhase.id,
  );

  // Tap center dial to unpin any inspected gate/phase or reveal wall-clock time gently for 4.5s
  const handleCenterTap = () => {
    if (pinnedGateId || hoveredGateId) {
      setPinnedGateId(null);
      setHoveredGateId(null);
      return;
    }
    if (pinnedPhaseId || isInspectingOther) {
      setPinnedPhaseId(null);
      setHoveredPhaseId(null);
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

  // Build smooth closed biological readiness ribbon path + optional personal logged dots
  const { bioWavePath, personalDots } = useMemo(() => {
    const pts = bio.curve24h.map((pt) => {
      const ang = minuteToDialAngle(pt.minuteOfDay);
      const r = BIO_BASE_R + pt.readiness * BIO_AMP_R;
      return polarToCartesian(CX, CY, r, ang);
    });

    const dots = bio.curve24h
      .filter((pt, idx) => idx % 4 === 0 && pt.personalEnergy !== null)
      .map((pt) => {
        const ang = minuteToDialAngle(pt.minuteOfDay);
        const r = BIO_BASE_R + (pt.personalEnergy ?? 0.5) * BIO_AMP_R;
        return {
          ...polarToCartesian(CX, CY, r, ang),
          energy: pt.personalEnergy ?? 0.5,
          min: pt.minuteOfDay,
        };
      });

    return { bioWavePath: buildClosedPolarCurve(pts), personalDots: dots };
  }, [bio.curve24h]);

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

  // Coherent 0.1 Hz restorative breathing aura during recovery/recharge/winddown or ultradian rest
  const isRestorativeBreathing =
    !isSimulating &&
    (ultradian.session?.mode === 'rest' ||
      snapshot.activePhase.category === 'recharge' ||
      snapshot.activePhase.category === 'winddown' ||
      snapshot.activePhase.category === 'sleep');

  // Ultradian 90m/50m wave progress arc traced delicately along the inner crystal rim
  const ultradianArcPath =
    ultradian.session && ultradian.progress > 0.002
      ? describeStrokeArc(CX, CY, ULTRADIAN_R, 0, Math.min(359.5, ultradian.progress * 360))
      : null;

  const nextPhaseForDisplay = isInspectingOther
    ? snapshot.phases[
        (snapshot.phases.findIndex((p) => p.id === displayPhase.id) + 1) %
          snapshot.phases.length
      ]
    : snapshot.nextPhase;

  // Empathetic guidance line: adapt if user logged Low energy or sleep debt today while live
  const centerPromptText = inspectedGate
    ? inspectedGate.scienceNote
    : isInspectingOther
      ? displayPhase.prompt
      : bio.recentCheckIn?.level === 1 || bio.sleepDebtHours >= 1.2 || bio.caffeineAtBedtimeMg >= 35
        ? bio.bioGuidance
        : displayPhase.prompt;

  return (
    <section className="dial-stage" aria-label="24-hour biological rhythm clock">
      <div className="dial-wrapper">
        <svg
          className="rhythm-dial-svg"
          viewBox="0 0 560 560"
          role="img"
          aria-label={`${snapshot.activePhase.name}, ${countdown.compact} remaining, biological state ${bio.stateLabel}`}
          onMouseLeave={() => {
            setHoveredPhaseId(null);
            setHoveredGateId(null);
          }}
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
            <radialGradient id="dial-face-sheen" cx="50%" cy="22%" r="78%">
              <stop
                offset="0%"
                stopColor={sky.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.88)'}
              />
              <stop
                offset="65%"
                stopColor={sky.isDark ? 'rgba(13,19,33,0.78)' : 'rgba(255,255,255,0.62)'}
              />
              <stop
                offset="100%"
                stopColor={sky.isDark ? 'rgba(8,12,24,0.92)' : 'rgba(242,244,248,0.72)'}
              />
            </radialGradient>

            {/* Solar daylight arc warm gradient */}
            <linearGradient id="solar-daylight-arc" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#F2B45A" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#FCE09B" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#E68857" stopOpacity="0.82" />
            </linearGradient>

            {/* Living circadian energy wave gradient */}
            <radialGradient id="bio-wave-fill" cx="50%" cy="50%" r="50%">
              <stop offset="72%" stopColor={activeColor} stopOpacity="0" />
              <stop offset="100%" stopColor={activeColor} stopOpacity={sky.isDark ? '0.22' : '0.16'} />
            </radialGradient>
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
            opacity={sky.isDark ? 0.52 : 0.75}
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

          {/* Three Actionable Biological Gate Jewels (Light Anchor, Caffeine Cutoff, Melatonin Onset) */}
          {showBioWave && (
            <g className="dial-bio-gates">
              {bio.gates.map((gate) => {
                const ang = minuteToDialAngle(gate.minuteOfDay);
                const pt = polarToCartesian(CX, CY, GATE_MARKER_R, ang);
                const isInspected = activeGateId === gate.id;
                const isActive = gate.status === 'active';
                return (
                  <g
                    key={gate.id}
                    className={`bio-gate-jewel ${isInspected ? 'is-inspected' : ''}`}
                    onMouseEnter={() => {
                      if (!pinnedGateId && !pinnedPhaseId) {
                        setHoveredPhaseId(null);
                        setHoveredGateId(gate.id);
                      }
                    }}
                    onMouseLeave={() => setHoveredGateId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedPhaseId(null);
                      setHoveredPhaseId(null);
                      setHoveredGateId(null);
                      setPinnedGateId((prev) => (prev === gate.id ? null : gate.id));
                    }}
                  >
                    {/* Generous invisible hit area for effortless touch on iPhone */}
                    <circle cx={pt.x} cy={pt.y} r="13" fill="transparent" />
                    {(isActive || isInspected) && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isInspected ? 8.5 : 7}
                        fill={gate.color}
                        opacity={0.26}
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isInspected ? 4.8 : isActive ? 4.2 : 3.2}
                      fill={gate.color}
                      stroke={sky.isDark ? '#0B1120' : '#FFFFFF'}
                      strokeWidth="1.4"
                      opacity={gate.status === 'passed' && !isInspected ? 0.42 : 0.96}
                    >
                      <title>{`${gate.label} (${formatClockTime(gate.minuteOfDay, use24HourFormat)})`}</title>
                    </circle>
                  </g>
                );
              })}
            </g>
          )}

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
              const isHovered = activePhaseInspectId === phase.id;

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
                    onMouseEnter={() => {
                      if (!pinnedGateId && !pinnedPhaseId) {
                        setHoveredGateId(null);
                        setHoveredPhaseId(phase.id);
                      }
                    }}
                    onMouseLeave={() => setHoveredPhaseId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedGateId(null);
                      setHoveredGateId(null);
                      setHoveredPhaseId(null);
                      setPinnedPhaseId((prev) =>
                        prev === phase.id ? null : phase.id,
                      );
                    }}
                  >
                    <title>{`${phase.name} (${formatDuration(phase.durationMin)})`}</title>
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

          {/* Living Biological Readiness Ribbon (Borbély Process C + Process S curve woven inside the ring) */}
          {showBioWave && bioWavePath && (
            <g className="dial-bio-wave" style={{ pointerEvents: 'none' }}>
              <path d={bioWavePath} fill="url(#bio-wave-fill)" />
              <path
                d={bioWavePath}
                fill="none"
                stroke={sky.isDark ? 'rgba(230, 240, 255, 0.46)' : 'rgba(28, 38, 56, 0.28)'}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {personalDots.map((dot) => (
                <circle
                  key={dot.min}
                  cx={dot.x}
                  cy={dot.y}
                  r="2.4"
                  fill={activeColor}
                  opacity={0.85}
                />
              ))}
            </g>
          )}

          {/* Subtle coherent 0.1 Hz restorative breathing halo during recovery/recharge */}
          {isRestorativeBreathing && (
            <circle
              cx={CX}
              cy={CY}
              r={FACE_R + 2}
              fill="none"
              stroke={activeColor}
              strokeWidth="2.5"
              className="dial-breath-halo"
              style={{ pointerEvents: 'none' }}
            />
          )}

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

          {/* Active Ultradian 90m Focus / 15m Neural Rest arc traced along the inner crystal rim */}
          {ultradian.session && (
            <g className="dial-ultradian-track" style={{ pointerEvents: 'none' }}>
              <circle
                cx={CX}
                cy={CY}
                r={ULTRADIAN_R}
                fill="none"
                stroke={sky.glassBorder}
                strokeWidth="2.5"
                opacity={0.7}
              />
              {ultradianArcPath && (
                <path
                  d={ultradianArcPath}
                  fill="none"
                  stroke={ultradian.session.mode === 'rest' ? '#5FA47C' : activeColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
            </g>
          )}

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
            inspectedGate || isInspectingOther
              ? 'Return to live current phase'
              : 'Tap to reveal or hide regular clock time'
          }
        >
          {inspectedGate ? (
            <>
              <span className="center-status-tag">
                Estimated Biological Gate
              </span>
              <div className="center-phase-header">
                <span
                  className="gate-dot-inline"
                  style={{ backgroundColor: inspectedGate.color }}
                  aria-hidden="true"
                />
                <h1 className="center-phase-name">{inspectedGate.shortLabel}</h1>
              </div>
              <div className="center-countdown-block">
                <span className="center-countdown-value center-countdown-value--gate">
                  {formatClockTime(inspectedGate.minuteOfDay, use24HourFormat)}
                </span>
                <span className="center-countdown-label">
                  {inspectedGate.status === 'active'
                    ? 'active window now'
                    : inspectedGate.status === 'passed'
                      ? 'passed today'
                      : `in ${formatDuration(inspectedGate.minutesUntil)}`}
                </span>
              </div>
              <p className="center-prompt">{inspectedGate.scienceNote}</p>
            </>
          ) : (
            <>
              {/* Subtle top badge when inspecting another phase or active ultradian wave */}
              {isInspectingOther ? (
                <span className="center-status-tag">
                  {displayPhase.status === 'completed' ? 'Completed' : 'Upcoming'}
                </span>
              ) : ultradian.session ? (
                <span className="center-status-tag center-status-tag--wave">
                  {ultradian.isComplete
                    ? ultradian.session.mode === 'focus'
                      ? 'Wave done · Rest 15m'
                      : 'Rest complete'
                    : `${ultradian.session.mode === 'focus' ? 'Flow' : 'Rest'} · ${formatMmSs(ultradian.remainingSec)}`}
                </span>
              ) : null}

              {/* Bespoke Horology Phase Glyph & Title */}
              <div className="center-phase-header">
                <span className="center-phase-glyph" style={{ color: activeColor }}>
                  <PhaseGlyph category={displayPhase.category} size={18} />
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

              {/* Tactile 10-segment progress indicator */}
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

              {/* Action / Adaptive Bio Prompt */}
              <p className="center-prompt">{centerPromptText}</p>

              {/* Next Phase + Quiet Biological State Tag */}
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
            </>
          )}
        </button>
      </div>

      {/* Wake / Sleep Horizon & Biological State Readout */}
      <div className="horizon-metrics" aria-label="Waking horizon and biological state">
        {snapshot.isAwake ? (
          <>
            <div className="horizon-metric">
              <SunDotIcon size={14} className="horizon-icon horizon-icon--sun" />
              <span className="horizon-value">
                {formatDuration(snapshot.minutesSinceWaking)}
              </span>
              <span className="horizon-label">awake</span>
            </div>
            <span className="horizon-divider" aria-hidden="true" />
            <div className="horizon-metric">
              <MoonDotIcon size={14} className="horizon-icon horizon-icon--moon" />
              <span className="horizon-value">
                {formatDuration(snapshot.minutesUntilSleep)}
              </span>
              <span className="horizon-label">to sleep</span>
            </div>
            <span className="horizon-divider horizon-divider--bio" aria-hidden="true" />
            <div className="horizon-metric horizon-metric--bio">
              <span
                className="horizon-bio-dot"
                style={{ backgroundColor: activeColor }}
                aria-hidden="true"
              />
              <span className="horizon-bio-state">{bio.stateLabel}</span>
            </div>
          </>
        ) : (
          <>
            <div className="horizon-metric">
              <MoonDotIcon size={14} className="horizon-icon horizon-icon--moon" />
              <span className="horizon-value">
                {formatDuration(snapshot.minutesAsleep)}
              </span>
              <span className="horizon-label">in recovery</span>
            </div>
            <span className="horizon-divider" aria-hidden="true" />
            <div className="horizon-metric">
              <SunDotIcon size={14} className="horizon-icon horizon-icon--sun" />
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
