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
            <td>
              {progress.main.score} / {progress.main.total}
            </td>
            <td>
              {progress.dlc.score} / {progress.dlc.total}
            </td>
          </tr>
        </tbody>
      </table>
    );
  }
  return (
    <>
      正篇 {progress.main.score}/{progress.main.total} · DLC {progress.dlc.score}/
      {progress.dlc.total}
    </>
  );
}
