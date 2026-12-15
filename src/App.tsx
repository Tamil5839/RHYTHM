import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AwakeDayView } from './components/AwakeDayView';
import {
  ClockNumbersIcon,
  DialIcon,
  MaximizeIcon,
  PercentIcon,
  PulseWaveIcon,
  SimulatorIcon,
  SlidersIcon,
  WeatherIcon,
} from './components/Icons';
import { LivingSky } from './components/LivingSky';
import { PulseDock } from './components/PulseDock';
import { RhythmDial } from './components/RhythmDial';
import { SettingsSheet } from './components/SettingsSheet';
import { TimeSimulator } from './components/TimeSimulator';
import { TransitionToast } from './components/TransitionToast';
import { WeatherDrawer } from './components/WeatherBar';
import { buildActiveSchedule } from './data/schedules';
import { computeBioSnapshot } from './engine/bioEngine';
import { computeSkyPalette } from './engine/skyEngine';
import { computeDaySnapshot } from './engine/timeMath';
import { getCircadianWeatherCue } from './engine/weatherService';
import { useBioLog } from './hooks/useBioLog';
import { useClock } from './hooks/useClock';
import { useNotifications } from './hooks/useNotifications';
import { useSettings } from './hooks/useSettings';
import { useUltradian } from './hooks/useUltradian';
import { useWeather } from './hooks/useWeather';

