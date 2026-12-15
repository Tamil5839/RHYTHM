import { useCallback, useEffect, useState } from 'react';
import type { UltradianSession } from '../types/rhythm';

const ULTRADIAN_KEY = 'rhythm_ultradian_v1';

function loadUltradian(): UltradianSession | null {
  try {
    const raw = localStorage.getItem(ULTRADIAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UltradianSession;
    if (!parsed || typeof parsed.endsAtMs !== 'number') return null;
    // Drop expired sessions older than 20 minutes past end
    if (!parsed.isPaused && Date.now() - parsed.endsAtMs > 20 * 60 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface UltradianState {
  session: UltradianSession | null;
  remainingSec: number;
  progress: number;
  isComplete: boolean;
  startFocus: (durationMin?: number) => void;
  startRest: (durationMin?: number) => void;
  togglePause: () => void;
  stop: () => void;
}

export function useUltradian(): UltradianState {
  const [session, setSession] = useState<UltradianSession | null>(loadUltradian);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(ULTRADIAN_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(ULTRADIAN_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [session]);

  useEffect(() => {
    if (!session || session.isPaused) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [session]);

  const startFocus = useCallback((durationMin = 90) => {
    const now = Date.now();
    setNowMs(now);
    setSession({
      mode: 'focus',
      durationMin,
      startedAtMs: now,
      endsAtMs: now + durationMin * 60 * 1000,
      isPaused: false,
      remainingSecWhenPaused: null,
    });
  }, []);

  const startRest = useCallback((durationMin = 15) => {
    const now = Date.now();
    setNowMs(now);
    setSession({
      mode: 'rest',
      durationMin,
      startedAtMs: now,
      endsAtMs: now + durationMin * 60 * 1000,
      isPaused: false,
      remainingSecWhenPaused: null,
    });
  }, []);

  const togglePause = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSession((prev) => {
      if (!prev) return null;
      if (prev.isPaused) {
        const remSec = prev.remainingSecWhenPaused ?? prev.durationMin * 60;
        return {
          ...prev,
          isPaused: false,
          endsAtMs: now + remSec * 1000,
          remainingSecWhenPaused: null,
        };
      }
      const remSec = Math.max(0, Math.round((prev.endsAtMs - now) / 1000));
      return {
        ...prev,
        isPaused: true,
        remainingSecWhenPaused: remSec,
      };
    });
  }, []);

  const stop = useCallback(() => {
    setSession(null);
  }, []);

  let remainingSec = 0;
  let progress = 0;
  let isComplete = false;

  if (session) {
    const totalSec = session.durationMin * 60;
    remainingSec = session.isPaused
      ? (session.remainingSecWhenPaused ?? totalSec)
      : Math.max(0, Math.ceil((session.endsAtMs - nowMs) / 1000));
    progress = Math.min(1, Math.max(0, 1 - remainingSec / Math.max(1, totalSec)));
    isComplete = remainingSec === 0;
  }

  return {
    session,
    remainingSec,
    progress,
    isComplete,
    startFocus,
    startRest,
    togglePause,
    stop,
  };
}
