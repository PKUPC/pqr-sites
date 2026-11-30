import { useLayoutEffect, useRef, useState } from 'react';

export function useAnimatedZoom(target: number) {
  const [scale, setScale] = useState(target);
  const current = useRef(target);
  useLayoutEffect(() => {
    const start = current.current;
    if (start === target || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = target;
      setScale(target);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const update = (now: number) => {
      const elapsed = Math.min((now - started) / 220, 1);
      current.current =
        elapsed === 1 ? target : start + (target - start) * (1 - (1 - elapsed) ** 3);
      setScale(current.current);
      if (elapsed < 1) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return scale;
}
