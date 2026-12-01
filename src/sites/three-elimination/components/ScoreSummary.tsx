import { NumberValue } from './Multiples';
import type { QuizProgress } from '../types';

export function ScoreSummary({
  progress,
  variant = 'inline',
}: {
  progress: QuizProgress;
  variant?: 'inline' | 'table';
}) {
  if (variant === 'table') {
    return (
      <table className="score-table" aria-label="得分统计">
        <thead>
          <tr>
            <td />
            <th scope="col">正篇</th>
            <th scope="col">DLC</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">得分</th>
            {(['main', 'dlc'] as const).map((group) => {
              const { score, total } = progress[group];
              return (
                <td key={group}>
                  <NumberValue value={score} />
                  {' / '}
                  <NumberValue value={total} />
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    );
  }
  return (
    <>
      正篇 <NumberValue value={progress.main.score} />/<NumberValue value={progress.main.total} /> ·
      DLC <NumberValue value={progress.dlc.score} />/<NumberValue value={progress.dlc.total} />
    </>
  );
}
