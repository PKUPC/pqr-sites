import { useCallback, useEffect, useRef, useState } from 'react';
import { completionSeenKey } from '../../../../lib/progress';
import { site } from '../../site';

type Milestone = 'main' | 'all';

interface PendingCompletion {
  milestone: Milestone;
  questionId?: number;
  input?: HTMLInputElement | null;
  target?: HTMLElement | null;
}

const seenKeys = {
  main: `pqr:${site.id}:main-completion-seen:v1`,
  all: completionSeenKey(site.id),
};

function readSeenMilestones() {
  try {
    const all = localStorage.getItem(seenKeys.all) === '1';
    return { main: all || localStorage.getItem(seenKeys.main) === '1', all };
  } catch {
    return { main: false, all: false };
  }
}

export function useCompletionMilestones({
  preview,
  mainComplete,
  allComplete,
}: {
  preview: boolean;
  mainComplete: boolean;
  allComplete: boolean;
}) {
  const [seen, setSeen] = useState(readSeenMilestones);
  const [dialog, setDialog] = useState<{ open: boolean; milestone: Milestone }>({
    open: preview,
    milestone: preview ? 'all' : 'main',
  });
  const [pending, setPending] = useState<PendingCompletion[]>(() => {
    if (preview) return [];
    if (allComplete) return seen.all ? [] : [{ milestone: 'all', target: null }];
    return mainComplete && !seen.main ? [{ milestone: 'main', target: null }] : [];
  });
  const focusTarget = useRef<HTMLElement | null>(null);

  const show = useCallback(
    (milestone: Milestone, focus: HTMLElement | null) => {
      focusTarget.current = focus;
      setDialog({ open: true, milestone });
      setPending((waiting) => waiting.filter((entry) => entry.milestone !== milestone));
      if (preview || seen[milestone]) return;

      setSeen((previous) => ({ main: true, all: previous.all || milestone === 'all' }));
      try {
        localStorage.setItem(seenKeys[milestone], '1');
      } catch {
        // Keep the in-memory record if the browser cannot persist it.
      }
    },
    [preview, seen],
  );

  const next = pending[0];
  useEffect(() => {
    if (dialog.open || !next || next.target === undefined) return;
    next.target?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => show(next.milestone, next.input ?? null), 600);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [dialog.open, next, show]);

  function queue(
    id: number,
    input: HTMLInputElement | null,
    finishesMain: boolean,
    finishesAll: boolean,
  ) {
    const milestone = finishesAll ? 'all' : finishesMain ? 'main' : null;
    if (preview || !milestone || seen[milestone]) return;
    setPending((waiting) => [...waiting, { milestone, questionId: id, input }]);
  }

  const onFeedbackPresented = useCallback((id: number, target: HTMLElement) => {
    setPending((waiting) => {
      if (!waiting.some((entry) => entry.questionId === id && entry.target === undefined)) {
        return waiting;
      }
      return waiting.map((entry) =>
        entry.questionId === id && entry.target === undefined ? { ...entry, target } : entry,
      );
    });
  }, []);

  return {
    ...dialog,
    focusTarget,
    queue,
    onFeedbackPresented,
    reopen: (trigger: HTMLElement) =>
      show(next?.milestone ?? (allComplete ? 'all' : 'main'), trigger),
    dismiss: () => setDialog((current) => ({ ...current, open: false })),
  };
}
