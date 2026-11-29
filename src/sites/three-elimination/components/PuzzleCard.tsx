import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { PuzzleCard as AnswerCard, type AnswerResult } from '../../../components/PuzzleCard';
import type { QuizCardProps } from '../../../hooks/useQuiz';
import type { ThreeEliminationPuzzle } from '../types';
import { getAuthors } from '../site';
import { AuthorNames } from './AuthorNames';
import { NumberText } from './NumberText';
import { Question } from './Question';
import { VerdictFeedback } from './VerdictFeedback';
import { numberRuns } from './numberRuns';

export function PuzzleCard({
  puzzle,
  index,
  solved,
  hidden,
  onSolve,
  onFeedbackPresented,
}: QuizCardProps<ThreeEliminationPuzzle> & {
  onFeedbackPresented: (id: number, target: HTMLElement) => void;
}) {
  const card = useRef<HTMLElement>(null);
  const animation = useRef<Animation | undefined>(undefined);
  const attemptNumber = useRef(0);
  const [attempt, setAttempt] = useState<{ result: AnswerResult; number: number } | null>(null);
  const [originalOpen, setOriginalOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [correctAttempt, setCorrectAttempt] = useState(0);
  const explanation = puzzle.explanation;
  const canToggleOriginal =
    solved &&
    Boolean(puzzle.originalQuestion || puzzle.originalBoard || puzzle.originalRebus || explanation);
  const showOriginal = canToggleOriginal && originalOpen;
  useEffect(() => () => animation.current?.cancel(), []);
  const dismissFeedback = useCallback((number: number) => {
    if (attemptNumber.current === number) setFeedbackVisible(false);
  }, []);

  useLayoutEffect(() => {
    if (!solved || !correctAttempt) return;
    let cancelled = false;
    let paintedFrame = 0;
    let finishedFrame = 0;
    const present = async () => {
      while (!cancelled) {
        const pending = Array.from(
          card.current?.querySelectorAll<HTMLElement>(
            '.motion-panel, .answer-form, .question-change, .question-restored-board, .question-restored-cell',
          ) ?? [],
        )
          .flatMap((element) => element.getAnimations())
          .filter((item) => item.playState === 'running' || item.pending);
        if (!pending.length) break;
        await Promise.allSettled(pending.map((item) => item.finished));
      }
      if (cancelled) return;
      finishedFrame = requestAnimationFrame(() => {
        const target =
          card.current?.querySelector<HTMLElement>('.proof-reveal:not([hidden]) .proof-heading') ??
          card.current?.querySelector<HTMLElement>('.feedback');
        if (target) onFeedbackPresented(puzzle.id, target);
      });
    };
    const layoutFrame = requestAnimationFrame(() => {
      paintedFrame = requestAnimationFrame(() => {
        void present();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(layoutFrame);
      cancelAnimationFrame(paintedFrame);
      cancelAnimationFrame(finishedFrame);
    };
  }, [solved, correctAttempt, puzzle.id, onFeedbackPresented]);

  function onAttempt(result: AnswerResult) {
    setAttempt({ result, number: ++attemptNumber.current });
    setFeedbackVisible(true);
    if (result === 'correct') {
      setCorrectAttempt(attemptNumber.current);
      setOriginalOpen(true);
      setEditing(false);
    }
    card.current?.querySelector('input')?.focus({ preventScroll: true });
    animation.current?.cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (result === 'correct') {
      animation.current = card.current
        ?.querySelector('form')
        ?.animate([{ backgroundColor: '#e8f1e9' }, { backgroundColor: 'transparent' }], {
          duration: 300,
          easing: 'ease-out',
        });
    } else if (result === 'incorrect') {
      animation.current = card.current
        ?.querySelector('input')
        ?.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-2px)' },
            { transform: 'translateX(2px)' },
            { transform: 'translateX(-1px)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 200, easing: 'ease-out' },
        );
    }
  }

  return (
    <AnswerCard
      id={puzzle.id}
      answers={puzzle.answers}
      solved={solved}
      onSolve={onSolve}
      onAttempt={onAttempt}
      preserveCorrectValue
    >
      {(answer) => {
        const result = answer.error ?? (attempt?.result === 'correct' ? 'correct' : null);
        const feedback = !feedbackVisible
          ? ''
          : result === 'incorrect'
            ? '解答错误，请重试'
            : result === 'empty'
              ? '请输入解答'
              : result === 'correct'
                ? '解答正确'
                : '';
        const feedbackType = result ?? (solved && !editing ? 'correct' : undefined);
        const answerText = String(answer.inputProps.value ?? '');
        const hasMultiple = numberRuns(answerText).some(({ multiple }) => multiple);
        return (
          <Collapsible.Root
            render={<article />}
            ref={(element) => {
              card.current = element;
            }}
            open={showOriginal}
            className={`problem${solved ? ' solved' : ''}`}
            hidden={hidden}
            data-puzzle-id={puzzle.id}
            data-feedback={feedbackType}
            aria-labelledby={`problem-${puzzle.id}`}
          >
            <div
              className="problem-question"
              id={`question-${puzzle.id}`}
              data-proof-toggle={canToggleOriginal ? '' : undefined}
              onClick={
                canToggleOriginal
                  ? (event) => {
                      if (event.target instanceof Element && event.target.closest('button')) return;
                      if (window.getSelection()?.isCollapsed === false) return;
                      const trigger =
                        event.currentTarget.querySelector<HTMLButtonElement>(
                          '.question-proof-toggle',
                        );
                      trigger?.click();
                    }
                  : undefined
              }
            >
              <Question
                puzzle={puzzle}
                original={showOriginal}
                heading={
                  <h3 className="problem-heading" id={`problem-${puzzle.id}`}>
                    <span className="problem-number">
                      {canToggleOriginal ? (
                        <button
                          type="button"
                          className="question-proof-toggle"
                          aria-expanded={showOriginal}
                          aria-controls={`question-${puzzle.id}${explanation ? ` proof-${puzzle.id}` : ''}`}
                          title={showOriginal ? '切回三消题面' : '还原原题'}
                          onClick={(event) => {
                            event.currentTarget.focus({ preventScroll: true });
                            setOriginalOpen((open) => !open);
                          }}
                        >
                          题 {index + 1}.
                        </button>
                      ) : (
                        <>题 {index + 1}.</>
                      )}
                    </span>
                    <span className="problem-attribution">
                      （
                      <AuthorNames
                        authors={getAuthors(puzzle)}
                        suffix={
                          <>
                            {puzzle.difficulty !== undefined && (
                              <>
                                ，<span className="number-run">{puzzle.difficulty}分</span>
                              </>
                            )}
                            ）
                          </>
                        }
                      />
                    </span>
                  </h3>
                }
              />
            </div>
            {puzzle.source && <p className="source-note">{puzzle.source}</p>}
            <form className="answer-form solution" onSubmit={answer.onSubmit}>
              <label className="solution-label" htmlFor={`answer-${puzzle.id}`}>
                <span aria-hidden="true">解.</span>
                <span className="sr-only">第 {index + 1} 题的解答</span>
              </label>
              <div className="answer-field" data-mask-answer={hasMultiple ? '' : undefined}>
                <input
                  {...answer.inputProps}
                  ref={answer.inputRef}
                  id={`answer-${puzzle.id}`}
                  type="text"
                  placeholder="输入解答"
                  onChange={(event) => {
                    setAttempt(null);
                    setFeedbackVisible(false);
                    setEditing(true);
                    animation.current?.cancel();
                    answer.inputProps.onChange?.(event);
                  }}
                  autoComplete="off"
                  maxLength={100}
                  aria-invalid={Boolean(answer.error)}
                  aria-describedby={`feedback-${puzzle.id}${solved ? ` reference-${puzzle.id}` : ''}`}
                />
                {hasMultiple && (
                  <span className="answer-reading-value" aria-hidden="true">
                    {answerText}
                  </span>
                )}
              </div>
              <button type="submit" className="submit">
                核对
              </button>
            </form>
            <VerdictFeedback
              id={puzzle.id}
              message={feedback}
              result={feedbackType}
              attempt={attempt?.number ?? 0}
              onDismiss={dismissFeedback}
            />
            {solved && (
              <>
                <span className="sr-only" id={`reference-${puzzle.id}`}>
                  参考解：{answer.referenceAnswer}
                </span>
              </>
            )}
            {solved && explanation && (
              <Collapsible.Panel
                className="motion-panel proof-reveal"
                id={`proof-${puzzle.id}`}
                keepMounted
              >
                <section className="proof" aria-labelledby={`proof-title-${puzzle.id}`}>
                  <div className="proof-heading">
                    <h4 id={`proof-title-${puzzle.id}`}>解析.</h4>
                  </div>
                  <div className="proof-body">
                    <div className="proof-content">
                      <p className="explanation">
                        <NumberText>{explanation}</NumberText>
                      </p>
                      <span className="qed" aria-label="证毕">
                        □
                      </span>
                    </div>
                  </div>
                </section>
              </Collapsible.Panel>
            )}
          </Collapsible.Root>
        );
      }}
    </AnswerCard>
  );
}
