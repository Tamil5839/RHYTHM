import { useCallback, useEffect, useRef, useState } from 'react';
import { formatCountdown } from '../engine/timeMath';
import type { ComputedPhase } from '../types/rhythm';

export interface ActiveTransitionWhisper {
  id: string;
  emoji: string;
  phaseName: string;
  message: string;
}

/**
 * Manages:
 * 1. Dynamic MacBook / browser tab title showing current phase & countdown
 * 2. Gentle in-app phase transition whispers (plus 15-min pre-recharge gentle nudge)
 * 3. Optional native browser / iOS PWA notifications when permitted
 */
export function useNotifications(
  activePhase: ComputedPhase,
  nextPhase: ComputedPhase,
  isSimulating: boolean,
  notificationsEnabled: boolean,
) {
  const [whisper, setWhisper] = useState<ActiveTransitionWhisper | null>(null);
  const lastPhaseIdRef = useRef<string>(activePhase.id);
  const wasSimulatingRef = useRef<boolean>(isSimulating);
  const preLunchNotifiedRef = useRef<string | null>(null);
  const dismissTimerRef = useRef<number | null>(null);

  const showWhisper = useCallback((next: ActiveTransitionWhisper, sendOsNotice: boolean) => {
    setWhisper(next);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      setWhisper(null);
    }, 9000);

    if (
      sendOsNotice &&
      notificationsEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(`${next.emoji} ${next.phaseName}`, {
          body: next.message,
          silent: true,
        });
      } catch {
        // Ignore Safari notification construction constraints
      }
    }
  }, [notificationsEnabled]);

  const dismissWhisper = useCallback(() => {
    setWhisper(null);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  // Update browser tab title so pinned MacBook Safari/Chrome tabs act like a live menu-bar readout
  useEffect(() => {
    const { compact } = formatCountdown(activePhase.remainingMin);
    const prefix = isSimulating ? 'Preview · ' : '';
    document.title = `${prefix}${activePhase.emoji} ${activePhase.shortName} · ${compact} — RHYTHM`;
  }, [activePhase.emoji, activePhase.shortName, activePhase.remainingMin, isSimulating]);

  // Detect real phase transitions (never trigger while simulating or on the frame exiting simulation)
  useEffect(() => {
    if (isSimulating || wasSimulatingRef.current) {
      lastPhaseIdRef.current = activePhase.id;
      wasSimulatingRef.current = isSimulating;
      return;
    }

    wasSimulatingRef.current = false;

    if (lastPhaseIdRef.current !== activePhase.id) {
      lastPhaseIdRef.current = activePhase.id;
      showWhisper(
        {
          id: `${activePhase.id}-${Date.now()}`,
          emoji: activePhase.emoji,
          phaseName: activePhase.name,
          message: activePhase.transitionCue,
        },
        true,
      );
    }
  }, [activePhase, isSimulating, showWhisper]);

  // Gentle 15-minute pre-recharge nudge ("Finish your current task.")
  useEffect(() => {
    if (isSimulating) return;
    if (
      nextPhase.category === 'recharge' &&
      activePhase.remainingMin <= 15 &&
      activePhase.remainingMin > 13
    ) {
      const key = `${activePhase.id}->${nextPhase.id}`;
      if (preLunchNotifiedRef.current !== key) {
        preLunchNotifiedRef.current = key;
        showWhisper(
          {
            id: `prep-${Date.now()}`,
            emoji: nextPhase.emoji,
            phaseName: `${nextPhase.shortName} in 15m`,
            message: 'Finish your current task and prepare to step away.',
          },
          true,
        );
      }
    }
  }, [activePhase.id, activePhase.remainingMin, nextPhase, isSimulating, showWhisper]);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  return {
    whisper,
    dismissWhisper,
  };
}
