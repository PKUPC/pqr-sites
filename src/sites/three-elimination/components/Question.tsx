import { useMemo, type ReactNode } from 'react';
import type { ThreeEliminationPuzzle } from '../types';
import { NumberText } from './NumberText';
import { questionChanges } from './questionChanges';

export function Question({
  puzzle,
  original,
  heading,
  onToggle,
}: {
  puzzle: ThreeEliminationPuzzle;
  original: boolean;
  heading?: ReactNode;
  onToggle?: () => void;
}) {
  const parts = useMemo(
    () => questionChanges(puzzle.question, puzzle.originalQuestion ?? puzzle.question),
    [puzzle.question, puzzle.originalQuestion],
  );
  const rebus = original ? (puzzle.originalRebus ?? puzzle.rebus) : puzzle.rebus;
  const toggleProps = onToggle
    ? {
        'data-question-toggle': '',
        onClick: () => {
          if (window.getSelection()?.isCollapsed !== false) onToggle();
        },
      }
    : undefined;
  return (
    <>
      <div className="question-prose">
        {heading}
        <p className="question-text" {...toggleProps}>
          {parts.map(({ text, visibleIn }, index) => {
            if (visibleIn === 'both') return <NumberText key={index}>{text}</NumberText>;
            const concealed = (visibleIn === 'original') !== original;
            return (
              <span
                key={index}
                className="question-change"
                data-question-hidden={concealed ? '' : undefined}
                aria-hidden={concealed || undefined}
              >
                <NumberText>{text}</NumberText>
              </span>
            );
          })}
        </p>
      </div>
      {puzzle.originalBoard && (
        <div className="question-board-reveal" data-open={original ? '' : undefined}>
          <div
            className="question-board-clip"
            aria-hidden={original ? undefined : true}
            data-question-hidden={original ? undefined : ''}
          >
            {onToggle && (
              <div
                className="number-lines"
                role="group"
                aria-label="完整盘面"
                {...(original ? toggleProps : undefined)}
              >
                {puzzle.originalBoard.map((row) => (
                  <div key={row}>{row}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {rebus && (
        <table
          className="rebus-board"
          aria-label={original ? '完整字谜' : '题目字谜'}
          {...toggleProps}
        >
          <tbody>
            {rebus.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, columnIndex) => (
                  <td
                    key={columnIndex}
                    className={
                      original && cell !== puzzle.rebus?.[rowIndex]?.[columnIndex]
                        ? 'question-restored-cell'
                        : undefined
                    }
                  >
                    {cell || <span className="sr-only">空白</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
