import { useEffect, useMemo, useState, type PointerEvent, type CSSProperties } from 'react';
import { Completion, useCompletion } from '../../../../components/Completion';
import {
  percentOf,
  receptionReport,
  storageId,
  type ReadingSection,
  type Readings,
} from '../../reception';
import { pad } from '../../types';
import { durations } from '../Channel/useExchange';
import { ReceiverArt } from './ReceiverArt';
import { SolvedCount } from '../Instrument';

interface Milestones {
  mainComplete: boolean;
  complete: boolean;
  preview: boolean;
  paused: boolean;
}
export function useRadioCompletion({ mainComplete, complete, preview, paused }: Milestones) {
  // A single last answer can finish both banks. In that case only sign off once.
  const stage = complete ? 'all' : mainComplete ? 'main' : null;
  const [ready, setReady] = useState(stage);
  useEffect(() => {
    if (!stage || stage === ready) return;
    const reveal = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : durations.success + durations.printing;
    const timer = setTimeout(() => setReady(stage), reveal + 600);
    return () => clearTimeout(timer);
  }, [stage, ready]);

  const available = !paused && stage !== null && stage === ready;
  const main = useCompletion({
    storageId: storageId + ':main',
    complete: available && !complete,
    preview,
  });
  const all = useCompletion({ storageId, complete: available && complete, preview });
  // Only the tab that solved the last station should automatically celebrate.
  // Other open tabs still offer manual replay once their scores are updated.
  function receiveMilestones(finishedMain: boolean, finishedAll: boolean) {
    if (finishedMain) main.onDismiss();
    if (finishedAll) all.onDismiss();
  }
  return { ...(complete ? all : main), available, receiveMilestones };
}

type Report = ReturnType<typeof receptionReport>;
type Bank = Report['banks'][number];
type Cursor = { bank: Bank; index: number };

function readingText({ bank, index }: Cursor) {
  const { opened, total, solved } = bank.stations[index];
  const title = bank.name + ' ' + pad(index + 1);
  if (!solved) return title + ' · 尚未解出';
  if (opened === null) return title + ' · 缺少记录';
  const result = opened === 0 ? '仅凭频谱猜中' : percentOf(opened, total) + '%';
  return `${title} · ${opened} / ${total} 格 · ${result}`;
}

function percentLabel(value: number | null) {
  if (value === null) return '—';
  return (
    <>
      {value}
      <small>%</small>
    </>
  );
}

interface ScoreProps {
  compare: boolean;
  bank: Bank;
  cursor: Cursor | null;
  select: (value: Cursor | null) => void;
}
function ScoreBand({ bank, cursor, select, compare }: ScoreProps) {
  const { name, stations, solved, percent } = bank;
  const n = stations.length;
  const current = cursor?.bank.name === name ? cursor.index : null;
  const value = current ?? 0;
  const show = (index: number) => select({ bank, index });
  const clear = () => select(null);
  function point(event: PointerEvent<HTMLInputElement>) {
    if (!event.isPrimary) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.max(0, Math.min(n - 1, Math.floor(((event.clientX - left) * n) / width)));
    if (index !== current) show(index);
  }
  return (
    <div className="score-row">
      <div
        className="score-band"
        role="progressbar"
        aria-label={name}
        aria-valuenow={solved}
        aria-valuemin={0}
        aria-valuemax={n}
        aria-valuetext={
          `共 ${n} 题，已解 ${solved} 题` + (percent === null ? '' : `，开格率 ${percent}%`)
        }
      >
        <span className="score-bank">{name}</span>
        <span className="score-reading row">
          <SolvedCount solved={solved} total={n} />
        </span>
        <span className="score-lights" aria-hidden="true">
          {stations.map(({ id, total, opened, solved }, i) => (
            <i
              key={id}
              data-lit={solved || undefined}
              data-zero={opened === 0 || undefined}
              data-known={opened !== null || undefined}
              data-active={i === current || undefined}
              style={
                {
                  '--opened': opened == null ? undefined : (100 * opened) / total + '%',
                } as CSSProperties
              }
            >
              {i === current && <span />}
            </i>
          ))}
        </span>
        {compare && <span className="bank-rate">{percentLabel(percent)}</span>}
      </div>
      {solved > 0 && (
        <input
          type="range"
          aria-label={name + '逐题开格率'}
          min={1}
          max={n}
          step={1}
          value={value + 1}
          aria-valuetext={readingText({ bank, index: value })}
          onFocus={() => show(value)}
          onBlur={clear}
          onKeyDown={(event) => {
            // Home at the minimum fires no change after the mouse has left.
            if (current === null && /^(Arrow|Home|End|Page)/.test(event.key)) show(value);
          }}
          onChange={(event) => show(event.currentTarget.valueAsNumber - 1)}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
            event.currentTarget.setPointerCapture(event.pointerId);
            point(event);
          }}
          onPointerMove={point}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse' && !event.buttons) clear();
          }}
          onPointerCancel={clear}
        />
      )}
    </div>
  );
}

interface StatsProps {
  sections: ReadingSection[];
  readings: Readings;
  complete: boolean;
}
function OpeningStats({ sections, readings, complete }: StatsProps) {
  const { banks, summary } = useMemo(
    () => receptionReport(sections, readings, complete),
    [sections, readings, complete],
  );
  const [cursor, select] = useState<Cursor | null>(null);
  const { opened, total, percent, zero, missing } = summary;
  return (
    <div className="completion-score">
      <div className="opening-rate" title="每题按首次答对前开过的最多格数计算，回拨不扣减">
        <span>{complete ? '总开格率' : '正篇开格率'}</span>
        {percent === null ? (
          <span>缺少 {missing} 题记录</span>
        ) : (
          <>
            <strong>{percentLabel(percent)}</strong>
            <span className="opening-count">
              <span className="sr-only">首次答对前共开了</span>
              <b>
                {opened} / {total}
              </b>{' '}
              格
            </span>
          </>
        )}
      </div>
      {banks.map((bank) => (
        <ScoreBand key={bank.name} bank={bank} compare={complete} cursor={cursor} select={select} />
      ))}
      <div className="opening-detail" data-active={cursor ? true : undefined}>
        {cursor ? (
          readingText(cursor)
        ) : (
          <>
            <span>
              {!missing && zero > 0 ? (
                <>
                  <b>{zero}</b> 题仅凭频谱猜中
                </>
              ) : (
                '按首次答对统计'
              )}
            </span>
            <span>滑动查看每题开格数</span>
          </>
        )}
      </div>
    </div>
  );
}

type Popup = React.ComponentProps<typeof Completion>;
export function RadioCompletion({
  open,
  onDismiss,
  returnFocus,
  ...stats
}: StatsProps & Pick<Popup, 'open' | 'onDismiss' | 'returnFocus'>) {
  const { sections, complete } = stats;
  const total = sections.reduce((sum, section) => sum + section.items.length, 0);
  return (
    <Completion
      open={open}
      onDismiss={onDismiss}
      returnFocus={returnFocus}
      edition={6}
      title="调频广播"
      description={
        <>
          <span>
            你已经解出《调频广播》的
            <span className="completion-result">
              {complete ? `全部 ${total} 道题。` : '全部正篇。'}
            </span>
          </span>
          <span>{complete ? '感谢收听，我们下期再见！' : '欢迎继续挑战 DLC。'}</span>
        </>
      }
    >
      <div className="completion-display">
        <ReceiverArt playing={complete} />
        <OpeningStats {...stats} />
      </div>
    </Completion>
  );
}
