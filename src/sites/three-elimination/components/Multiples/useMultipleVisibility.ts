import { useLayoutEffect, useRef } from 'react';

const editable = 'input, select, textarea, [contenteditable]';
const clickDelayMs = 220;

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

  const trigger = target.closest('[data-multiple], .paper-title h1');
  if (!trigger) return false;
  const range = document.createRange();
  range.selectNodeContents(trigger);
  return pointInRange(range, event);
}

export function useMultipleVisibility() {
  const hidden = useRef(false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const inkTransition = () =>
      root
        .getAnimations()
        .find(
          (animation) =>
            'transitionProperty' in animation &&
            animation.transitionProperty === '--pqr-multiple-ink',
        );
    if (hidden.current) {
      root.setAttribute('data-hide-multiples', '');
      root.setAttribute('data-multiples-active', '');
      // Restore the hidden state before paint. Only a user toggle should fade.
      inkTransition()?.finish();
    }
    let pendingReveal: Animation | undefined;
    let pendingClick: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      root.removeAttribute('data-multiples-active');
    };
    const toggle = () => {
      pendingReveal = undefined;
      if (root.toggleAttribute('data-hide-multiples')) {
        root.setAttribute('data-multiples-active', '');
        return;
      }
      const fade = inkTransition();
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
    return () => {
      pendingReveal = undefined;
      cancelPendingClick();
      document.removeEventListener('click', onClick);
      document.removeEventListener('dblclick', onDoubleClick);
      document.removeEventListener('keydown', onKeyDown);
      hidden.current = root.hasAttribute('data-hide-multiples');
      root.removeAttribute('data-hide-multiples');
      clear();
    };
  }, []);
}
