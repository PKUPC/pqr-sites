// Track only panels the reader actually scrolled, without measuring every quiz card.
export function trackReadingPosition() {
  const panels = new Set<HTMLElement>();
  function onScroll({ target }: Event) {
    if (!(target instanceof HTMLElement) || panels.has(target)) return;
    for (const panel of panels) {
      if (!panel.isConnected) panels.delete(panel);
    }
    panels.add(target);
  }

  document.addEventListener('scroll', onScroll, true);
  return {
    capture() {
      const focus = document.activeElement;
      const url = location.href;
      const { scrollX, scrollY } = window;
      const offsets = Array.from(panels, (panel) => ({
        panel,
        x: panel.scrollLeft,
        y: panel.scrollTop,
      }));

      return () => {
        if (location.href !== url) return;
        for (const { panel, x, y } of offsets) {
          if (panel.isConnected) panel.scrollTo({ left: x, top: y, behavior: 'instant' });
        }
        window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
        if (focus instanceof HTMLElement && focus.isConnected) focus.focus({ preventScroll: true });
      };
    },
    dispose() {
      document.removeEventListener('scroll', onScroll, true);
    },
  };
}
