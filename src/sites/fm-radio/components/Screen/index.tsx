import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Difficulty } from '../Instrument';
import type { AnswerResult } from '../../../../components/PuzzleCard';
import { Icon } from '../Icon';
import { TuningScale } from '../Tuner/TuningScale';
import { RadioLink } from './RadioLink';
import { Letter, Reception } from './Letter';
import type { Phase } from '../Channel/useExchange';
import { pad, type TuningControls, type Tuning, type RadioPuzzle } from '../../types';

function Lines({ tuning, advance, busy }: { tuning: Tuning; advance: () => void; busy: boolean }) {
  const { bands, step, frequencyAt } = tuning;
  const current = frequencyAt(step);
  const columns = String(bands[0].frequency).length;
  const sheet = useRef<HTMLDivElement>(null);
  const followKey = useRef(false);
  const previous = useRef(step);

  function openGroup(event: React.MouseEvent) {
    followKey.current = event.detail === 0;
    advance();
  }

  // Only light the groups released together. Reopening a station or a letter
  // restores the whole grid immediately, even for a long saved broadcast.
  useLayoutEffect(() => {
    if (followKey.current) {
      followKey.current = false;
      const next = sheet.current?.querySelector<HTMLButtonElement>('button.run');
      (next ?? document.getElementById('tuner'))?.focus({ preventScroll: true });
    }
    const start = previous.current;
    previous.current = step;
    if (step <= start || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const opened = Array.from(sheet.current!.querySelectorAll('.run')).slice(start, step);
    const interval = Math.min(32, 110 / Math.max(1, opened.length - 1));
    const lights = opened.map((run, index) =>
      run.animate(
        [
          { opacity: 0.5, color: 'var(--face-accent)' },
          { offset: 0.28, opacity: 1, color: '#ffe1a8', textShadow: '0 0 7px #ff9c2866' },
          {},
        ],
        { duration: 245, delay: index * interval, fill: 'backwards' },
      ),
    );
    return () => lights.forEach((light) => light.cancel());
  }, [step]);

  return (
    <div ref={sheet} className="lines">
      {bands.map(({ frequency, count, slots, visible, offset }) => {
        const Row = visible.length ? 'b' : 'span';
        const longNumber = frequency >= 40 && slots.every((slot) => slot.narrow);
        const indent = columns - String(frequency).length;
        return (
          <div
            key={frequency}
            className="band"
            data-current={frequency === current || undefined}
            data-long-run={longNumber || undefined}
            data-single={frequency === 1 || undefined}
            style={{ '--copies': frequency, '--digit-pad': indent + 'ch' } as CSSProperties}
          >
            <span className="ratio">
              <span className="sr-only">{`${frequency} × ${count}`}</span>
              <span className="pair" aria-hidden="true">
                {frequency}
                <span className="multiply">×</span>
                {count}
              </span>
            </span>
            <Row className="runs">
              {slots.map(({ gap, narrow }, i) => {
                const upcoming = offset + i === step;
                const Slot = upcoming ? 'button' : 'span';
                return (
                  <Slot
                    key={i}
                    className="run"
                    aria-hidden={(!upcoming && !visible[i]) || undefined}
                    type={upcoming ? 'button' : undefined}
                    disabled={upcoming && busy}
                    aria-label={upcoming ? '点亮下一组，出现 ' + frequency + ' 次' : undefined}
                    onClick={upcoming ? openGroup : undefined}
                    data-narrow={narrow || undefined}
                    data-latest={offset + i === step - 1 || undefined}
                    style={gap ? { marginInlineStart: gap * 0.34 + 'em' } : undefined}
                  >
                    {longNumber
                      ? Array.from({ length: Math.ceil(frequency / 10) }, (_, j) => (
                          <span key={j}>{visible[i]?.slice(j * 10, j * 10 + 10)}</span>
                        ))
                      : visible[i]}
                  </Slot>
                );
              })}
            </Row>
          </div>
        );
      })}
    </div>
  );
}

interface ScreenProps extends TuningControls {
  puzzle: RadioPuzzle;
  number: number;
  original: boolean;
  result: AnswerResult | null;
  phase?: Phase;
  duration: number;
}
export function Screen({
  puzzle,
  number,
  original,
  result,
  phase,
  duration,
  ...scale
}: ScreenProps) {
  const { tuning, furthest, onTune } = scale;
  const { step: level, total, dense } = tuning;
  const busy = scale.disabled;
  const correct = original || result === 'correct';
  const [frequency, selectFrequency] = useState<number | null>(null);
  const lookup = original ? { selected: frequency, onSelect: selectFrequency } : undefined;
  const matches =
    frequency === null
      ? undefined
      : puzzle.spectrum.find((b) => b.frequency === frequency)?.chars.replace(/\s/gu, '');
  const answers = [puzzle.answers].flat();
  const used = correct ? furthest : null;
  const program = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState('');
  const scrollable = !!edges;

  useLayoutEffect(() => {
    const panel = program.current!;
    const content = panel.firstElementChild!;
    function readEdges() {
      const above = panel.scrollTop > 1;
      const below = panel.scrollTop + panel.clientHeight < content.clientHeight - 1;
      setEdges(above && below ? 'both' : above ? 'above' : below ? 'below' : '');
    }
    // Scrolling is only needed once the active run leaves the visible lines.
    // A newly appended line must not drag text that's already in view.
    function follow() {
      const latest = panel.querySelector<HTMLElement>('[data-latest]');
      if (latest) {
        const top = latest.offsetTop;
        const bottom = top + latest.offsetHeight;
        if (top < panel.scrollTop) panel.scrollTop = top;
        else if (bottom > panel.scrollTop + panel.clientHeight)
          panel.scrollTop = bottom - panel.clientHeight;
      }
      readEdges();
    }
    if (original || !level) panel.scrollTop = 0;
    follow();
    panel.addEventListener('scroll', readEdges);
    const observer = new ResizeObserver(follow);
    observer.observe(panel);
    observer.observe(content);
    return () => {
      observer.disconnect();
      panel.removeEventListener('scroll', readEdges);
    };
  }, [level, original]);

  return (
    <section className="screen" id="broadcast" aria-labelledby="channel">
      <div
        className="display"
        data-letter={original || undefined}
        data-correct={correct || undefined}
        data-wrong={result === 'incorrect' || undefined}
        data-empty={result === 'empty' || undefined}
        data-bands={tuning.bands.length}
        data-dense={dense || undefined}
        data-short={(!dense && total < 16) || undefined}
      >
        <div className="screen-head" id={original ? 'confirmation' : undefined}>
          <div className="readout">
            <h2 id="channel">
              <i className="lamp" aria-hidden="true" />
              {puzzle.dlc ? 'DLC' : '正篇'} <span className="station-number">{pad(number)}</span>
            </h2>
            <span className="byline">
              <span className="author" title={puzzle.author}>
                {puzzle.author}
              </span>
              {puzzle.difficulty && <Difficulty value={puzzle.difficulty} />}
            </span>
            <span className="steps">
              <span className="step-label">解码</span>{' '}
              <span className="step-count">
                <b>{level}</b>
                <span>/</span>
                {total}
              </span>
            </span>
          </div>
          <div className="dial-rule">
            {(phase === 'tx' || phase === 'rx') && (
              <i aria-hidden="true" key={phase} style={{ animationDuration: duration + 'ms' }} />
            )}
          </div>
          {original && (
            <div className="letter-summary">
              <span className="channel-status letter-station">
                <span className="sr-only">{phase === 'printing' ? '接收' : '电台'}</span>来信
              </span>
              <div className="reference" role="status">
                <Icon name="check" />
                <span className="sr-only">本题的正确答案是：</span>
                <strong data-wide={answers.some((answer) => answer.length > 4) || undefined}>
                  {answers.map((answer, index) => (
                    <span key={answer}>
                      {index > 0 && <span className="answer-separator">{' / '}</span>}
                      {answer}
                    </span>
                  ))}
                </strong>
              </div>
              {used !== null && <Reception used={used} total={total} />}
            </div>
          )}
        </div>
        <div
          className="transmission"
          data-more={edges || undefined}
          aria-live="polite"
          aria-atomic="true"
        >
          <div
            ref={program}
            className="program"
            tabIndex={scrollable ? 0 : undefined}
            onKeyDown={(event) => {
              if (!scrollable || (event.key !== 'Home' && event.key !== 'End')) return;
              event.preventDefault();
              const panel = event.currentTarget;
              panel.scrollTop = event.key === 'Home' ? 0 : panel.scrollHeight;
            }}
            role={scrollable ? 'region' : undefined}
            aria-label={scrollable ? '上下滚动阅读完整内容' : undefined}
          >
            {original ? (
              <Letter puzzle={puzzle} printing={phase === 'printing'} matches={matches} />
            ) : (
              <Lines tuning={tuning} busy={busy} advance={() => onTune(level + 1)} />
            )}
          </div>
        </div>
        <div className="signal" id={original ? undefined : 'confirmation'}>
          {!original && <RadioLink busy={busy} result={result} used={used} total={total} />}
          <TuningScale {...scale} lookup={lookup} />
        </div>
      </div>
    </section>
  );
}
