import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useProgress, type ProgressOptions } from '../../hooks/useProgress';
import { decodeProgress, progressKey } from '../../lib/progress';
import { mainIds, puzzles, stationIds } from './data';
import { initialReadings, receptionReport, storageId } from './reception';

export function useRadioProgress(options: ProgressOptions, positionMeter = false) {
  const preview = options.mode !== 'saved';
  const {
    solved,
    answers,
    solve,
    mergeProgress,
    warning: storageWarning,
  } = useProgress(storageId, puzzles, options);
  const [readings, setReadings] = useState(() =>
    initialReadings(puzzles, preview ? (positionMeter ? new Set<number>() : solved) : undefined),
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const warning = storageWarning || (saveFailed ? '有草稿或开格记录未保存，刷新后可能丢失。' : '');
  const [pending, setPending] = useState<number>();
  const report = useMemo(
    () => receptionReport(solved, readings, pending),
    [solved, readings, pending],
  );

  function solveStation(id: number, answer: string, used?: number | null) {
    if (used !== undefined) {
      setReadings((prev) => ({ ...prev, [id]: used }));
      setPending(id);
    }
    solve(id, answer);
  }

  function mergeStations(incoming: ReturnType<typeof decodeProgress>, added: typeof puzzles) {
    const incomingReadings = initialReadings(added);
    setReadings((prev) => ({ ...prev, ...incomingReadings }));
    mergeProgress(incoming);
  }

  return {
    answers,
    readings,
    report,
    warning,
    solveStation,
    sync: { preview, solved, mergeStations },
    onSaveFailure: () => setSaveFailed(true),
    finishReply: () => setPending(undefined),
  };
}

type ProgressSync = ReturnType<typeof useRadioProgress>['sync'];

// Synchronize completed stations, never another tab's dial position or draft.
export function useProgressSync(
  { preview, solved, mergeStations }: ProgressSync,
  receiveMilestones: (finishedMain: boolean, finishedAll: boolean) => void,
) {
  const receiveProgress = useEffectEvent(({ key, newValue: raw, storageArea }: StorageEvent) => {
    if (key !== progressKey(storageId) || !raw || storageArea !== localStorage) return;
    const incoming = decodeProgress(raw, stationIds);
    const added = puzzles.filter((p) => incoming.solved.has(p.id) && !solved.has(p.id));
    if (!added.length) return;
    const done = (id: number) => solved.has(id) || incoming.solved.has(id);
    receiveMilestones(added.some((p) => !p.dlc) && mainIds.every(done), stationIds.every(done));
    mergeStations(incoming, added);
  });

  useEffect(() => {
    if (preview) return;
    window.addEventListener('storage', receiveProgress);
    return () => window.removeEventListener('storage', receiveProgress);
  }, [preview]);
}
