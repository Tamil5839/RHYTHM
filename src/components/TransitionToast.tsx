import type { ActiveTransitionWhisper } from '../hooks/useNotifications';
import { XIcon } from './Icons';

interface TransitionToastProps {
  whisper: ActiveTransitionWhisper | null;
  onDismiss: () => void;
}

export function TransitionToast({ whisper, onDismiss }: TransitionToastProps) {
  if (!whisper) return null;

  return (
    <div className="transition-toast" role="status" aria-live="polite">
      <span className="transition-toast-emoji" aria-hidden="true">
        {whisper.emoji}
      </span>
      <div className="transition-toast-body">
        <span className="transition-toast-title">{whisper.phaseName}</span>
        <span className="transition-toast-msg">{whisper.message}</span>
      </div>
      <button
        type="button"
        className="transition-toast-close"
        onClick={onDismiss}
        aria-label="Dismiss phase transition message"
      >
        <XIcon size={14} />
      </button>
    </div>
  );
}
