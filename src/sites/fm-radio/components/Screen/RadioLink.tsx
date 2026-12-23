import type { AnswerResult } from '../../../../components/PuzzleCard';
import { Icon } from '../Icon';
import { Reception } from './Letter';

const replies = {
  busy: '电台核对中',
  empty: '请输入答案。',
  incorrect: '解码失败',
  correct: '解码成功',
};

// Keep one live region above the waveform for the entire exchange.
type LinkProps = {
  result: AnswerResult | null;
  busy: boolean;
  used: number | null;
  total: number;
};
export function RadioLink({ busy, result, used, total }: LinkProps) {
  const status = busy ? 'busy' : result;
  const correct = status === 'correct';
  return (
    <div role="status" aria-atomic="true">
      {status && (
        <div className={busy ? 'reply row transmitting' : 'reply row'} key={status}>
          {busy && <Icon name="wave" />}
          <span className="verdict row">
            {result && result !== 'empty' && <Icon name={correct ? 'check' : 'close'} />}
            {replies[status]}
          </span>
          {correct && used !== null && <Reception used={used} total={total} inline />}
        </div>
      )}
    </div>
  );
}
