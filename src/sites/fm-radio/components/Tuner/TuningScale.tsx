import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTuningDrag } from './useTuningDrag';
import { Graduations } from '../Instrument';
import type { Tuning, TuningControls } from '../../types';

// One peak per distinct character. Logarithmic heights keep the quieter band
// legible even when the other character occurs a hundred times.
function peak(frequency: number, max: number, bars: number) {
  const height = 5 + (16 * Math.log2(frequency + 1)) / Math.log2(max + 1);
  let d = '';
  for (let i = 0; i < bars; i++) {
    const x = (i + 0.5) / bars;
    const h = 1 + Math.round(height * Math.sin(Math.PI * x) ** 2.8);
    d += `M${i + 0.5} ${-h}V${h}`;
  }
  return d;
}

interface Lookup {
  selected: number | null;
  onSelect: (frequency: number | null) => void;
}

function BandLabels({ tuning, step, lookup }: { tuning: Tuning; step: number; lookup?: Lookup }) {
  const rail = useRef<HTMLDivElement>(null);
  const { bands } = tuning;
  const current = lookup?.selected ?? tuning.frequencyAt(step);

  // Keep the labels centred on their peaks. At the crowded end of the dial
  // give the tuned band first choice, then use the space left for wider bands.
  useLayoutEffect(() => {
    const row = rail.current!;
    function fit() {
      const labels = Array.from(row.querySelectorAll('span'), (label) => ({
        label,
        box: label.getBoundingClientRect(),
        priority: label.hasAttribute('data-active') ? Infinity : label.parentElement!.clientWidth,
      }));
      const shown: DOMRect[] = [];
      for (const { label, box } of labels.sort((a, b) => b.priority - a.priority)) {
        const fits = shown.every(
          (other) => box.left >= other.right + 5 || other.left >= box.right + 5,
        );
        label.style.visibility = fits ? '' : 'hidden';
        if (fits) shown.push(box);
      }
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [current]);

  return (
    <div
      ref={rail}
      className="band-labels"
      data-selected={lookup?.selected || undefined}
      aria-hidden="true"
    >
      {bands.map(({ frequency, count }) => (
        <div key={frequency} style={{ flexGrow: count }}>
          <span data-active={frequency === current || undefined}>
            {frequency}
            <i>×</i>
            {count}
          </span>
        </div>
      ))}
    </div>
  );
}

// The waveform and its printed scale stay untouched. Short bands have
// a wider hit area along the ticks for touch and keyboard users.
function BandPicker({ tuning, lookup }: { tuning: Tuning; lookup: Lookup }) {
  const { bands, total } = tuning;
  return (
    <div className="frequency-lookup" role="group" aria-label="按字频查看原题">
      {bands.map(({ frequency, count, offset }) => (
        <button
          key={frequency}
          className="band-pick"
          style={
            {
              flexGrow: count,
              '--from': (100 * offset) / total + '%',
              '--span': (100 * count) / total + '%',
            } as CSSProperties
          }
          aria-pressed={lookup.selected === frequency}
          aria-controls="original-question"
          aria-label={`${frequency}×${count}，高亮出现 ${frequency} 次的 ${count} 种字`}
          title="点按波形查字，再点取消"
          onClick={() => lookup.onSelect(lookup.selected === frequency ? null : frequency)}
        />
      ))}
    </div>
  );
}

// Moving a preview needle does not change the committed waveform.
type WaveProps = { tuning: Tuning; marker: number | null; selected?: number | null };
const Waveform = memo(function Waveform({ tuning, marker, selected }: WaveProps) {
  const { step, total, bands } = tuning;
  const bars = Math.max(5, Math.floor(65 / total) * 2 + 1);
  return (
    <svg
      aria-hidden="true"
      className="wave"
      width="100%"
      height="100%"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      viewBox={`0 -26 ${total * bars} 52`}
      preserveAspectRatio="none"
    >
      {bands.map(({ frequency, count, offset, visible }) => {
        const d = peak(frequency, bands[0].frequency, bars);
        return (
          <g
            key={frequency}
            data-frequency={frequency}
            data-match={selected === frequency || undefined}
          >
            {Array.from({ length: count }, (_, i) => (
              <path
                key={i}
                d={d}
                transform={`translate(${(offset + i) * bars} 0)`}
                style={{ animationDelay: (220 * (offset + i)) / total + 'ms' }}
                data-lit={i < visible.length || undefined}
                data-seen={(i >= visible.length && offset + i < (marker ?? 0)) || undefined}
                data-current={step === offset + i + 1 || undefined}
              />
            ))}
            {offset > 0 && <path className="divider" d={`M${offset * bars} -24V24`} />}
          </g>
        );
      })}
    </svg>
  );
});

export function TuningScale(props: TuningControls & { lookup?: Lookup }) {
  const { tuning, dialTarget, lookup, onTune, furthest, solved, disabled } = props;
  const { step, total } = tuning;
  // The needle follows playback. The diamond keeps the reading used for the first solve.
  const marker = furthest !== null && furthest <= total && furthest !== step ? furthest : null;
  const needle = (level: number) => ({ left: (level / total) * 100 + '%' });
  const slider = useRef<HTMLInputElement>(null);
  const [waveTarget, setPreview] = useState<number | 'hint' | 'cancel' | null>(null);
  const preview = dialTarget === step ? 'cancel' : (dialTarget ?? waveTarget);
  const seeking = typeof preview === 'number';
  const hint = '左右拖动选格，上下滑出取消';

  const indicated = seeking ? preview : step;
  // Keep the native slider for keyboard input. A tap shows the hint and
  // a drag previews without revealing any characters along the way.
  const { cancel, handlers } = useTuningDrag(
    disabled || !!lookup,
    (event) => {
      event.preventDefault();
      slider.current?.focus({ preventScroll: true });
      setPreview('hint');
      return { x: event.clientX, moved: false };
    },
    (event, gesture, release) => {
      if (!gesture.moved && Math.abs(event.clientX - gesture.x) < 8) return;
      gesture.moved = true;
      const { left, width, top, bottom } = event.currentTarget.getBoundingClientRect();
      const outside = event.clientY < top - 12 || event.clientY > bottom + 12;
      const position = Math.round(((event.clientX - left) / width) * total);
      const target = Math.min(total, Math.max(0, position));
      if (!release) return setPreview(outside ? 'cancel' : target);
      setPreview(null);
      if (!outside) onTune(target);
    },
    () => setPreview(null),
  );

  return (
    <div className="tuning-scale" data-seeking={seeking || undefined} {...handlers}>
      <BandLabels tuning={tuning} step={indicated} lookup={lookup} />
      <div className="scale-track" data-lookup={!!lookup || undefined}>
        <Graduations step={indicated} total={total} />
        <Waveform tuning={tuning} marker={marker} selected={lookup?.selected} />
        {marker !== null && <span className="memory-pin" style={needle(marker)} />}
        <span className="needle" style={needle(step)} />
        {seeking && <span className="needle target" style={needle(preview)} />}
        {lookup && <BandPicker tuning={tuning} lookup={lookup} />}
      </div>
      {!lookup && !disabled && (
        <div className="tuning-note row">
          {seeking ? (
            <span>
              预选 <b>{`${preview}/${total}`}</b> 格
            </span>
          ) : preview === 'cancel' ? (
            '松开取消调谐'
          ) : preview === 'hint' ? (
            hint
          ) : marker !== null ? (
            <span className="memory-label">
              {solved ? '首次答对' : '最远'} {marker} 格
            </span>
          ) : !solved && step === total ? (
            '已放出全部文字'
          ) : null}
        </div>
      )}
      {!lookup && (
        <input
          ref={slider}
          onBlur={cancel}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancel();
          }}
          type="range"
          min={0}
          max={total}
          value={step}
          disabled={disabled}
          aria-label="调谐刻度"
          aria-valuetext={
            `已解码 ${step} / ${total} 种字` +
            (marker === null ? '' : `，${solved ? '首次答对时已看' : '最远已看'} ${marker} 格`)
          }
          title={hint}
          onChange={(event) => {
            cancel();
            onTune(event.currentTarget.valueAsNumber);
          }}
        />
      )}
    </div>
  );
}
