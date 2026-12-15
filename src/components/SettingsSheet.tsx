import { useState } from 'react';
import scriptableWidgetSource from '../../widgets/iphone-scriptable/RHYTHM-Widget.js?raw';
import { MODE_DESCRIPTIONS } from '../data/schedules';
import {
  formatClockTime,
  formatDuration,
  modDay,
  parseTimeInput,
  toTimeInputValue,
} from '../engine/timeMath';
import type {
  AppSettings,
  DayProfile,
  PhaseDefinition,
  PhaseOverride,
  RhythmMode,
} from '../types/rhythm';
import { BellIcon, XIcon } from './Icons';

const MAC_INSTALL_CMD =
  'curl -fsSL https://raw.githubusercontent.com/Tamil5839/RHYTHM/main/widgets/macbook-swiftbar/install.sh | bash';

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  activePhases: PhaseDefinition[];
  dayType: 'weekday' | 'weekend';
  currentNowMin: number;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onUpdatePhaseOverride: (phaseId: string, override: PhaseOverride) => void;
  onResetPhaseOverrides: () => void;
  onRecordWokeUpNow: () => void;
  onResetAll: () => void;
}

const MODES: RhythmMode[] = ['reference', 'personal', 'adaptive'];

const SCHEDULE_PRESETS = [
  { label: 'Classic (6 AM – 10:30 PM)', wake: 360, bed: 1350 },
  { label: 'Bengaluru Target (8 AM – 12 AM)', wake: 480, bed: 0 },
  { label: 'Night Owl (10 AM – 2 AM)', wake: 600, bed: 120 },
];

