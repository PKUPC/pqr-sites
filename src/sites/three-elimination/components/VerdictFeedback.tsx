import { Collapsible } from '@base-ui/react/collapsible';
import { useLayoutEffect, useRef } from 'react';
import type { AnswerResult } from '../../../components/PuzzleCard';

export function VerdictFeedback({
  id,
  message,
  result,
  attempt,
  onDismiss,
}: {
  id: number;
  message: string;
  result: AnswerResult | undefined;
  attempt: number;
  onDismiss: (attempt: number) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef({ message, result, attempt });
  useLayoutEffect(() => {
    if (message) previous.current = { message, result, attempt };
  }, [message, result, attempt]);
  useLayoutEffect(() => {
    if (!message) return;
    let cancelled = false;
    let paintedFrame = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const schedule = async () => {
      while (!cancelled) {
        const active =
          panel.current
            ?.getAnimations({ subtree: true })
            .filter((animation) => animation.playState === 'running' || animation.pending) ?? [];
        if (!active.length) break;
        await Promise.allSettled(active.map((animation) => animation.finished));
      }
      if (!cancelled) timeout = setTimeout(() => onDismiss(attempt), 2000);
    };
    const layoutFrame = requestAnimationFrame(() => {
      paintedFrame = requestAnimationFrame(() => {
        void schedule();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(layoutFrame);
      cancelAnimationFrame(paintedFrame);
      clearTimeout(timeout);
    };
  }, [message, attempt, onDismiss]);
  const content = message ? { message, result, attempt } : previous.current;
  return (
    <Collapsible.Root
      open={Boolean(message)}
      className="feedback"
      id={`feedback-${id}`}
      role="status"
      aria-atomic="true"
    >
      <Collapsible.Panel ref={panel} className="motion-panel feedback-panel">
        <div className="feedback-padding">
          <div
            className="feedback-message"
            data-verdict={content.result}
            data-fresh={content.attempt > 0 ? '' : undefined}
          >
            <span className="feedback-copy" key={content.attempt}>
              <span className="feedback-icon" aria-hidden="true">
                {content.result === 'correct' ? '✓' : content.result === 'incorrect' ? '×' : '!'}
              </span>
              <strong className="feedback-title">{content.message}</strong>
            </span>
          </div>
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
