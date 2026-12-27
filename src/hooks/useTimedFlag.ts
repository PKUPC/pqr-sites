import { useLayoutEffect, useState } from 'react';

// Keep the deadline in state so resuming a paused quiz cannot leave feedback stuck.
export function useTimedFlag(duration: number) {
  const [deadline, setDeadline] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (deadline === null) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      setDeadline(null);
      return;
    }
    const timer = window.setTimeout(() => setDeadline(null), remaining);
    return () => window.clearTimeout(timer);
  }, [deadline]);

  function setActive(active: boolean) {
    setDeadline(active ? Date.now() + duration : null);
  }
  return [deadline !== null, setActive] as const;
}
