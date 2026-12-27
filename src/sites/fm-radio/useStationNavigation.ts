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
  const focusOnChange = useRef(false);
  const stationsInView = useMemo(
    () => selectStations(channels, current, filter),
    [channels, current, filter],
  );
  const { currentChannel } = stationsInView;

  function select(id: number) {
    if (id === current) return;
    onLeave(current);
    setCurrent(id);
  }

  const onHashChange = useEffectEvent((event?: HashChangeEvent) => {
    const id = selectedId();
    // A hidden tab was not listening. Leave its filters intact if the URL still matches.
    if (!event && id === current) return;
    setFilter(allStations);
    select(id);
  });

  useEffect(() => {
    onHashChange();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function focusReceiver() {
    const panel = receiver.current;
    if (!panel) return;
    panel.querySelector<HTMLButtonElement>('.knob')?.focus({ preventScroll: true });
    const bounds = panel.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight)
      panel.scrollIntoView({ block: 'start' });
  }
  useLayoutEffect(() => {
    if (focusOnChange.current) focusReceiver();
    focusOnChange.current = false;
  }, [current]);

  function tune(id: number, focus = true) {
    if (id === current) {
      if (focus) focusReceiver();
      return;
    }
    focusOnChange.current = focus;
    select(id);
    history.replaceState(null, '', '#ch-' + id);
  }
  function changeFilter(author: string, unsolved: boolean) {
    const filtered = selectStations(channels, current, { author, unsolved });
    setFilter({ author, unsolved: filtered.onlyUnsolved });
    if (author !== filter.author) {
      tune(filtered.firstMatch, filtered.singleMatch);
    } else if (filtered.nextUnsolved !== undefined) {
      tune(filtered.nextUnsolved);
    }
  }

  return {
    receiver,
    selection: {
      currentChannel,
      hasUnsolved: stationsInView.hasUnsolved,
      onlyUnsolved: stationsInView.onlyUnsolved,
      visible: stationsInView.visible,
      author: filter.author,
      changeFilter,
      onPick: (id: number) => tune(id),
    },
  };
}

export type StationSelection = ReturnType<typeof useStationNavigation>['selection'];
