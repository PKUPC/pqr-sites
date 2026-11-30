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
          {puzzle.question.map((part, index) => {
            if (typeof part === 'string' || !('hidden' in part || 'masked' in part))
              return <NumberText key={index} parts={part} />;
            const concealed = 'hidden' in part !== original;
            return (
              <span
                key={index}
                className="question-change"
                data-question-hidden={concealed ? '' : undefined}
                aria-hidden={concealed || undefined}
              >
                <NumberText parts={'hidden' in part ? part.hidden : part.masked} />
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
                {puzzle.originalBoard.map((row, index) => (
                  <div key={index}>
                    <span className="number-run" data-multiple="">
                      {row}
                    </span>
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
                  const hidden = !Array.isArray(cell);
                  const parts = hidden ? (original ? cell.hidden : []) : cell;
                  return (
                    <td
                      key={columnIndex}
                      className={original && hidden ? 'question-restored-cell' : undefined}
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
