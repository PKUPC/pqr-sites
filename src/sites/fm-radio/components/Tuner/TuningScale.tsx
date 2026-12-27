import { memo, useLayoutEffect, useRef, useState } from 'react';
import { useTuningDrag } from './useTuningDrag';
import { Graduations } from '../Instrument';
import type { Spectrum, TuningControls } from '../../types';

interface Lookup {
  selected: number | null;
  onSelect: (frequency: number | null) => void;
}

type LabelProps = { spectrum: Spectrum; step: number; lookup?: Lookup };

function BandLabels({ spectrum, step, lookup }: LabelProps) {
  const rail = useRef<HTMLDivElement>(null);
  const { bands } = spectrum;
  const current = lookup?.selected ?? spectrum.frequencyAt[step];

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
function BandPicker({ bands, lookup }: { bands: Spectrum['bands']; lookup: Lookup }) {
  return (
    <div className="frequency-lookup" role="group" aria-label="按字频查看原题">
      {bands.map(({ frequency, count, picker }) => (
        <button
          key={frequency}
          className="band-pick"
          style={picker}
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
type WaveProps = {
  spectrum: Spectrum;
  step: number;
  marker: number | null;
  selected?: number | null;
};
const Waveform = memo(function Waveform({ spectrum, step, marker, selected }: WaveProps) {
  const { width, bands } = spectrum;
  return (
    <svg
      aria-hidden="true"
      className="wave"
      width="100%"
      height="100%"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      viewBox={`0 -26 ${width} 52`}
      preserveAspectRatio="none"
    >
      {bands.map(({ frequency, cells, divider, wave }) => (
        <g key={frequency} data-match={selected === frequency || undefined}>
          {cells.map(({ index, transform, animation }) => (
            <path
              key={index}
              d={wave}
              transform={transform}
              style={animation}
              data-lit={index < step || undefined}
              data-seen={(index >= step && index < (marker ?? 0)) || undefined}
              data-current={step === index + 1 || undefined}
            />
          ))}
          {divider && <path className="divider" d={divider} />}
        </g>
      ))}
    </svg>
  );
});

type ScalePreview =
  { kind: 'idle' } | { kind: 'hint' } | { kind: 'cancel' } | { kind: 'seek'; step: number };

const idle: ScalePreview = { kind: 'idle' };

export function TuningScale(props: TuningControls & { lookup?: Lookup }) {
  const { spectrum, step, dialTarget, lookup, onTune, furthest, solved, disabled } = props;
  const { total, scale } = spectrum;
  // The needle follows playback. The diamond keeps the reading used for the first solve.
  const marker = furthest !== null && furthest <= total && furthest !== step ? furthest : null;
  const slider = useRef<HTMLInputElement>(null);
  const [wavePreview, setWavePreview] = useState<ScalePreview>(idle);
  const preview: ScalePreview =
    dialTarget === null
      ? wavePreview
      : dialTarget === step
        ? { kind: 'cancel' }
        : { kind: 'seek', step: dialTarget };
  const seeking = preview.kind === 'seek';
  const hint = '左右拖动调整进度，上下滑出取消';

  const indicated = seeking ? preview.step : step;
  // Keep the native slider for keyboard input. A tap shows the hint and
  // a drag previews without revealing any characters along the way.
  const { cancel, handlers } = useTuningDrag(
    disabled || !!lookup,
    (event) => {
      event.preventDefault();
      slider.current?.focus({ preventScroll: true });
      setWavePreview({ kind: 'hint' });
      return { x: event.clientX, moved: false };
    },
    (event, gesture, release) => {
      if (!gesture.moved && Math.abs(event.clientX - gesture.x) < 8) return;
      gesture.moved = true;
      const { left, width, top, bottom } = event.currentTarget.getBoundingClientRect();
      const outside = event.clientY < top - 12 || event.clientY > bottom + 12;
      const position = Math.round(((event.clientX - left) / width) * total);
      const target = Math.min(total, Math.max(0, position));
      if (!release)
        return setWavePreview(outside ? { kind: 'cancel' } : { kind: 'seek', step: target });
      setWavePreview(idle);
      if (!outside) onTune(target);
    },
    () => setWavePreview(idle),
  );

  return (
    <div className="tuning-scale" data-seeking={seeking || undefined} {...handlers}>
      <BandLabels spectrum={spectrum} step={indicated} lookup={lookup} />
      <div className="scale-track" data-lookup={!!lookup || undefined}>
        <Graduations step={indicated} spectrum={spectrum} />
        <Waveform spectrum={spectrum} step={step} marker={marker} selected={lookup?.selected} />
        {marker !== null && <span className="memory-pin" style={scale.ticks[marker].position} />}
        <span className="needle" style={scale.ticks[step].position} />
        {seeking && <span className="needle target" style={scale.ticks[indicated].position} />}
        {lookup && <BandPicker bands={spectrum.bands} lookup={lookup} />}
      </div>
      {!lookup && !disabled && (
        <div className="tuning-note row">
          {seeking ? (
            <span>
              将显示 <b>{`${indicated}/${total}`}</b> 种字
            </span>
          ) : preview.kind === 'cancel' ? (
            '松开即可取消'
          ) : preview.kind === 'hint' ? (
            hint
          ) : marker !== null ? (
            <span className="memory-label">
              {solved ? '首次答对时已查看' : '最多已查看'} {marker} 种字
            </span>
          ) : !solved && step === total ? (
            '已显示全部文字'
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
          aria-label="文字显示进度"
          aria-valuetext={
            `已显示 ${step} / ${total} 种字` +
            (marker === null
              ? ''
              : `，${solved ? '首次答对时已查看' : '最多已查看'} ${marker} 种字`)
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
