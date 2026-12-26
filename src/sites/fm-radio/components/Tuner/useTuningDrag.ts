import { useEffect, useEffectEvent, useRef, type PointerEvent } from 'react';

type Pointer = PointerEvent<HTMLElement>;

// Only pointerup commits. Both tuning surfaces discard their preview if
// capture or focus is lost, the channel changes, or transmission starts.
export function useTuningDrag<T>(
  disabled: boolean,
  start: (event: Pointer) => T,
  track: (event: Pointer, state: T, release: boolean) => void,
  clear: () => void,
) {
  const drag = useRef<{ id: number; state: T } | null>(null);
  function cancel() {
    drag.current = null;
    clear();
  }
  const abort = useEffectEvent(() => {
    if (drag.current) cancel();
  });
  useEffect(() => {
    if (disabled) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') abort();
    }
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', abort);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', abort);
      abort();
    };
  }, [disabled]);

  function move(event: Pointer) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    if (disabled) return cancel();
    const release = event.type === 'pointerup';
    if (release) drag.current = null;
    track(event, active.state, release);
  }
  function lost(event: Pointer) {
    if (drag.current?.id === event.pointerId) cancel();
  }
  return {
    cancel,
    handlers: {
      onPointerDown(event: Pointer) {
        if (disabled || drag.current || !event.isPrimary || event.button !== 0) return;
        drag.current = { id: event.pointerId, state: start(event) };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: move,
      onPointerUp: move,
      onPointerCancel: lost,
      onLostPointerCapture: lost,
    },
  };
}
