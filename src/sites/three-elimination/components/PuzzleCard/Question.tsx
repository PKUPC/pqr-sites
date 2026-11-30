import type { ReactNode } from 'react';
import type { ThreeEliminationPuzzle } from '../../types';
import { NumberText } from '../Multiples';

export function Question({
  puzzle,
  original,
  heading,
  onToggle,
}: {
  puzzle: ThreeEliminationPuzzle;
  original: boolean;
  heading: ReactNode;
  onToggle?: () => void;
}) {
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
          {puzzle.questionParts.map(({ runs, originalOnly }, index) => {
            if (originalOnly === undefined) return <NumberText key={index} parts={runs} />;
            const concealed = originalOnly !== original;
            return (
              <span
                key={index}
                className="question-change"
                data-question-hidden={concealed ? '' : undefined}
                aria-hidden={concealed || undefined}
              >
                <NumberText parts={runs} />
              </span>
            );
          })}
        </p>
      </div>
      {puzzle.board && (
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
                {puzzle.board.map((row, index) => (
                  <div key={index}>
                    <NumberText parts={row} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {puzzle.rebus && (
        <table
          className="rebus-board"
          aria-label={original ? '完整字谜' : '题目字谜'}
          {...toggleProps}
        >
          <tbody>
            {puzzle.rebus.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, columnIndex) => {
                  const parts = original ? (cell.original ?? cell.masked) : cell.masked;
                  return (
                    <td
                      key={columnIndex}
                      className={original && cell.original ? 'question-restored-cell' : undefined}
                    >
                      {parts.length ? (
                        <NumberText parts={parts} />
                      ) : (
                        <span className="sr-only">空白</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
