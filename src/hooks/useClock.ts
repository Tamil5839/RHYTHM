import { useCallback, useEffect, useRef, useState } from 'react';
import { modDay } from '../engine/timeMath';

export interface ClockState {
  /** Exact fractional minutes since midnight [0, 1440) */
  nowMin: number;
  /** Seconds component [0, 60) */
  nowSeconds: number;
  /** Real Date object (reflects today's date) */
  realDate: Date;
  /** Whether the user is currently previewing a simulated time */
  isSimulating: boolean;
  /** Whether 24-hour timelapse playback is active */
  isPlayingTimelapse: boolean;
  /** Enter or update simulated time (minutes since midnight) */
  setSimulatedMin: (minutes: number) => void;
  /** Toggle 24-hour simulator drawer/mode */
  startSimulation: () => void;
  /** Return immediately to real live device time */
  resetToLive: () => void;
  /** Play/pause smooth 24-hour timelapse */
  toggleTimelapse: () => void;
}

function getRealClockValues(): { nowMin: number; nowSeconds: number; date: Date } {
  const date = new Date();
  const nowSeconds = date.getSeconds();
  const nowMin = date.getHours() * 60 + date.getMinutes() + nowSeconds / 60;
  return { nowMin, nowSeconds, date };
}

export function useClock(): ClockState {
  const [live, setLive] = useState(getRealClockValues);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simMin, setSimMin] = useState<number>(live.nowMin);
  const [isPlayingTimelapse, setIsPlayingTimelapse] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  // Live 1-second tick aligned nicely with wall clock
  useEffect(() => {
    const tick = () => setLive(getRealClockValues());
    const id = window.setInterval(tick, 1000);
    // Refresh immediately when waking an iPhone or returning to tab
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Smooth 60fps 24-hour timelapse playback (~18 seconds per full 24-hour day)
  useEffect(() => {
    if (!isSimulating || !isPlayingTimelapse) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameRef.current = performance.now();
    const minutesPerSecond = 80; // Full 24h cycle in 18 seconds

    const step = (ts: number) => {
      const dtSec = Math.min(0.1, (ts - lastFrameRef.current) / 1000);
      lastFrameRef.current = ts;
      setSimMin((prev) => modDay(prev + dtSec * minutesPerSecond));
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isSimulating, isPlayingTimelapse]);

  const setSimulatedMin = useCallback((minutes: number) => {
    setIsSimulating(true);
    setSimMin(modDay(minutes));
  }, []);

  const startSimulation = useCallback(() => {
    setIsSimulating((prev) => {
      if (!prev) {
        const current = getRealClockValues();
        setSimMin(current.nowMin);
      }
      return true;
    });
  }, []);

  const resetToLive = useCallback(() => {
    setIsPlayingTimelapse(false);
    setIsSimulating(false);
    setLive(getRealClockValues());
  }, []);

  const toggleTimelapse = useCallback(() => {
    setIsSimulating((prevSim) => {
      if (!prevSim) {
        const current = getRealClockValues();
        setSimMin(current.nowMin);
      }
      return true;
    });
    setIsPlayingTimelapse((prev) => !prev);
  }, []);

  const activeMin = isSimulating ? simMin : live.nowMin;
  const activeSeconds = isSimulating ? Math.floor((simMin % 1) * 60) : live.nowSeconds;

  return {
    nowMin: activeMin,
    nowSeconds: activeSeconds,
    realDate: live.date,
    isSimulating,
    isPlayingTimelapse,
    setSimulatedMin,
    startSimulation,
    resetToLive,
    toggleTimelapse,
  };
}
