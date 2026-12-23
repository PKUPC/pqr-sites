import { useRef, useState } from 'react';
import { Dialog } from '../../../../components/Dialog';
import { Icon, Logo } from '../Icon';
import { Dial } from '../Tuner';
import { SecretStation } from './SecretStation';

// Grouped characters connect to their positions in the original question.
const example = [
  { char: '五', from: 22, to: 22, step: 1 },
  { char: '五', from: 60, to: 98, step: 1 },
  { char: '加', from: 115, to: 60, step: 2 },
  { char: '等', from: 153, to: 136, step: 3 },
  { char: '于', from: 191, to: 174, step: 4 },
  { char: '几', from: 229, to: 212, step: 5 },
];

function Rules() {
  // Start with the full example. Tapping runs through the same five groups locally.
  const [level, setLevel] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const lit = target ?? level ?? 5;
  const revealed = example
    .filter((c) => c.step <= lit)
    .map((c) => c.char)
    .join('');
  return (
    <>
      <figure className="example" aria-label="放字示例">
        <figcaption className="sr-only">
          五加五等于几？「五」出现 2 次，「加」「等」「于」「几」各出现 1 次。
        </figcaption>
        <div className="example-map" aria-hidden="true">
          <span>次数×种数</span>
          <span>放字</span>
          <span>原题</span>
          <svg viewBox="0 0 284 162" textAnchor="middle" dominantBaseline="central">
            <g className="example-counts">
              <text x="41" y="18">
                2 × 1
              </text>
              <text x="172" y="18">
                1 × 4
              </text>
              <path opacity=".38" d="M5 37v-5h72v5 M98 37v-5h148v5" />
            </g>
            {example.map(({ char, step, from, to }) => (
              <g
                key={from}
                data-repeat={step === 1 || undefined}
                data-lit={step <= lit || undefined}
              >
                <text x={from} y="60">
                  {char}
                </text>
                <path opacity=".58" d={`M${from} 80 C${from} 102 ${to} 94 ${to} 116`} />
                <text x={to} y="140">
                  {char}
                </text>
              </g>
            ))}
            <text x="250" y="140">
              ？
            </text>
          </svg>
        </div>
        <span role="status" className="sr-only">
          已放出{revealed}
        </span>
        <div className="example-answer">
          <span>答案</span>
          <b>10</b>
          <button className="example-send row" aria-disabled={sent} onClick={() => setSent(true)}>
            <Icon name={sent ? 'check' : 'transmit'} size={18} />
            <span aria-live="polite">{sent ? '解码成功' : '发送'}</span>
          </button>
        </div>
      </figure>
      <div className="example-control row">
        <Dial
          demo
          disabled={false}
          step={level ?? 0}
          total={5}
          dialTarget={target}
          onPreview={setTarget}
          onTune={(value) => {
            setSent(false);
            setLevel(value);
          }}
        />
        <div>
          <p className="row">
            <Icon name="touch" />
            点旋钮/旋转调频
          </p>
          <p>{lit === 1 ? '两个「五」一起亮。' : '出现次数多的字先亮。'}</p>
          <p>猜到了就发答案，不用等字全亮。</p>
        </div>
      </div>
    </>
  );
}

interface RadioDialogProps {
  kind: 'rules' | 'secret' | null;
  onDismiss: () => void;
  returnFocus: () => HTMLElement | null;
}
export function RadioDialog({ kind, onDismiss, returnFocus }: RadioDialogProps) {
  const close = useRef<HTMLButtonElement>(null);
  const secret = kind === 'secret';
  return (
    <Dialog
      open={kind !== null}
      onDismiss={onDismiss}
      initialFocus={() => close.current}
      returnFocus={returnFocus}
      className={secret ? 'night-radio' : 'sheet'}
      backdropClassName="backdrop"
      viewportClassName="viewport"
    >
      <header className="row">
        {!secret && <Logo />}
        <Dialog.Title render={<h2 />}>{secret ? '零号电台' : '玩法说明'}</Dialog.Title>
        {secret && <span>FM 00.0</span>}
        <Dialog.Close aria-label="关闭" ref={close}>
          <Icon name="close" />
        </Dialog.Close>
      </header>
      {secret ? (
        <>
          <SecretStation />
          <Dialog.Close className="night-back">返回广播</Dialog.Close>
        </>
      ) : (
        <div className="sheet-body" tabIndex={0}>
          <Rules />
        </div>
      )}
    </Dialog>
  );
}
