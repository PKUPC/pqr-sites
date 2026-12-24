import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { stationIds } from './data';
import type { RadioReport } from './reception';
import { allStations, selectStations } from './selection';

function selectedId() {
  const id = Number(location.hash.match(/^#ch-(\d+)$/)?.[1]);
  return stationIds.includes(id) ? id : stationIds[0];
}

export function useStationNavigation(
  channels: RadioReport['channels'],
  onLeave: (id: number) => void,
) {
  const [current, setCurrent] = useState(selectedId);
  const [filter, setFilter] = useState(allStations);
  const receiver = useRef<HTMLElement>(null);
  const positionFocus = useRef<'previous' | 'next' | 'tuner' | null>(null);
  const stationsInView = useMemo(
    () => selectStations(channels, current, filter),
    [channels, current, filter],
  );
  const { currentChannel, adjacent } = stationsInView;

  function select(id: number) {
    if (id === current) return;
    onLeave(current);
    setCurrent(id);
  }

  const onHashChange = useEffectEvent(() => {
    setFilter(allStations);
    select(selectedId());
  });

  useEffect(() => {
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function focusReceiver(target: typeof positionFocus.current) {
    const panel = receiver.current;
    if (!target || !panel) return;
    const knob = panel.querySelector<HTMLButtonElement>('.knob');
    const keys = panel.querySelectorAll<HTMLButtonElement>('.skip button');
    const key = target === 'tuner' ? knob : keys[target === 'next' ? 1 : 0];
    (key?.disabled ? knob : key)?.focus({ preventScroll: true });
    if (target !== 'tuner') return;
    const bounds = panel.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight)
      panel.scrollIntoView({ block: 'start' });
  }
  useLayoutEffect(() => {
    focusReceiver(positionFocus.current);
    positionFocus.current = null;
  }, [current]);

  function tune(id: number, focus: typeof positionFocus.current = null) {
    if (id === current) return focusReceiver(focus);
    positionFocus.current = focus;
    select(id);
    history.replaceState(null, '', '#ch-' + id);
  }
  function step(delta: number) {
    tune(adjacent(delta), delta === 1 ? 'next' : 'previous');
  }
  function changeFilter(author: string, unsolved: boolean) {
    const next = selectStations(channels, current, { author, unsolved });
    setFilter({ author, unsolved: next.onlyUnsolved });
    if (author !== filter.author) {
      tune(next.firstMatch, next.singleMatch ? 'tuner' : null);
    } else if (next.onlyUnsolved && currentChannel.solved) {
      tune(next.adjacent(1), 'tuner');
    }
  }

  return {
    receiver,
    onStep: adjacent(1) === current ? undefined : step,
    selection: {
      currentChannel,
      hasUnsolved: stationsInView.hasUnsolved,
      onlyUnsolved: stationsInView.onlyUnsolved,
      visible: stationsInView.visible,
      author: filter.author,
      changeFilter,
      onPick: (id: number) => tune(id, 'tuner'),
    },
  };
}

export type StationSelection = ReturnType<typeof useStationNavigation>['selection'];
