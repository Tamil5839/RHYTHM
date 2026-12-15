import { formatClockTime } from '../engine/timeMath';
import type { UltradianState } from '../hooks/useUltradian';
import type { BioLogStore, BioSnapshot, EnergyLevel } from '../types/rhythm';
import { CoffeeIcon, PauseIcon, PlayIcon, SunDotIcon, XIcon } from './Icons';

interface PulseDockProps {
  bio: BioSnapshot;
  bioStore: BioLogStore;
  ultradian: UltradianState;
  nowMin: number;
  use24HourFormat: boolean;
  onLogEnergy: (level: EnergyLevel) => void;
  onToggleMorningLight: () => void;
  onLogCaffeine: () => void;
  onUndoCaffeine: () => void;
  onSetSleepHours: (hours: number | null) => void;
  onClose: () => void;
}

const SLEEP_OPTIONS = [5.5, 6.5, 7.5, 8.5];

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PulseDock({
  bio,
  bioStore,
  ultradian,
  use24HourFormat,
  onLogEnergy,
  onToggleMorningLight,
  onLogCaffeine,
  onUndoCaffeine,
  onSetSleepHours,
  onClose,
}: PulseDockProps) {
  const activeLevel = bio.recentCheckIn?.level ?? null;
  const caffeineCount = bioStore.daily.caffeineLogsMin.length;
  const lastSleep = bioStore.daily.lastNightSleepHours;

  return (
    <div className="pulse-dock" role="region" aria-label="Biological pulse and ultradian focus">
      <div className="pulse-dock-header">
        <div className="pulse-dock-heading">
          <span className="pulse-dock-eyebrow">BODY PULSE</span>
          <span className="pulse-dock-state">{bio.stateLabel}</span>
        </div>
        <button
          type="button"
          id="pulse-close-btn"
          className="pulse-close-btn"
          onClick={onClose}
          aria-label="Close body pulse"
        >
          <XIcon size={14} />
        </button>
      </div>

      {/* 1-Tap Energy Calibration */}
      <div className="pulse-row">
        <span className="pulse-row-label">How do you feel?</span>
        <div className="pulse-level-group" role="group" aria-label="Log current energy">
          {(
            [
              { level: 1 as EnergyLevel, label: 'Low' },
              { level: 2 as EnergyLevel, label: 'Steady' },
              { level: 3 as EnergyLevel, label: 'Sharp' },
            ]
          ).map((opt) => (
            <button
              key={opt.level}
              type="button"
              id={`pulse-energy-${opt.label.toLowerCase()}`}
              className={`pulse-chip ${activeLevel === opt.level ? 'is-selected' : ''}`}
              aria-pressed={activeLevel === opt.level}
              onClick={() => onLogEnergy(opt.level)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Biological Anchors: Morning Light, Caffeine, Last Night's Sleep */}
      <div className="pulse-anchors-row">
        <button
          type="button"
          id="pulse-light-btn"
          className={`pulse-anchor-btn ${bioStore.daily.gotMorningLight ? 'is-done' : ''}`}
          onClick={onToggleMorningLight}
        >
          <SunDotIcon size={13} />
          <span>{bioStore.daily.gotMorningLight ? 'Light anchored' : 'Morning light'}</span>
        </button>

        <div className="pulse-caffeine-group">
          <button
            type="button"
            id="pulse-caffeine-btn"
            className={`pulse-anchor-btn ${caffeineCount > 0 ? 'is-active' : ''}`}
            onClick={onLogCaffeine}
            title={`Caffeine cutoff at ${formatClockTime(
              bio.gates.find((g) => g.id === 'caffeine-cutoff')?.minuteOfDay ?? 810,
              use24HourFormat,
            )}`}
          >
            <CoffeeIcon size={13} />
            <span>
              {caffeineCount === 0
                ? 'Log coffee'
                : `${caffeineCount} cup${caffeineCount > 1 ? 's' : ''} · ${bio.caffeineActiveMg}mg`}
            </span>
          </button>
          {caffeineCount > 0 && (
            <button
              type="button"
              className="pulse-undo-btn"
              onClick={onUndoCaffeine}
              aria-label="Undo last coffee log"
              title="Remove last cup"
            >
              −
            </button>
          )}
        </div>
      </div>

      {/* Quick Last Night's Sleep */}
      <div className="pulse-row">
        <span className="pulse-row-label">Last night’s sleep</span>
        <div className="pulse-sleep-group">
          {SLEEP_OPTIONS.map((hrs) => (
            <button
              key={hrs}
              type="button"
              className={`pulse-mini-chip ${lastSleep === hrs ? 'is-selected' : ''}`}
              onClick={() => onSetSleepHours(lastSleep === hrs ? null : hrs)}
            >
              {hrs}h
            </button>
          ))}
        </div>
      </div>

      {/* Ultradian 90m / 50m Focus & Neural Rest Wave */}
      <div className="pulse-ultradian-bar">
        {ultradian.session ? (
          <>
            <div className="ultradian-live-info">
              <span className="ultradian-live-tag">
                {ultradian.session.mode === 'focus' ? 'Ultradian Flow' : 'Neural Rest'}
              </span>
              <strong className="ultradian-live-time">
                {ultradian.isComplete ? 'Done' : formatTimer(ultradian.remainingSec)}
              </strong>
            </div>
            <div className="ultradian-controls">
              {ultradian.isComplete && ultradian.session.mode === 'focus' ? (
                <button
                  type="button"
                  className="pulse-chip is-selected"
                  onClick={() => ultradian.startRest(15)}
                >
                  Rest 15m
                </button>
              ) : (
                <button
                  type="button"
                  className="pulse-mini-chip"
                  onClick={ultradian.togglePause}
                  aria-label={ultradian.session.isPaused ? 'Resume wave' : 'Pause wave'}
                >
                  {ultradian.session.isPaused ? <PlayIcon size={11} /> : <PauseIcon size={11} />}
                </button>
              )}
              <button
                type="button"
                className="pulse-mini-chip"
                onClick={ultradian.stop}
              >
                End
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="pulse-row-label">Ultradian wave</span>
            <div className="pulse-sleep-group">
              <button
                type="button"
                id="start-ultradian-90"
                className="pulse-mini-chip"
                onClick={() => ultradian.startFocus(90)}
              >
                90m Flow
              </button>
              <button
                type="button"
                id="start-ultradian-50"
                className="pulse-mini-chip"
                onClick={() => ultradian.startFocus(50)}
              >
                50m Sprint
              </button>
              <button
                type="button"
                id="start-ultradian-rest"
                className="pulse-mini-chip"
                onClick={() => ultradian.startRest(15)}
              >
                15m Rest
              </button>
            </div>
          </>
        )}
      </div>

      {/* Live empathetic guidance */}
      <p className="pulse-guidance-line">{bio.bioGuidance}</p>
    </div>
  );
}
