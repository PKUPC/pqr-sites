import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface PuzzleItem {
  id: number;
  hidden: boolean;
  content: ReactNode;
}

type Hosts = Map<number, HTMLDivElement>;

export function PuzzlePage({
  ids,
  hosts,
  first,
  labelledBy = 'puzzle-title',
}: {
  ids: number[];
  hosts: Hosts;
  first?: boolean;
  labelledBy?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = container.current!;
    const included = new Set(ids.map((id) => hosts.get(id)!));
    for (const child of Array.from(element.children)) {
      if (!included.has(child as HTMLDivElement)) child.remove();
    }
    ids.forEach((id, index) => {
      const host = hosts.get(id)!;
      if (element.children[index] !== host)
        element.insertBefore(host, element.children[index] ?? null);
    });
  }, [ids, hosts]);
  return (
    <div
      ref={container}
      id={first ? 'puzzles' : undefined}
      className="page-problems"
      tabIndex={first ? -1 : undefined}
      aria-labelledby={labelledBy}
    />
  );
}

const outerHeight = (element: HTMLElement | null) => {
  if (!element) return 0;
  const style = getComputedStyle(element);
  return element.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
};

// Stable portal hosts keep each answer and proof mounted when its page changes.
export function usePuzzlePagination({
  items,
  root,
  labelledBy,
}: {
  items: PuzzleItem[];
  root: RefObject<HTMLElement | null>;
  labelledBy: string;
}) {
  const [hosts] = useState<Hosts>(
    () =>
      new Map(
        items.map(({ id }) => {
          const host = document.createElement('div');
          host.className = 'question-host';
          return [id, host];
        }),
      ),
  );
  const visibleKey = items
    .filter((item) => !item.hidden)
    .map((item) => item.id)
    .join(',');
  const visibleIds = useMemo(
    () => (visibleKey ? visibleKey.split(',').map(Number) : []),
    [visibleKey],
  );
  const [groups, setGroups] = useState(() => [visibleIds]);
  const groupKey = useRef(groups.map((group) => group.join(',')).join('|'));
  const previousVisibleIds = useRef(visibleIds);
  const restore = useRef<{
    element: HTMLElement;
    top: number;
    start: number | null;
    end: number | null;
  } | null>(null);

  useLayoutEffect(() => {
    const firstContainer = root.current?.querySelector<HTMLElement>(
      `.page-problems[aria-labelledby="${labelledBy}"]`,
    );
    const sheet = firstContainer?.closest<HTMLElement>('.reader-question-page');
    if (!sheet || !firstContainer) return;
    let active = true;
    let lastWidth = -1;
    const measure = () => {
      if (!active) return;
      for (const id of visibleIds) {
        const host = hosts.get(id)!;
        if (!host.isConnected) firstContainer.append(host);
      }
      const style = getComputedStyle(sheet);
      const capacity =
        parseFloat(style.getPropertyValue('--page-pack-height')) -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom) -
        outerHeight(sheet.querySelector('.running-head')) -
        4;
      const headingHeight = outerHeight(sheet.querySelector('.question-page-heading'));
      const packed: number[][] = [[]];
      let used = headingHeight;
      visibleIds.forEach((id) => {
        const card = hosts.get(id)!.querySelector<HTMLElement>('.problem')!;
        const cardStyle = getComputedStyle(card);
        const height =
          outerHeight(card.querySelector('.problem-question')) +
          outerHeight(card.querySelector('.answer-form')) +
          outerHeight(card.querySelector('.source-note')) +
          parseFloat(cardStyle.marginTop) +
          parseFloat(cardStyle.marginBottom);
        if (packed[packed.length - 1].length && used + height > capacity) {
          packed.push([]);
          used = 0;
        }
        packed[packed.length - 1].push(id);
        used += height;
      });
      const nextKey = packed.map((group) => group.join(',')).join('|');
      if (nextKey === groupKey.current) return;
      const focused = document.activeElement;
      if (
        focused instanceof HTMLElement &&
        focused.closest('.page-problems')?.getAttribute('aria-labelledby') === labelledBy
      ) {
        restore.current = {
          element: focused,
          top: focused.getBoundingClientRect().top,
          start: focused instanceof HTMLInputElement ? focused.selectionStart : null,
          end: focused instanceof HTMLInputElement ? focused.selectionEnd : null,
        };
      }
      groupKey.current = nextKey;
      setGroups(packed);
    };
    measure();
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === lastWidth) return;
      lastWidth = entry.contentRect.width;
      measure();
    });
    observer.observe(sheet);
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [visibleIds, hosts, root, labelledBy]);

  useLayoutEffect(() => {
    const saved = restore.current;
    restore.current = null;
    if (!saved?.element.isConnected) return;
    saved.element.focus({ preventScroll: true });
    if (saved.element instanceof HTMLInputElement && saved.start !== null && saved.end !== null) {
      saved.element.setSelectionRange(saved.start, saved.end);
    }
    const viewport = root.current?.closest('.reader-viewport');
    if (viewport) viewport.scrollTop += saved.element.getBoundingClientRect().top - saved.top;
  }, [groups, root]);

  useLayoutEffect(() => {
    if (previousVisibleIds.current === visibleIds) return;
    previousVisibleIds.current = visibleIds;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animations: Animation[] = [];
    const frame = requestAnimationFrame(() => {
      for (const id of visibleIds) {
        const host = hosts.get(id);
        if (!host?.isConnected || host.contains(document.activeElement)) continue;
        animations.push(
          host.animate(
            [
              { opacity: 0.55, transform: 'translateY(5px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 200, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' },
          ),
        );
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      animations.forEach((animation) => animation.cancel());
    };
  }, [visibleIds, hosts]);

  return {
    groups,
    hosts,
    portals: items.map((item) => createPortal(item.content, hosts.get(item.id)!, item.id)),
  };
}