export function App() {
  const {
    settings,
    updateSettings,
    updatePhaseOverride,
    resetPhaseOverrides,
    recordWokeUpNow,
    resetAllSettings,
  } = useSettings();

  const clock = useClock();
  const bioLog = useBioLog();
  const ultradian = useUltradian();

  const handleLocationResolved = useCallback(
    (loc: typeof settings.location) => {
      updateSettings({ location: loc });
    },
    [updateSettings],
  );

  const weatherState = useWeather(settings.location, handleLocationResolved);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isWeatherOpen, setIsWeatherOpen] = useState(false);
  const [isPulseOpen, setIsPulseOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isAmbientIdle, setIsAmbientIdle] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  // Build active schedule for selected mode + day profile
  const schedule = useMemo(
    () => buildActiveSchedule(settings, weatherState.solarTimes, clock.realDate),
    [settings, weatherState.solarTimes, clock.realDate],
  );

  // Compute full circadian day snapshot (active phase, countdown, wake/sleep horizon, opportunities)
  const snapshot = useMemo(
    () =>
      computeDaySnapshot(
        schedule.phases,
        clock.nowMin,
        clock.nowSeconds,
        schedule.wakeMin,
        schedule.bedMin,
      ),
    [schedule.phases, schedule.wakeMin, schedule.bedMin, clock.nowMin, clock.nowSeconds],
  );

  // Compute biophysical state (Borbély Process C + Process S, biological gates, caffeine clearance, personal kernel)
  const bio = useMemo(
    () =>
      computeBioSnapshot(
        clock.nowMin,
        schedule.wakeMin,
        schedule.bedMin,
        weatherState.solarTimes,
        weatherState.weather,
        bioLog.bioStore,
        settings.use24HourFormat,
      ),
    [
      clock.nowMin,
      schedule.wakeMin,
      schedule.bedMin,
      weatherState.solarTimes,
      weatherState.weather,
      bioLog.bioStore,
      settings.use24HourFormat,
    ],
  );

  // Continuous solar + weather sky atmosphere
  const sky = useMemo(
    () => computeSkyPalette(clock.nowMin, weatherState.solarTimes, weatherState.weather),
    [clock.nowMin, weatherState.solarTimes, weatherState.weather],
  );

  // Circadian environmental cue tying weather + solar position to active phase
  const weatherCue = useMemo(
    () =>
      getCircadianWeatherCue(
        snapshot.activePhase,
        weatherState.weather,
        weatherState.solarTimes,
        clock.nowMin,
        settings.use24HourFormat,
      ),
    [
      snapshot.activePhase,
      weatherState.weather,
      weatherState.solarTimes,
      clock.nowMin,
      settings.use24HourFormat,
    ],
  );

  // Phase transitions, gentle whisper banners, optional Web Notifications & MacBook live tab title
  const { whisper, dismissWhisper } = useNotifications(
    snapshot.activePhase,
    snapshot.nextPhase,
    clock.isSimulating,
    settings.notificationsEnabled,
  );

  // Sync iOS Safari status-bar / Dynamic Island theme-color meta tag continuously with sky
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', sky.themeColor);
    }
    document.body.style.backgroundColor = sky.bgTop;
  }, [sky.themeColor, sky.bgTop]);

  // Fullscreen state tracking (MacBook / external monitor ambient mode)
  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) setIsAmbientIdle(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Safari on iOS uses Add to Home Screen standalone mode instead of Fullscreen API
    }
  }, []);

  // Auto-fade chrome during MacBook fullscreen ambient display when pointer rests
  const canFadeAmbientChrome =
    isFullscreen && !isSettingsOpen && !isWeatherOpen && !isPulseOpen && !clock.isSimulating;

  useEffect(() => {
    if (!canFadeAmbientChrome) {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      return;
    }

    const scheduleIdle = () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        setIsAmbientIdle(true);
      }, 3600);
    };

    const bumpActivity = () => {
      setIsAmbientIdle(false);
      scheduleIdle();
    };

    scheduleIdle();
    window.addEventListener('mousemove', bumpActivity, { passive: true });
    window.addEventListener('pointerdown', bumpActivity, { passive: true });

    return () => {
      window.removeEventListener('mousemove', bumpActivity);
      window.removeEventListener('pointerdown', bumpActivity);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, [canFadeAmbientChrome]);

  const effectiveAmbientIdle = canFadeAmbientChrome && isAmbientIdle;

  // MacBook keyboard shortcuts (ignored when typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
        setIsWeatherOpen(false);
        setIsPulseOpen(false);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 't') {
        updateSettings({ showClockNumbers: !settings.showClockNumbers });
      } else if (key === 'l') {
        updateSettings({
          activeView: settings.activeView === 'clock' ? 'awake' : 'clock',
        });
      } else if (key === 'p') {
        if (clock.isSimulating) clock.resetToLive();
        setIsPulseOpen((v) => !v);
      } else if (key === 's') {
        setIsPulseOpen(false);
        if (clock.isSimulating) clock.resetToLive();
        else clock.startSimulation();
      } else if (key === 'w') {
        setIsSettingsOpen(false);
        setIsWeatherOpen((v) => !v);
      } else if (key === ',') {
        setIsWeatherOpen(false);
        setIsSettingsOpen((v) => !v);
      } else if (key === 'f') {
        void toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.showClockNumbers,
    settings.activeView,
    clock,
    updateSettings,
    toggleFullscreen,
  ]);

  const activePhaseColor = sky.isDark
    ? snapshot.activePhase.nightColor
    : snapshot.activePhase.color;

  const themeStyle = {
    '--text-primary': sky.textPrimary,
    '--text-secondary': sky.textSecondary,
    '--text-muted': sky.textMuted,
    '--glass-bg': sky.glassBg,
    '--glass-border': sky.glassBorder,
    '--glass-hover': sky.glassHover,
    '--bg-solid': sky.bgTop,
    '--active-phase-color': activePhaseColor,
  } as CSSProperties;

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen);

  return (
    <div
      className={`app-shell ${sky.isDark ? 'is-dark-theme' : ''} ${
        effectiveAmbientIdle ? 'is-ambient-idle' : ''
      }`}
      style={themeStyle}
    >
      <LivingSky
        sky={sky}
        solarTimes={weatherState.solarTimes}
        nowMin={clock.nowMin}
        weather={weatherState.weather}
      />

      {/* Minimal Top Bar */}
      <header className="top-bar">
        <button
          type="button"
          id="brand-settings-btn"
          className="brand-trigger"
          onClick={() => {
            setIsWeatherOpen(false);
            setIsSettingsOpen(true);
          }}
          aria-label="Open Rhythm mode and schedule settings"
        >
          <span className="brand-wordmark">RHYTHM</span>
          <span className="brand-mode-label">
            {schedule.modeLabel}
            {settings.mode === 'personal'
              ? ` · ${schedule.dayType === 'weekend' ? 'Weekend' : 'Workday'}`
              : ''}
          </span>
        </button>

        <button
          type="button"
          id="weather-pill-btn"
          className="weather-pill"
          onClick={() => {
            setIsSettingsOpen(false);
            setIsWeatherOpen(true);
          }}
          aria-label="Open live weather and solar arc details"
        >
          <WeatherIcon
            iconKey={
              weatherState.weather?.iconKey ??
              (sky.sunElevation >= 0 ? 'clear-day' : 'clear-night')
            }
            size={17}
          />
          {weatherState.weather ? (
            <>
              <span className="weather-pill-temp">
                {weatherState.weather.temperatureC}°
              </span>
              <span className="weather-pill-sep" aria-hidden="true" />
              <span className="weather-pill-city">{settings.location.name}</span>
            </>
          ) : (
            <span className="weather-pill-city">
              {settings.location.name} · {sky.periodLabel}
            </span>
          )}
        </button>
      </header>

      {/* Whisper-quiet Phase Transition Banner */}
      <TransitionToast whisper={whisper} onDismiss={dismissWhisper} />

      {/* Primary Center Canvas */}
      <main className="main-stage">
        {settings.activeView === 'clock' ? (
          <RhythmDial
            snapshot={snapshot}
            bio={bio}
            ultradian={ultradian}
            sky={sky}
            solarTimes={weatherState.solarTimes}
            showClockNumbers={settings.showClockNumbers}
            showBioWave={settings.showBioWave}
            use24HourFormat={settings.use24HourFormat}
            weatherCue={weatherCue}
            isSimulating={clock.isSimulating}
          />
        ) : (
          <AwakeDayView
            snapshot={snapshot}
            bio={bio}
            sky={sky}
            use24HourFormat={settings.use24HourFormat}
            onSwitchToDial={() => updateSettings({ activeView: 'clock' })}
          />
        )}
      </main>

      {/* Minimal Bottom Chrome + Optional Pulse Dock or 24h Simulator */}
      <footer className="bottom-chrome">
        {isPulseOpen && !clock.isSimulating && (
          <PulseDock
            bio={bio}
            bioStore={bioLog.bioStore}
            ultradian={ultradian}
            nowMin={clock.nowMin}
            use24HourFormat={settings.use24HourFormat}
            onLogEnergy={(level) => bioLog.logEnergy(level, clock.nowMin)}
            onToggleMorningLight={bioLog.toggleMorningLight}
            onLogCaffeine={() => bioLog.logCaffeine(clock.nowMin)}
            onUndoCaffeine={bioLog.undoLastCaffeine}
            onSetSleepHours={bioLog.setLastNightSleep}
            onClose={() => setIsPulseOpen(false)}
          />
        )}

        {clock.isSimulating && (
          <TimeSimulator
            nowMin={clock.nowMin}
            sky={sky}
            solarTimes={weatherState.solarTimes}
            isPlaying={clock.isPlayingTimelapse}
            use24HourFormat={settings.use24HourFormat}
            onChangeMin={clock.setSimulatedMin}
            onTogglePlay={clock.toggleTimelapse}
            onResetLive={clock.resetToLive}
          />
        )}

        <nav className="control-dock" aria-label="Clock controls">
          <button
            type="button"
            id="view-clock-btn"
            className={`dock-btn dock-btn--keep-label ${
              settings.activeView === 'clock' ? 'is-active' : ''
            }`}
            onClick={() => updateSettings({ activeView: 'clock' })}
            aria-pressed={settings.activeView === 'clock'}
          >
            <DialIcon size={15} />
            <span className="dock-btn-label">Clock</span>
          </button>

          <button
            type="button"
            id="view-awake-btn"
            className={`dock-btn dock-btn--keep-label ${
              settings.activeView === 'awake' ? 'is-active' : ''
            }`}
            onClick={() => updateSettings({ activeView: 'awake' })}
            aria-pressed={settings.activeView === 'awake'}
          >
            <PercentIcon size={15} />
            <span className="dock-btn-label">Day %</span>
          </button>

          <span className="dock-divider" aria-hidden="true" />

          <button
            type="button"
            id="toggle-pulse-btn"
            className={`dock-btn dock-btn--icon ${
              isPulseOpen || Boolean(ultradian.session) ? 'is-active' : ''
            }`}
            onClick={() => {
              if (clock.isSimulating) clock.resetToLive();
              setIsPulseOpen((v) => !v);
            }}
            aria-pressed={isPulseOpen}
            aria-label="Body pulse check-in and 90-minute ultradian focus wave"
            title="Body Pulse & 90m Ultradian Flow (P)"
          >
            <PulseWaveIcon size={16} />
          </button>

          <button
            type="button"
            id="toggle-clock-numbers-btn"
            className={`dock-btn dock-btn--icon ${
              settings.showClockNumbers ? 'is-active' : ''
            }`}
            onClick={() =>
              updateSettings({ showClockNumbers: !settings.showClockNumbers })
            }
            aria-pressed={settings.showClockNumbers}
            aria-label={
              settings.showClockNumbers
                ? 'Hide conventional clock numbers'
                : 'Show conventional clock numbers'
            }
            title={
              settings.showClockNumbers
                ? 'Hide conventional time numbers (T)'
                : 'Show conventional time numbers (T)'
            }
          >
            <ClockNumbersIcon size={16} hidden={!settings.showClockNumbers} />
          </button>

          <button
            type="button"
            id="toggle-simulator-btn"
            className={`dock-btn dock-btn--icon ${
              clock.isSimulating ? 'is-active' : ''
            }`}
            onClick={() => {
              setIsPulseOpen(false);
              if (clock.isSimulating) clock.resetToLive();
              else clock.startSimulation();
            }}
            aria-pressed={clock.isSimulating}
            aria-label="Preview 24-hour day cycle"
            title="Preview all 24 hours (S)"
          >
            <SimulatorIcon size={16} />
          </button>

          {canFullscreen && (
            <button
              type="button"
              id="toggle-fullscreen-btn"
              className={`dock-btn dock-btn--icon ${isFullscreen ? 'is-active' : ''}`}
              onClick={() => void toggleFullscreen()}
              aria-pressed={isFullscreen}
              aria-label={
                isFullscreen ? 'Exit ambient full-screen' : 'Enter ambient full-screen'
              }
              title="Ambient full-screen (F)"
            >
              <MaximizeIcon size={15} isFullscreen={isFullscreen} />
            </button>
          )}

          <button
            type="button"
            id="open-settings-btn"
            className={`dock-btn dock-btn--icon ${isSettingsOpen ? 'is-active' : ''}`}
            onClick={() => {
              setIsWeatherOpen(false);
              setIsSettingsOpen(true);
            }}
            aria-label="Open rhythm settings"
            title="Settings (,)"
          >
            <SlidersIcon size={16} />
          </button>
        </nav>
      </footer>

      {/* Frosted Weather & Solar Detail Sheet */}
      <WeatherDrawer
        isOpen={isWeatherOpen}
        onClose={() => setIsWeatherOpen(false)}
        location={settings.location}
        weather={weatherState.weather}
        solarTimes={weatherState.solarTimes}
        status={weatherState.status}
        isLocatingGps={weatherState.isLocatingGps}
        gpsError={weatherState.gpsError}
        use24HourFormat={settings.use24HourFormat}
        weatherCue={weatherCue}
        onRefresh={() => void weatherState.refresh(true)}
        onRequestGps={() => void weatherState.requestGpsLocation()}
        onSelectLocation={(loc) => updateSettings({ location: loc })}
      />

      {/* Personalization & Mode Sheet */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        activePhases={schedule.phases}
        dayType={schedule.dayType}
        currentNowMin={clock.nowMin}
        onUpdate={updateSettings}
        onUpdatePhaseOverride={updatePhaseOverride}
        onResetPhaseOverrides={resetPhaseOverrides}
        onRecordWokeUpNow={() => recordWokeUpNow(clock.nowMin)}
        onResetAll={() => {
          resetAllSettings();
          bioLog.clearBioHistory();
          ultradian.stop();
        }}
      />
    </div>
  );
}

export default App;
