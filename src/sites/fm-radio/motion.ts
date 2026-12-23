// All times are in milliseconds. A retry shortens only the round trip.
const reply = { success: 420, printing: 850 };
const normal = { tx: 310, checking: 160, rx: 310, ...reply };
const retry = { tx: 160, checking: 80, rx: 160, ...reply };
export type Phase = keyof typeof normal;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const exchangeTimes = (retrying: boolean) => (retrying ? retry : normal);

// Input and lamp state follow the same stage as the animated transmission line.
export function signalFor(phase: Phase | undefined, timing: typeof normal) {
  const direction = phase === 'tx' || phase === 'rx' ? phase : undefined;
  const busy = !!direction || phase === 'checking';
  return {
    phase,
    busy,
    locked: busy || phase === 'success',
    light: phase === 'printing' ? 'rx' : direction,
    sweep: direction ? timing[direction] : 0,
  } as const;
}

export type RadioSignal = ReturnType<typeof signalFor>;

export function completionDelay() {
  // Leave time to read the letter even when the reveal is instantaneous.
  return 600 + (reducedMotion() ? 0 : reply.success + reply.printing);
}

export function letterInterval(length: number) {
  return Math.min(24, (reply.printing - 180) / length);
}

export function revealTiming(count: number, index: number): KeyframeAnimationOptions {
  const interval = Math.min(32, 110 / Math.max(1, count - 1));
  return { duration: 245, delay: index * interval, fill: 'backwards' };
}
