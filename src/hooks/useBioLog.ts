import { useCallback, useEffect, useState } from 'react';
import { getTodayDateKey } from '../data/schedules';
import { modDay } from '../engine/timeMath';
import type { BioLogStore, DailyBioLog, EnergyLevel } from '../types/rhythm';

const BIO_LOG_KEY = 'rhythm_biolog_v1';
const MAX_HISTORY_ENTRIES = 360;

function createFreshDaily(dateKey: string): DailyBioLog {
  return {
    dateKey,
    lastNightSleepHours: null,
    gotMorningLight: false,
    caffeineLogsMin: [],
  };
}

function loadBioStore(): BioLogStore {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(BIO_LOG_KEY);
    if (!raw) {
      return { daily: createFreshDaily(today), history: [] };
    }
    const parsed = JSON.parse(raw) as Partial<BioLogStore>;
    const history = Array.isArray(parsed.history) ? parsed.history : [];
    const daily =
      parsed.daily && parsed.daily.dateKey === today
        ? {
            dateKey: today,
            lastNightSleepHours: parsed.daily.lastNightSleepHours ?? null,
            gotMorningLight: Boolean(parsed.daily.gotMorningLight),
            caffeineLogsMin: Array.isArray(parsed.daily.caffeineLogsMin)
              ? parsed.daily.caffeineLogsMin
              : [],
          }
        : createFreshDaily(today);

    return { daily, history };
  } catch {
    return { daily: createFreshDaily(today), history: [] };
  }
}

export function useBioLog() {
  const [store, setStore] = useState<BioLogStore>(loadBioStore);

  useEffect(() => {
    try {
      localStorage.setItem(BIO_LOG_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }, [store]);

  const logEnergy = useCallback((level: EnergyLevel, currentMinuteOfDay: number) => {
    const today = getTodayDateKey();
    const minuteOfDay = Math.floor(modDay(currentMinuteOfDay));
    setStore((prev) => {
      const daily =
        prev.daily.dateKey === today ? prev.daily : createFreshDaily(today);
      const nowMs = Date.now();
      // Replace very recent check-in (< 10 min ago) so accidental double-taps refine rather than duplicate
      const filtered = prev.history.filter((entry) => nowMs - entry.timestamp > 10 * 60 * 1000);
      const nextHistory = [
        ...filtered,
        {
          id: `${nowMs}`,
          dateKey: today,
          minuteOfDay,
          level,
          timestamp: nowMs,
        },
      ].slice(-MAX_HISTORY_ENTRIES);

      return { daily, history: nextHistory };
    });
  }, []);

  const setLastNightSleep = useCallback((hours: number | null) => {
    const today = getTodayDateKey();
    setStore((prev) => {
      const daily =
        prev.daily.dateKey === today ? prev.daily : createFreshDaily(today);
      return {
        ...prev,
        daily: { ...daily, lastNightSleepHours: hours },
      };
    });
  }, []);

  const toggleMorningLight = useCallback(() => {
    const today = getTodayDateKey();
    setStore((prev) => {
      const daily =
        prev.daily.dateKey === today ? prev.daily : createFreshDaily(today);
      return {
        ...prev,
        daily: { ...daily, gotMorningLight: !daily.gotMorningLight },
      };
    });
  }, []);

  const logCaffeine = useCallback((currentMinuteOfDay: number) => {
    const today = getTodayDateKey();
    const minute = Math.floor(modDay(currentMinuteOfDay));
    setStore((prev) => {
      const daily =
        prev.daily.dateKey === today ? prev.daily : createFreshDaily(today);
      return {
        ...prev,
        daily: {
          ...daily,
          caffeineLogsMin: [...daily.caffeineLogsMin, minute].slice(-8),
        },
      };
    });
  }, []);

  const undoLastCaffeine = useCallback(() => {
    const today = getTodayDateKey();
    setStore((prev) => {
      const daily =
        prev.daily.dateKey === today ? prev.daily : createFreshDaily(today);
      return {
        ...prev,
        daily: {
          ...daily,
          caffeineLogsMin: daily.caffeineLogsMin.slice(0, -1),
        },
      };
    });
  }, []);

  const clearBioHistory = useCallback(() => {
    const today = getTodayDateKey();
    setStore({ daily: createFreshDaily(today), history: [] });
  }, []);

  return {
    bioStore: store,
    logEnergy,
    setLastNightSleep,
    toggleMorningLight,
    logCaffeine,
    undoLastCaffeine,
    clearBioHistory,
  };
}