export function SettingsSheet({
  isOpen,
  onClose,
  settings,
  activePhases,
  dayType,
  currentNowMin,
  onUpdate,
  onUpdatePhaseOverride,
  onResetPhaseOverrides,
  onRecordWokeUpNow,
  onResetAll,
}: SettingsSheetProps) {
  const [showPhaseEditor, setShowPhaseEditor] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'iphone' | 'mac' | null>(null);

  if (!isOpen) return null;

  const activeWakeKey: 'referenceWakeMin' | 'personalWakeMin' | 'weekendWakeMin' =
    settings.mode === 'reference'
      ? 'referenceWakeMin'
      : dayType === 'weekend'
        ? 'weekendWakeMin'
        : 'personalWakeMin';

  const activeBedKey: 'referenceBedMin' | 'personalBedMin' | 'weekendBedMin' =
    settings.mode === 'reference'
      ? 'referenceBedMin'
      : dayType === 'weekend'
        ? 'weekendBedMin'
        : 'personalBedMin';

  const handleToggleNotifications = async () => {
    setNotifFeedback(null);
    if (settings.notificationsEnabled) {
      onUpdate({ notificationsEnabled: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      setNotifFeedback('Notifications are supported when installed to your Home Screen or MacBook Dock.');
      return;
    }
    if (Notification.permission === 'granted') {
      onUpdate({ notificationsEnabled: true });
      return;
    }
    if (Notification.permission === 'denied') {
      setNotifFeedback('Notifications are blocked in browser settings.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onUpdate({ notificationsEnabled: true });
      } else {
        setNotifFeedback('Permission not granted — gentle in-app transition banners stay active.');
      }
    } catch {
      setNotifFeedback('In-app transition banners remain active.');
    }
  };

  const hasOverrides = Object.keys(settings.phaseOverrides).length > 0;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Rhythm settings"
      onClick={onClose}
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <div className="sheet-header">
          <div>
            <span className="sheet-eyebrow">RHYTHM</span>
            <h2 className="sheet-title">Personalize Your Clock</h2>
          </div>
          <button
            type="button"
            id="settings-close-btn"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <XIcon />
          </button>
        </div>

        <div className="sheet-body">
          {/* Mode Selector */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">Rhythm Mode</h3>
            <div className="mode-cards">
              {MODES.map((mode) => {
                const info = MODE_DESCRIPTIONS[mode];
                const isSelected = settings.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    id={`mode-btn-${mode}`}
                    className={`mode-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => onUpdate({ mode })}
                  >
                    <div className="mode-card-top">
                      <span className="mode-card-title">{info.title}</span>
                      <span className="mode-card-badge">{info.badge}</span>
                    </div>
                    <p className="mode-card-desc">{info.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wake & Bedtime Configuration */}
          {settings.mode === 'adaptive' ? (
            <div className="sheet-section">
              <h3 className="sheet-section-title">Today’s Wake Anchor</h3>
              <p className="sheet-section-caption">
                Log when you actually woke up today. Flexible windows adjust while respecting your sleep target.
              </p>

              <button
                type="button"
                id="woke-up-now-btn"
                className="primary-wide-btn"
                onClick={onRecordWokeUpNow}
              >
                ☀️ I Woke Up Now ({formatClockTime(currentNowMin, settings.use24HourFormat)})
              </button>

              <div className="time-grid">
                <label className="time-field">
                  <span>Actual wake time</span>
                  <input
                    type="time"
                    value={toTimeInputValue(settings.adaptiveWakeMin)}
                    onChange={(e) =>
                      onUpdate({ adaptiveWakeMin: parseTimeInput(e.target.value) })
                    }
                  />
                </label>

                <label className="time-field">
                  <span>Sleep target</span>
                  <select
                    value={settings.adaptiveSleepTargetMin}
                    onChange={(e) =>
                      onUpdate({ adaptiveSleepTargetMin: Number(e.target.value) })
                    }
                  >
                    <option value={420}>7 hours</option>
                    <option value={450}>7h 30m</option>
                    <option value={480}>8 hours</option>
                    <option value={510}>8h 30m</option>
                    <option value={540}>9 hours</option>
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <div className="sheet-section">
              <div className="section-row-between">
                <h3 className="sheet-section-title">
                  {settings.mode === 'personal'
                    ? `${dayType === 'weekend' ? 'Weekend' : 'Weekday'} Wake & Bedtime`
                    : 'Wake & Bedtime'}
                </h3>
              </div>

              {settings.mode === 'personal' && (
                <div className="segmented-control" role="group" aria-label="Day profile">
                  {(['auto', 'weekday', 'weekend'] as DayProfile[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`seg-btn ${settings.dayProfile === p ? 'is-active' : ''}`}
                      onClick={() => onUpdate({ dayProfile: p })}
                    >
                      {p === 'auto' ? 'Auto' : p === 'weekday' ? 'Weekday' : 'Weekend'}
                    </button>
                  ))}
                </div>
              )}

              <div className="time-grid">
                <label className="time-field">
                  <span>Wake up</span>
                  <input
                    id="wake-time-input"
                    type="time"
                    value={toTimeInputValue(settings[activeWakeKey])}
                    onChange={(e) =>
                      onUpdate({ [activeWakeKey]: parseTimeInput(e.target.value) })
                    }
                  />
                </label>

                <label className="time-field">
                  <span>Bedtime</span>
                  <input
                    id="bed-time-input"
                    type="time"
                    value={toTimeInputValue(settings[activeBedKey])}
                    onChange={(e) =>
                      onUpdate({ [activeBedKey]: parseTimeInput(e.target.value) })
                    }
                  />
                </label>
              </div>

              <div className="preset-chips">
                {SCHEDULE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="preset-chip"
                    onClick={() =>
                      onUpdate({
                        [activeWakeKey]: preset.wake,
                        [activeBedKey]: preset.bed,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Display & Gentle Guidance */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">Display & Guidance</h3>

            <label className="name-field">
              <span>Your name (for morning greeting)</span>
              <input
                type="text"
                className="text-input"
                value={settings.userName}
                onChange={(e) => onUpdate({ userName: e.target.value })}
                maxLength={28}
                placeholder="Kalai"
              />
            </label>

            <div className="toggle-list">
              <div className="toggle-row">
                <div>
                  <span className="toggle-title">Hide conventional time numbers</span>
                  <span className="toggle-desc">
                    Tap the dial center anytime for a quick glance.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!settings.showClockNumbers}
                  className={`ios-switch ${!settings.showClockNumbers ? 'is-on' : ''}`}
                  onClick={() =>
                    onUpdate({ showClockNumbers: !settings.showClockNumbers })
                  }
                >
                  <span className="ios-switch-thumb" />
                </button>
              </div>

              <div className="toggle-row">
                <div>
                  <span className="toggle-title">Living biological energy curve</span>
                  <span className="toggle-desc">
                    Weave estimated alertness wave &amp; biological gates into the dial
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showBioWave}
                  className={`ios-switch ${settings.showBioWave ? 'is-on' : ''}`}
                  onClick={() =>
                    onUpdate({ showBioWave: !settings.showBioWave })
                  }
                >
                  <span className="ios-switch-thumb" />
                </button>
              </div>

              <div className="toggle-row">
                <div>
                  <span className="toggle-title">24-hour time format</span>
                  <span className="toggle-desc">Used when time is revealed</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.use24HourFormat}
                  className={`ios-switch ${settings.use24HourFormat ? 'is-on' : ''}`}
                  onClick={() =>
                    onUpdate({ use24HourFormat: !settings.use24HourFormat })
                  }
                >
                  <span className="ios-switch-thumb" />
                </button>
              </div>

              <div className="toggle-row">
                <div>
                  <span className="toggle-title">
                    <BellIcon size={14} /> Quiet transition notifications
                  </span>
                  <span className="toggle-desc">
                    Subtle nudge when your next phase begins
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.notificationsEnabled}
                  className={`ios-switch ${settings.notificationsEnabled ? 'is-on' : ''}`}
                  onClick={() => void handleToggleNotifications()}
                >
                  <span className="ios-switch-thumb" />
                </button>
              </div>
            </div>
            {notifFeedback && <p className="form-hint">{notifFeedback}</p>}
          </div>

          {/* Phase Schedule Customization */}
          <div className="sheet-section">
            <div className="section-row-between">
              <h3 className="sheet-section-title">
                Today’s Phases ({activePhases.length})
              </h3>
              <button
                type="button"
                className="text-action-btn"
                onClick={() => setShowPhaseEditor((v) => !v)}
              >
                {showPhaseEditor ? 'Hide list' : 'Customize'}
              </button>
            </div>

            {showPhaseEditor && (
              <div className="phase-editor-list">
                {activePhases.map((phase) => (
                  <div key={phase.id} className="phase-editor-item">
                    <div className="phase-editor-meta">
                      <span
                        className="phase-color-dot"
                        style={{ backgroundColor: phase.color }}
                      />
                      <span className="phase-editor-emoji">{phase.emoji}</span>
                      <input
                        type="text"
                        className="phase-name-input"
                        value={phase.name}
                        onChange={(e) =>
                          onUpdatePhaseOverride(phase.id, { name: e.target.value })
                        }
                        aria-label={`Phase name for ${phase.name}`}
                      />
                      <span className="phase-editor-time">
                        {formatClockTime(phase.startMin, settings.use24HourFormat)} ·{' '}
                        {formatDuration(
                          ((phase.endMin - phase.startMin + 1440) % 1440) || 1440,
                        )}
                      </span>
                    </div>
                    <input
                      type="text"
                      className="phase-prompt-input"
                      value={phase.prompt}
                      onChange={(e) =>
                        onUpdatePhaseOverride(phase.id, { prompt: e.target.value })
                      }
                      aria-label={`Guidance prompt for ${phase.name}`}
                    />
                  </div>
                ))}
                {hasOverrides && (
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={onResetPhaseOverrides}
                  >
                    Reset custom labels
                  </button>
                )}
              </div>
            )}
          </div>

          {/* iPhone Lock/Home Screen & MacBook Menu Bar Widgets */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">iPhone & MacBook Widgets</h3>
            <p className="sheet-section-caption">
              Add live RHYTHM widgets to your iPhone Lock Screen / Home Screen and MacBook Menu Bar (pre-filled with your active schedule & location).
            </p>

            <div className="widget-setup-card">
              <div className="widget-setup-head">
                <span className="install-device">iPhone · Horological Widget Suite</span>
                <span className="mode-card-badge">Scriptable v3 · Free</span>
              </div>
              <p className="widget-setup-steps">
                Full-canvas Lock Screen (Inline, Solar Horizon Circular, Rectangular) &amp; Home Screen (Small Dial, Medium Timepiece, Large Chronobiology Atlas with dual Process C/S tide graph &amp; live weather). Set widget Parameter to <strong>awake</strong> for the Smart Stack Day Horizon card, or <strong>sleep=6.0</strong> after a short night. Native SwiftUI + WidgetKit + StandBy + interactive widgets also in <code>apple/</code>.
              </p>
              <button
                type="button"
                id="copy-iphone-widget-btn"
                className="widget-copy-btn"
                onClick={() => {
                  const wakeMin =
                    settings.mode === 'adaptive'
                      ? settings.adaptiveWakeMin
                      : settings[activeWakeKey];
                  const bedMin =
                    settings.mode === 'adaptive'
                      ? modDay(settings.adaptiveWakeMin - settings.adaptiveSleepTargetMin)
                      : settings[activeBedKey];
                  const widgetMode = settings.mode === 'personal' ? 'personal' : 'reference';
                  const personalized = scriptableWidgetSource
                    .replace(/mode:\s*"[^"]+"/, `mode: "${widgetMode}"`)
                    .replace(/wakeTime:\s*"[^"]+"/, `wakeTime: "${toTimeInputValue(wakeMin)}"`)
                    .replace(/bedTime:\s*"[^"]+"/, `bedTime: "${toTimeInputValue(bedMin)}"`)
                    .replace(
                      /cityName:\s*"[^"]+"/,
                      `cityName: ${JSON.stringify(settings.location.name)}`,
                    )
                    .replace(
                      /latitude:\s*[-0-9.]+/,
                      `latitude: ${settings.location.latitude.toFixed(4)}`,
                    )
                    .replace(
                      /longitude:\s*[-0-9.]+/,
                      `longitude: ${settings.location.longitude.toFixed(4)}`,
                    )
                    .replace(
                      /showClockTime:\s*(true|false)/,
                      `showClockTime: ${settings.showClockNumbers}`,
                    )
                    .replace(
                      /use24Hour:\s*(true|false)/,
                      `use24Hour: ${settings.use24HourFormat}`,
                    );
                  void navigator.clipboard?.writeText(personalized).then(() => {
                    setCopiedTarget('iphone');
                    window.setTimeout(() => setCopiedTarget(null), 2600);
                  });
                }}
              >
                {copiedTarget === 'iphone'
                  ? '✓ Copied personalized iPhone widget script!'
                  : 'Copy iPhone Widget Script'}
              </button>
            </div>

            <div className="widget-setup-card">
              <div className="widget-setup-head">
                <span className="install-device">MacBook · Live Menu Bar</span>
                <span className="mode-card-badge">via SwiftBar (Free)</span>
              </div>
              <p className="widget-setup-steps">
                Shows <strong>🧠 Focus · 1h 23m</strong> continuously in your macOS menu bar with a full circadian dropdown. Paste this one-liner in Terminal:
              </p>
              <button
                type="button"
                id="copy-mac-widget-btn"
                className="widget-copy-btn widget-copy-btn--subtle"
                onClick={() => {
                  void navigator.clipboard?.writeText(MAC_INSTALL_CMD).then(() => {
                    setCopiedTarget('mac');
                    window.setTimeout(() => setCopiedTarget(null), 2600);
                  });
                }}
              >
                {copiedTarget === 'mac'
                  ? '✓ Copied MacBook install command!'
                  : 'Copy MacBook Menu Bar Install Command'}
              </button>
            </div>
          </div>

          {/* Apple Install Guide (iPhone & MacBook) */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">Install App on iPhone & MacBook</h3>
            <div className="install-guide-grid">
              <div className="install-card">
                <span className="install-device">iPhone</span>
                <p>
                  Open in Safari → tap <strong>Share</strong> →{' '}
                  <strong>Add to Home Screen</strong> for a full-screen offline body clock.
                </p>
              </div>
              <div className="install-card">
                <span className="install-device">MacBook</span>
                <p>
                  In Safari: <strong>File → Add to Dock</strong>. Press{' '}
                  <kbd>F</kbd> for ambient full-screen display, or pin the tab for live countdowns.
                </p>
              </div>
            </div>
            <p className="shortcuts-line">
              MacBook shortcuts: <kbd>P</kbd> pulse · <kbd>T</kbd> time · <kbd>L</kbd> awake % · <kbd>S</kbd> 24h preview · <kbd>W</kbd> weather · <kbd>F</kbd> ambient · <kbd>,</kbd> settings
            </p>
          </div>

          <div className="sheet-footer">
            <button
              type="button"
              className="reset-link-btn"
              onClick={onResetAll}
            >
              Reset all settings to default
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
