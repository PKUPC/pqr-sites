import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { exchangeTimes, reducedMotion, signalFor, type Phase } from '../../motion';

const nextPhase = {
  tx: 'checking',
  checking: 'rx',
  rx: 'success',
  success: 'printing',
  printing: undefined,
} as const;

interface ExchangeEvents {
  onReply: () => void;
  onLetter: () => void;
  onFinished: () => void;
}

// Only the current station owns timers. Its saved view already includes the verdict.
export function useExchange(retrying: boolean, { onReply, onLetter, onFinished }: ExchangeEvents) {
  const retry = useRef(retrying);
  const [phase, setPhase] = useState<Phase>();
  const [timing, setTiming] = useState(() => exchangeTimes(retrying));

  function transmit(correct: boolean) {
    setTiming(exchangeTimes(retry.current));
    retry.current = !correct;
    if (!reducedMotion()) return setPhase('tx');
    setPhase(undefined);
    if (correct) {
      onLetter();
      onFinished();
    }
  }

  const advance = useEffectEvent((current: Phase) => {
    if (current === 'rx') {
      if (retry.current) return setPhase(undefined);
      onReply();
    }
    if (current === 'success') onLetter();
    if (current === 'printing') onFinished();
    setPhase(nextPhase[current]);
  });

  const duration = phase ? timing[phase] : 0;
  useLayoutEffect(() => {
    if (!phase) return;
    const timer = window.setTimeout(() => advance(phase), duration);
    return () => clearTimeout(timer);
  }, [phase, duration]);

  function print(open: boolean) {
    if (open && !reducedMotion()) {
      // Reopening an unread letter after an interruption cancels the old reading timer.
      onReply();
      setPhase('printing');
      return;
    }
    // Returning to the grid can interrupt either the success message or the letter.
    setPhase(undefined);
    onFinished();
  }
  return { signal: signalFor(phase, timing), transmit, print, retry };
}
