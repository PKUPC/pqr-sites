import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

export const durations = { tx: 310, checking: 160, rx: 310, success: 420, printing: 850 };
const retryTimes = { ...durations, tx: 160, checking: 80, rx: 160 };
export type Phase = keyof typeof durations;
const nextPhase = {
  tx: 'checking',
  checking: 'rx',
  rx: 'success',
  success: 'printing',
  printing: undefined,
} as const;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Only the current station owns timers. Its saved view already includes the verdict.
export function useExchange(retrying: boolean, onReply: () => void, onLetter: () => void) {
  const retry = useRef(retrying);
  const [phase, setPhase] = useState<Phase>();
  const [timing, setTiming] = useState(durations);

  function transmit(correct: boolean) {
    setTiming(retry.current ? retryTimes : durations);
    retry.current = !correct;
    if (!reduced()) return setPhase('tx');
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

  const busy = phase === 'tx' || phase === 'checking' || phase === 'rx';
  const print = (open: boolean) => setPhase(open && !reduced() ? 'printing' : undefined);
  return { busy, phase, duration, transmit, print, retry };
}
