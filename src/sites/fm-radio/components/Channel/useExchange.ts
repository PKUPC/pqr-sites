import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { exchangeTimes, reducedMotion, signalFor, type Phase } from '../../motion';

const nextPhase = {
  tx: 'checking',
  checking: 'rx',
  rx: 'success',
  success: 'printing',
  printing: undefined,
} as const;

// Only the current station owns timers. Its saved view already includes the verdict.
export function useExchange(retrying: boolean, onReply: () => void, onLetter: () => void) {
  const retry = useRef(retrying);
  const [phase, setPhase] = useState<Phase>();
  const [timing, setTiming] = useState(() => exchangeTimes(retrying));

  function transmit(correct: boolean) {
    setTiming(exchangeTimes(retry.current));
    retry.current = !correct;
    if (!reducedMotion()) return setPhase('tx');
    setPhase(undefined);
    if (correct) {
      onReply();
      onLetter();
    }
  }

  const advance = useEffectEvent((current: Phase) => {
    if (current === 'rx') {
      if (retry.current) return setPhase(undefined);
      onReply();
    }
    if (current === 'success') onLetter();
    setPhase(nextPhase[current]);
  });

  const duration = phase ? timing[phase] : 0;
  useLayoutEffect(() => {
    if (!phase) return;
    const timer = window.setTimeout(() => advance(phase), duration);
    return () => clearTimeout(timer);
  }, [phase, duration]);

  const print = (open: boolean) => setPhase(open && !reducedMotion() ? 'printing' : undefined);
  return { signal: signalFor(phase, timing), transmit, print, retry };
}
