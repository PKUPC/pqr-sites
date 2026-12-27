import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { trackReadingPosition } from './readingPosition';

type Status = 'checking' | 'waiting' | 'playing' | 'suspended' | 'error';
type TabState = { status: Status; session: number };

// Compare only this edition's keys, including drafts and completion markers.
function savedState(siteId: string) {
  try {
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(`pqr:${siteId}:`));
    return JSON.stringify(keys.sort().map((key) => [key, localStorage.getItem(key)]));
  } catch {
    return null;
  }
}

export function useTabLock(siteId: string) {
  const [state, setState] = useState<TabState>({ status: 'checking', session: 0 });

  useEffect(() => {
    const name = `pqr:${siteId}:play`;
    const position = trackReadingPosition();
    let session = 0;
    let request: AbortController | undefined;
    let playing = false;
    let suspended: { save: string | null; restore: () => void } | undefined;

    function show(status: Status) {
      setState({ status, session });
    }

    async function acquire() {
      if (request) return;
      request = new AbortController();
      const { signal } = request;

      // Aborting a queued request cancels it. Once granted, the callback itself
      // must finish to release the lock.
      function play() {
        if (signal.aborted) return;
        const previous = suspended;
        suspended = undefined;
        playing = true;
        if (previous && previous.save === savedState(siteId)) {
          // Wait for the quiz's layout effects before restoring its reading position.
          flushSync(() => show('playing'));
          previous.restore();
        } else {
          // First entry or a changed save: mount a fresh quiz under the lock.
          session++;
          show('playing');
        }
        return new Promise<void>((release) => {
          signal.addEventListener('abort', () => release(), { once: true });
        });
      }

      try {
        await navigator.locks.request(name, { ifAvailable: true }, (lock) => {
          if (signal.aborted) return;
          if (lock) return play();
          show('waiting');
          return navigator.locks.request(name, { signal }, play);
        });
      } catch {
        if (!signal.aborted) show('error');
      }
    }

    function release() {
      playing = false;
      request?.abort();
      request = undefined;
    }

    function suspend() {
      if (!request) return;
      // A waiting tab can be frozen again. Keep the original snapshot until it owns the lock.
      if (playing) suspended = { save: savedState(siteId), restore: position.capture() };
      flushSync(() => show('suspended'));
      release();
    }

    void acquire();
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', acquire);
    document.addEventListener('freeze', suspend);
    document.addEventListener('resume', acquire);
    return () => {
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', acquire);
      document.removeEventListener('freeze', suspend);
      document.removeEventListener('resume', acquire);
      position.dispose();
      release();
    };
  }, [siteId]);

  return state;
}
