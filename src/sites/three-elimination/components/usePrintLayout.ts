import { useEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

const UNSUPPORTED_PRINT_UA =
  /MicroMessenger|wxwork|\bQQ\/|\bTIM\/|DingTalk|AlipayClient|Weibo|BytedanceWebview|aweme|baiduboxapp|UCBrowser|Quark|MQQBrowser|; wv\)/i;

/** Returns whether the current browser environment reliably supports `window.print()`. */
export function canBrowserPrint(
  win: { print?: unknown } | undefined = typeof window === 'undefined' ? undefined : window,
  nav:
    | { userAgent: string; maxTouchPoints?: number; standalone?: boolean }
    | undefined = typeof navigator === 'undefined' ? undefined : navigator,
) {
  if (typeof win?.print !== 'function') return false;
  if (!nav) return true;
  if (nav.standalone) return false;
  const ua = nav.userAgent;
  if (UNSUPPORTED_PRINT_UA.test(ua)) return false;
  const ios =
    /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  if (ios && !/Safari\//i.test(ua)) return false;
  return true;
}

export function usePrintLayout(documentRef: RefObject<HTMLElement | null>) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const printMedia = matchMedia('print');
    let saved:
      { view: HTMLElement; top: number; left: number; focused: HTMLElement | null } | undefined;
    let mediaEntered = printMedia.matches;
    let frame = 0;
    let restoringView: HTMLElement | undefined;
    const cancelRestore = () => {
      cancelAnimationFrame(frame);
      restoringView?.removeAttribute('data-restoring-print');
      restoringView = undefined;
    };
    const beforePrint = () => {
      if (saved) return;
      const view = documentRef.current!.closest<HTMLElement>('.reader-viewport')!;
      cancelRestore();
      mediaEntered = printMedia.matches;
      saved = {
        view,
        top: view.scrollTop,
        left: view.scrollLeft,
        focused: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      };
      // Apply the A4 stylesheet and finish pagination before print capture begins.
      flushSync(() => setPrinting(true));
    };
    const afterPrint = () => {
      if (!saved) return;
      const position = saved;
      saved = undefined;
      mediaEntered = false;
      restoringView = position.view;
      // Settle the screen font sizes before restoring the saved scroll offset.
      restoringView.setAttribute('data-restoring-print', '');
      flushSync(() => setPrinting(false));
      frame = requestAnimationFrame(() => {
        position.view.scrollTo({ top: position.top, left: position.left, behavior: 'instant' });
        position.focused?.focus({ preventScroll: true });
        cancelRestore();
      });
    };
    const onPrintMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        mediaEntered = true;
        return;
      }
      if (mediaEntered) afterPrint();
    };
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    printMedia.addEventListener('change', onPrintMediaChange);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      printMedia.removeEventListener('change', onPrintMediaChange);
      cancelRestore();
    };
  }, [documentRef]);
  return printing;
}
