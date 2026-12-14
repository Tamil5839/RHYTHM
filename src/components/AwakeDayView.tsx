import { formatCountdown, formatDuration } from '../engine/timeMath';
import type { DaySnapshot, SkyPalette } from '../types/rhythm';

interface AwakeDayViewProps {
  snapshot: DaySnapshot;
  sky: SkyPalette;
  onSwitchToDial: () => void;
}

const SEGMENTS = 10;

export function AwakeDayView({
  snapshot,
  sky,
  onSwitchToDial,
}: AwakeDayViewProps) {
  const activeColor = sky.isDark
    ? snapshot.activePhase.nightColor
    : snapshot.activePhase.color;

  const filledSegments = snapshot.isAwake
    ? Math.min(SEGMENTS, Math.max(0, Math.round((snapshot.awakePercent / 100) * SEGMENTS)))
    : SEGMENTS;

  const activeCountdown = formatCountdown(snapshot.activePhase.remainingMin);

  return (
    <section className="awake-stage" aria-label="Your awake day in percentages">
      <div className="awake-card">
        <span className="awake-eyebrow">YOUR AWAKE DAY</span>

        {snapshot.isAwake ? (
          <>
            <div className="awake-headline">
              <h1 className="awake-percent">{snapshot.awakePercent}%</h1>
              <span className="awake-percent-sub">completed</span>
            </div>

            {/* 10-segment tactile bar mirroring ▰▰▰▰▰▰▱▱▱▱ */}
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
                      className="opportunity-dot"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="opportunity-emoji" aria-hidden="true">
                      {item.emoji}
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

        {/* Quiet anchor back to current phase on the dial */}
        <button
          type="button"
          className="awake-current-anchor"
          onClick={onSwitchToDial}
        >
          <span className="anchor-left">
            <span aria-hidden="true">{snapshot.activePhase.emoji}</span>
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
