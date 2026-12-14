import { useCallback, useEffect, useState } from 'react';
import { createDefaultSettings, getTodayDateKey } from '../data/schedules';
import type { AppSettings, PhaseOverride } from '../types/rhythm';

const SETTINGS_STORAGE_KEY = 'rhythm_settings_v1';

function loadSettings(): AppSettings {
  const defaults = createDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...defaults,
      ...parsed,
      location: {
        ...defaults.location,
        ...(parsed.location ?? {}),
      },
      phaseOverrides: {
        ...defaults.phaseOverrides,
        ...(parsed.phaseOverrides ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore private mode storage errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePhaseOverride = useCallback((phaseId: string, override: PhaseOverride) => {
    setSettings((prev) => ({
      ...prev,
      phaseOverrides: {
        ...prev.phaseOverrides,
        [phaseId]: {
          ...prev.phaseOverrides[phaseId],
          ...override,
        },
      },
    }));
  }, []);

  const resetPhaseOverrides = useCallback(() => {
    setSettings((prev) => ({ ...prev, phaseOverrides: {} }));
  }, []);

  const recordWokeUpNow = useCallback((currentMinutesOfDay: number) => {
    const rounded = Math.round(currentMinutesOfDay / 5) * 5;
    setSettings((prev) => ({
      ...prev,
      mode: 'adaptive',
      adaptiveWakeMin: ((rounded % 1440) + 1440) % 1440,
      adaptiveWakeDate: getTodayDateKey(),
    }));
  }, []);

  const resetAllSettings = useCallback(() => {
    setSettings(createDefaultSettings());
  }, []);

  return {
    settings,
    updateSettings,
    updatePhaseOverride,
    resetPhaseOverrides,
    recordWokeUpNow,
    resetAllSettings,
  };
}
