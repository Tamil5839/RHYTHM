import { formatClockTime, formatCountdown, formatDuration } from '../engine/timeMath';
import type { BioSnapshot, DaySnapshot, SkyPalette } from '../types/rhythm';
import { PhaseGlyph } from './Icons';

interface AwakeDayViewProps {
  snapshot: DaySnapshot;
  bio: BioSnapshot;
  sky: SkyPalette;
  use24HourFormat: boolean;
  onSwitchToDial: () => void;
}

const SEGMENTS = 10;

export function AwakeDayView({
  snapshot,
  bio,
  sky,
  use24HourFormat,
  onSwitchToDial,
}: AwakeDayViewProps) {
  const activeColor = sky.isDark
    ? snapshot.activePhase.nightColor
    : snapshot.activePhase.color;

  const filledSegments = snapshot.isAwake
    ? Math.min(SEGMENTS, Math.max(0, Math.round((snapshot.awakePercent / 100) * SEGMENTS)))
    : SEGMENTS;

  const activeCountdown = formatCountdown(snapshot.activePhase.remainingMin);
  const alertnessPct = Math.round(bio.alertness * 100);
  const pressurePct = Math.round(bio.sleepPressure * 100);

  return (
    <section className="awake-stage" aria-label="Your awake day and biological state">
      <div className="awake-card">
        <div className="awake-top-row">
          <span className="awake-eyebrow">YOUR AWAKE DAY</span>
          <span className="awake-bio-pill">{bio.stateLabel}</span>
        </div>

        {snapshot.isAwake ? (
          <>
            <div className="awake-headline">
              <h1 className="awake-percent">{snapshot.awakePercent}%</h1>
              <span className="awake-percent-sub">completed</span>
            </div>

            {/* 10-segment tactile bar */}
            <div
              className="awake-segments"
              role="progressbar"
              aria-valuenow={snapshot.awakePercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Awake day completion"
            >
              {Array.from({ length: SEGMENTS }, (_, idx) => (
                <span
                  key={idx}
                  className={`awake-segment ${idx < filledSegments ? 'is-filled' : ''}`}
                  style={
                    idx < filledSegments
                      ? { backgroundColor: activeColor }
                      : undefined
                  }
                />
              ))}
            </div>

            <p className="awake-remaining-summary">
              <strong>{formatDuration(snapshot.minutesUntilSleep)}</strong> remaining before sleep
              <span className="awake-summary-dot" aria-hidden="true">·</span>
              <span>{formatDuration(snapshot.minutesSinceWaking)} since waking</span>
            </p>
          </>
        ) : (
          <>
            <div className="awake-headline">
              <h1 className="awake-percent">Resting</h1>
              <span className="awake-percent-sub">nocturnal recovery</span>
            </div>
            <p className="awake-remaining-summary">
              <strong>{formatDuration(snapshot.minutesUntilWake)}</strong> until your next waking day begins
            </p>
          </>
        )}

        {/* Today's Remaining Opportunities */}
        <div className="awake-opportunities">
          <div className="awake-opportunities-header">
            <h2>Today’s remaining opportunities</h2>
            <span className="awake-total-pill">
              {snapshot.isAwake
                ? `${formatDuration(snapshot.minutesUntilSleep)} left`
                : 'Tomorrow awaits'}
            </span>
          </div>

          {snapshot.remainingOpportunities.length > 0 ? (
            <ul className="opportunity-list">
              {snapshot.remainingOpportunities.map((item) => (
                <li key={item.category} className="opportunity-row">
                  <div className="opportunity-left">
                    <span
                      className="opportunity-glyph"
                      style={{ color: item.color }}
                      aria-hidden="true"
                    >
                      <PhaseGlyph category={item.category} size={15} />
                    </span>
                    <span className="opportunity-name">{item.label}</span>
                  </div>
                  <span className="opportunity-duration">
                    {formatDuration(item.remainingMin)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="opportunity-empty">
              Your waking windows for today are complete. Let your body recover deeply.
            </p>
          )}
        </div>

        {/* Estimated Biophysical State (Transparently labeled) */}
        <div className="awake-bio-panel">
          <div className="awake-opportunities-header">
            <h2>Biological balance</h2>
            <span className="awake-model-tag">Estimated model</span>
          </div>

          <div className="bio-meters">
            <div className="bio-meter">
              <div className="bio-meter-head">
                <span>Circadian alertness (Process C)</span>
                <strong>{alertnessPct}%</strong>
              </div>
              <div className="bio-meter-track">
                <span
                  className="bio-meter-fill"
                  style={{ width: `${alertnessPct}%`, backgroundColor: activeColor }}
                />
              </div>
            </div>

            <div className="bio-meter">
              <div className="bio-meter-head">
                <span>Sleep pressure (Adenosine S)</span>
                <strong>{pressurePct}%</strong>
              </div>
              <div className="bio-meter-track">
                <span
                  className="bio-meter-fill bio-meter-fill--pressure"
                  style={{ width: `${pressurePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 Biological Gates */}
          <div className="bio-gates-strip">
            {bio.gates.map((gate) => (
              <div
                key={gate.id}
                className={`bio-gate-chip ${gate.status === 'active' ? 'is-active' : ''} ${
                  gate.status === 'passed' ? 'is-passed' : ''
                }`}
              >
                <span className="bio-gate-chip-top">
                  <span
                    className="bio-gate-chip-dot"
                    style={{ backgroundColor: gate.color }}
                  />
                  <span>{gate.shortLabel}</span>
                </span>
                <strong>{formatClockTime(gate.minuteOfDay, use24HourFormat)}</strong>
              </div>
            ))}
          </div>

          {/* Solar Alignment + Personal Learned Peak */}
          <div className="bio-footnotes">
            <p className="bio-footnote-item">
              <strong>Solar alignment:</strong> {bio.solarAlignment.label} — {bio.solarAlignment.note}
            </p>
            {bio.personalInsight ? (
              <p className="bio-footnote-item">
                <strong>Your observed peak</strong> ({bio.personalInsight.sampleCount} pulses):{' '}
                {formatClockTime(bio.personalInsight.peakStartMin, use24HourFormat)} –{' '}
                {formatClockTime(bio.personalInsight.peakEndMin, use24HourFormat)}.
              </p>
            ) : (
              <p className="bio-footnote-item bio-footnote-item--muted">
                Log 3+ quick body pulses across your day to reveal your personal observed energy peak.
              </p>
            )}
          </div>
        </div>

        {/* Quiet anchor back to current phase on the dial */}
        <button
          type="button"
          className="awake-current-anchor"
          onClick={onSwitchToDial}
        >
          <span className="anchor-left">
            <span style={{ color: activeColor, display: 'inline-flex' }}>
              <PhaseGlyph category={snapshot.activePhase.category} size={15} />
            </span>
            <span>
              Now: <strong>{snapshot.activePhase.name}</strong>
            </span>
          </span>
          <span className="anchor-right">
            {activeCountdown.compact} left →
          </span>
        </button>
      </div>
    </section>
  );
}
