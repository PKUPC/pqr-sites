import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { useTuningDrag } from './useTuningDrag';
import { Icon } from '../Icon';
import { pad } from '../../types';
import { beginDialMotion, dialArc as arc } from './dialMotion';

interface DialProps {
  level: number;
  total: number;
  target: number | null;
  onChange: (level: number) => void;
  onPreview: (target: number | null) => void;
  disabled?: boolean;
  demo?: boolean;
}
export function Dial(props: DialProps) {
  const { level, total, target, onChange, onPreview, disabled = false, demo } = props;
  const dial = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const divisions = total <= 12 ? 5 : total <= 24 ? 3 : 2;
  const indicated = target ?? level;
  const sweep = (arc * indicated) / total;
  const next = demo && level === total ? 1 : Math.min(total, level + 1);
  const stride = total <= 12 ? 2 : total <= 19 ? 3 : total <= 35 ? 5 : 10;

  function clear() {
    dial.current?.style.removeProperty('--drag-angle');
    dial.current?.removeAttribute('data-dragging');
    suppressClick.current = true;
    onPreview(null);
  }

  const { handlers } = useTuningDrag(
    disabled,
    (event) => {
      suppressClick.current = false;
      dial.current?.setAttribute('data-dragging', '');
      const box = event.currentTarget.getBoundingClientRect();
      return { start: level, update: beginDialMotion(event, box, level, total) };
    },
    (event, { start, update }, release) => {
      // Sample every intermediate angle even if the browser batches movement.
      for (const sample of event.nativeEvent.getCoalescedEvents?.() ?? []) update(sample);
      const pos = update(event);
      if (release) {
        clear();
        if (start === level) onChange(pos?.step ?? next);
      } else if (pos) {
        dial.current?.style.setProperty('--drag-angle', pos.angle + 'deg');
        onPreview(pos.step);
      }
    },
    clear,
  );

  function key(event: KeyboardEvent<HTMLButtonElement>) {
    const keys: Record<string, number> = {
      ArrowLeft: level - 1,
      ArrowDown: level - 1,
      ArrowRight: level + 1,
      ArrowUp: level + 1,
      Home: 0,
      End: total,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    onChange(Math.min(total, Math.max(0, keys[event.key])));
  }

  return (
    <div
      ref={dial}
      className="dial"
      style={{ '--angle': `var(--drag-angle, ${sweep}deg)` } as CSSProperties}
    >
      {!demo && (
        <svg className="scale" viewBox="-110 -110 220 220" aria-hidden="true">
          {Array.from({ length: total * divisions + 1 }, (_, tick) => {
            const angle = arc * (tick / (total * divisions) - 0.5);
            const transform = `rotate(${angle})`;
            if (tick % divisions)
              return (
                <path key={tick} className="minor-ticks" transform={transform} d="M0 -82.8v-2.7" />
              );
            const value = tick / divisions;
            const major = value === total || (value % stride === 0 && total - value >= total / 10);
            return (
              <g key={tick} transform={transform} className={value === indicated ? 'live' : ''}>
                <path d={major ? 'M0 -83v-6.5' : 'M0 -83v-4'} strokeWidth={major ? 2.5 : 1.25} />
                {major && (
                  <text y="-103" transform={`rotate(${-angle},0,-103)`}>
                    {value}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <button
        id={demo ? undefined : 'tuner'}
        type="button"
        disabled={disabled}
        className="knob"
        aria-label={demo ? '点旋钮/旋转调频' : `调谐，已解码 ${level} / ${total} 种字`}
        aria-describedby={demo ? undefined : 'knob-help'}
        {...handlers}
        onKeyDown={key}
        onClick={(e) => {
          if (next !== level && (!suppressClick.current || e.detail === 0)) onChange(next);
          suppressClick.current = false;
        }}
      >
        <span className="dial-rim" aria-hidden="true" />
        <span className="knob-face" aria-hidden="true" data-level={pad(indicated)}>
          <i style={{ transform: `rotate(calc(var(--angle) - ${arc / 2}deg))` }} />
        </span>
      </button>
    </div>
  );
}

export function Tuner({ showLookupTip, ...dial }: DialProps & { showLookupTip: boolean }) {
  return (
    <div className="tuning">
      <span className="engraved row" aria-hidden="true">
        TUNING
      </span>
      <Dial {...dial} />
      {showLookupTip && dial.target === null && (
        <span className="lookup-tip row" role="status">
          <Icon name="wave" size={16} />
          点波形查字
        </span>
      )}
      <span id="knob-help" className="sr-only">
        点按前进一格。中央左滑退一格，右滑进一格。外圈顺时针前进，逆时针回退。转到头后可直接反向。
        松手生效，按 Esc 取消。方向键微调，Home 回到频谱，End 解码全部。
      </span>
    </div>
  );
}
