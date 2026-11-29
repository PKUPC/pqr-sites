import { useEffect } from 'react';
import { numberRuns } from './numberRuns';

const highlightName = 'pqr-hidden-multiples';
const editable = 'input, select, textarea, [contenteditable]';
const clickDelayMs = 220;

function refreshHiddenMultiples() {
  const highlight = new Highlight();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (
      node.parentElement?.closest(
        'script, style, textarea, select, svg, .completion-art, [data-question-hidden]',
      )
    ) {
      continue;
    }
    for (const { start, end, multiple } of numberRuns(node.data)) {
      if (!multiple) continue;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      highlight.add(range);
    }
  }
  CSS.highlights.set(highlightName, highlight);
}

function pointInRange(range: Range, event: MouseEvent) {
  return Array.from(range.getClientRects()).some(
    (rect) =>
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom,
  );
}

function clickedMultipleTrigger(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !target.closest('.reader-page, .completion-card')) {
    return false;
  }
  if (
    event.detail !== 1 ||
    event.defaultPrevented ||
    window.getSelection()?.isCollapsed === false
  ) {
    return false;
  }
  if (
    target.closest(`a, button, label, ${editable}, .feedback, .storage-warning, .completion-art`) ||
    (target.closest('.problem-question') && !target.closest('.problem-heading'))
  ) {
    return false;
  }

  const inTitle = Boolean(target.closest('.paper-title h1'));
  const range = document.createRange();
  for (const child of target.childNodes) {
    if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
    if (inTitle) {
      range.selectNodeContents(child);
      if (pointInRange(range, event)) return true;
      continue;
    }
    for (const { start, end, multiple } of numberRuns(child.textContent)) {
      if (!multiple) continue;
      range.setStart(child, start);
      range.setEnd(child, end);
      if (pointInRange(range, event)) return true;
    }
  }
  return false;
}

export function useMultipleVisibility() {
  useEffect(() => {
    if (!('highlights' in CSS) || typeof Highlight === 'undefined') return;
    const root = document.documentElement;
    let pendingReveal: Animation | undefined;
    let pendingClick: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (root.hasAttribute('data-multiples-active')) refreshHiddenMultiples();
    };
    const clear = () => {
      root.removeAttribute('data-multiples-active');
      CSS.highlights.delete(highlightName);
    };
    const toggle = () => {
      pendingReveal = undefined;
      if (root.toggleAttribute('data-hide-multiples')) {
        root.setAttribute('data-multiples-active', '');
        refresh();
        return;
      }
      const fade = root
        .getAnimations()
        .find(
          (animation) =>
            'transitionProperty' in animation &&
            animation.transitionProperty === '--pqr-multiple-ink',
        );
      if (!fade) {
        clear();
        return;
      }
      pendingReveal = fade;
      const finish = () => {
        if (pendingReveal === fade) {
          pendingReveal = undefined;
          clear();
        }
      };
      void fade.finished.then(finish, finish);
    };
    const cancelPendingClick = () => {
      clearTimeout(pendingClick);
      pendingClick = undefined;
    };
    const onClick = (event: MouseEvent) => {
      if (event.detail > 1) {
        cancelPendingClick();
        return;
      }
      if (!clickedMultipleTrigger(event)) return;
      cancelPendingClick();
      pendingClick = setTimeout(() => {
        pendingClick = undefined;
        if (window.getSelection()?.isCollapsed === false) return;
        toggle();
      }, clickDelayMs);
    };
    const onDoubleClick = () => {
      cancelPendingClick();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat ||
        event.code !== 'Digit3'
      )
        return;
      if (event.target instanceof HTMLElement && event.target.closest(editable)) return;
      event.preventDefault();
      cancelPendingClick();
      toggle();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('dblclick', onDoubleClick);
    document.addEventListener('keydown', onKeyDown);
    // Print pagination can move puzzle text to new pages before capture.
    window.addEventListener('beforeprint', refresh);
    const observer = new MutationObserver(refresh);
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ['data-question-hidden'],
    });
    return () => {
      pendingReveal = undefined;
      cancelPendingClick();
      document.removeEventListener('click', onClick);
      document.removeEventListener('dblclick', onDoubleClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeprint', refresh);
      observer.disconnect();
      root.removeAttribute('data-hide-multiples');
      clear();
    };
  }, []);
}
