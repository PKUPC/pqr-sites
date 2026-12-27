import { useEffect, useReducer, useState } from 'react';
import { useCompletion } from '../../../../components/Completion';
import { storageId } from '../../reception';
import type { CompletionMode } from '../../useRadioView';

const letterReadingMs = 600;

interface Milestones {
  mainComplete: boolean;
  complete: boolean;
  preview: boolean;
  mode: CompletionMode;
  awaitingLetter: boolean;
  paused: boolean;
}

export function useRadioCompletion({
  mainComplete,
  complete,
  preview,
  mode,
  awaitingLetter,
  paused,
}: Milestones) {
  // A restored save or preview may already be complete. Only new milestones wait.
  const stage = complete ? 'all' : mainComplete ? 'main' : null;
  const [ready, setReady] = useState(stage);
  // A reread can show the full letter immediately, without another printing phase.
  const [readingSession, restartReading] = useReducer((session: number) => session + 1, 0);
  const waiting = stage !== null && stage !== ready && !awaitingLetter && !paused;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setReady(stage), letterReadingMs);
    return () => clearTimeout(timer);
  }, [stage, waiting, readingSession]);

  const available = mode !== 'off' && !paused && stage !== null && stage === ready;
  const main = useCompletion({
    storageId: storageId + ':main',
    complete: available && !complete,
    preview,
  });
  const all = useCompletion({ storageId, complete: available && complete, preview });
  // Only the tab that solved the last station should automatically celebrate.
  // Other open tabs still offer manual replay once their scores are updated.
  function receiveMilestones(finishedMain: boolean, finishedAll: boolean) {
    if (finishedMain) main.onDismiss();
    if (finishedAll) all.onDismiss();
  }
  const active = complete ? all : main;
  return {
    ...active,
    open: active.open && (mode === 'auto' || active.manuallyOpened),
    available,
    receiveMilestones,
    onLetterVisible: waiting ? restartReading : undefined,
  };
}
