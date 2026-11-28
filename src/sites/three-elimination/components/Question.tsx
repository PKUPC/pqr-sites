import type { ReactNode } from 'react';
import type { ThreeEliminationPuzzle } from '../types';
import { NumberText } from './NumberText';

export function Question({
  puzzle,
  original = false,
  heading,
}: {
  puzzle: ThreeEliminationPuzzle;
  original?: boolean;
  heading?: ReactNode;
}) {
  const rebus = original ? puzzle.originalRebus : puzzle.rebus;
  return (
    <>
      <div className="question-prose">
        {heading}
        <p className="question-text">
          <NumberText>{(original ? puzzle.originalQuestion : puzzle.question) ?? ''}</NumberText>
        </p>
      </div>
      {original && puzzle.originalBoard && (
        <div className="number-lines" role="group" aria-label="完整盘面">
          {puzzle.originalBoard.map((row) => (
            <div key={row}>{row}</div>
          ))}
        </div>
      )}
      {rebus && (
        <table className="rebus-board" aria-label={original ? '完整字谜' : '题目字谜'}>
          <tbody>
            {rebus.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, columnIndex) => (
                  <td key={columnIndex}>{cell || <span className="sr-only">空白</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
