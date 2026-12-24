import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useAnswer, type AnswerResult } from '../../../../components/PuzzleCard/useAnswer';
import type { RadioPuzzle } from '../../types';
import type { ProgressOptions } from '../../../../hooks/useProgress';
import type { RadioView } from '../../useRadioView';
import { readResume, saveReading, saveResume, type Readings } from '../../reception';
import { Icon } from '../Icon';
import { Nameplate } from './Nameplate';
import { Screen } from '../Screen';
import { Tuner } from '../Tuner';
import { useExchange } from './useExchange';

export interface StationMemory {
  level: number;
  peak: number | null;
  draft?: string;
  letter: 'unread' | 'open' | 'closed';
  feedback: AnswerResult | null;
  retry: boolean;
}

// Capture drafts and tuning once, before another tab can update storage.
// Only the selected station needs a live answer form and exchange timer.
export function initialStations(
  puzzles: RadioPuzzle[],
  solved: ReadonlySet<number>,
  readings: Readings,
  { preview, sample }: RadioView,
) {
  const stations: Record<number, StationMemory> = {};
  for (const { id, spectrum } of puzzles) {
    const { total } = spectrum;
    const resume = preview ? undefined : readResume(id, total);
    const done = solved.has(id) || sample === 'letter';
    const level = sample && sample !== 'open' ? Math.round(total * 0.55) : (resume?.level ?? 0);
    stations[id] = {
      level,
      peak: !done && level ? Math.max(level, readings[id] ?? 0) : readings[id],
      draft: done ? undefined : resume?.draft,
      letter: done ? 'open' : 'unread',
      feedback: null,
      retry: false,
    };
  }
  return stations;
}

interface ChannelProps {
  puzzle: RadioPuzzle;
  solved: boolean;
  savedAnswer?: string;
  onSolve: (answer: string, used?: number | null) => void;
  ref: Ref<StationMemory>;
  saved: StationMemory;
  progressMode: ProgressOptions['mode'];
  initialReading: number | null;
  onSaveFailure: () => void;
  onReply: () => void;
  onRead: () => void;
  onSecret: (trigger: HTMLButtonElement) => void;
  onlyUnsolved: boolean;
  showLookupTip: boolean;
  onStep?: (delta: number) => void;
}

export function Channel(props: ChannelProps) {
  const { puzzle, saved, progressMode, onStep, onSaveFailure, solved } = props;
  const preview = progressMode !== 'saved';
  const readOnly = progressMode === 'readonly';
  const { id, spectrum } = puzzle;
  const [level, setLevel] = useState(saved.level);
  const [letter, setLetter] = useState(saved.letter);
  const [peak, setPeak] = useState(saved.peak);
  const [feedback, setFeedback] = useState(saved.feedback);
  const draft = useRef(saved.draft);
  const [dialTarget, setDialTarget] = useState<number | null>(null);
  const { total } = spectrum;
  const original = letter === 'open';
  const furthest = solved ? props.initialReading : peak;

  function reveal(step: number) {
    const maximum = Math.max(step, furthest ?? 0);
    const next = preview ? maximum : saveReading(id, maximum, total, onSaveFailure);
    setPeak(next);
    return next;
  }
  function revealLetter() {
    setFeedback(null);
    if (letter === 'unread') props.onRead();
    setLetter('open');
  }
  const { signal, print, transmit, retry } = useExchange(saved.retry, props.onReply, revealLetter);

  // Resolving a correct answer before changing channels opens its letter on return.
  useImperativeHandle(props.ref, () => ({
    level,
    peak,
    draft: draft.current,
    retry: retry.current,
    letter: feedback === 'correct' ? 'open' : letter,
    feedback: feedback === 'correct' ? null : feedback,
  }));

  function persist(position: number, draft?: string) {
    if (!preview) saveResume(id, position, onSaveFailure, solved ? undefined : draft);
  }
  function returnToGrid() {
    setFeedback(null);
    if (original || signal.phase === 'success') print(false);
    if (original) setLetter('closed');
  }
  function openLetter() {
    print(letter === 'unread');
    revealLetter();
  }

  const { inputRef, inputProps, onSubmit } = useAnswer({
    id,
    solved,
    answers: puzzle.accepted,
    savedAnswer: props.savedAnswer,
    initialDraft: saved.draft,
    onAttempt(result) {
      setFeedback(result);
      if (result === 'incorrect') transmit(false);
    },
    onSolve(_, _input, value) {
      // Persist before transmission finishes so a reload never loses the solve.
      props.onSolve(value, solved ? undefined : reveal(level));
      persist(level);
      transmit(true);
    },
  });
  function onTune(next: number) {
    if (next === level) return;
    if (!solved) reveal(next);
    persist(next, String(inputProps.value));
    returnToGrid();
    setLevel(next);
  }

  const { busy, phase, locked } = signal;
  const controls = { step: level, dialTarget, onTune, disabled: busy };
  const result = busy ? null : feedback;
  const canSend = !readOnly && !locked && !original;
  const invalid = result === 'correct' ? null : result;
  const action = original ? 'next' : result === 'correct' ? 'recall' : 'send';
  return (
    <div className="channel-face">
      <Nameplate signal={signal} onSecret={props.onSecret} />
      <div className="receiver" data-action={action} data-puzzle-id={id} data-phase={phase}>
        <Screen
          puzzle={puzzle}
          {...controls}
          solved={solved}
          furthest={furthest}
          original={original}
          result={result}
          signal={signal}
        />
        <Tuner
          {...controls}
          total={total}
          marks={spectrum.scale.dial}
          showLookupTip={props.showLookupTip && original}
          onPreview={setDialTarget}
        />
        <form
          className="response"
          onSubmit={canSend ? onSubmit : (event) => event.preventDefault()}
          data-error={invalid || undefined}
        >
          <input
            id={`answer-${id}`}
            ref={inputRef}
            {...inputProps}
            aria-label={`${puzzle.bank}第 ${puzzle.number} 题答案`}
            readOnly={readOnly || busy}
            onChange={(event) => {
              returnToGrid();
              draft.current = event.currentTarget.value;
              if (!solved) persist(level, draft.current);
              inputProps.onChange?.(event);
            }}
            autoComplete="off"
            enterKeyHint="send"
            spellCheck={false}
            aria-invalid={Boolean(invalid)}
            aria-describedby="confirmation"
            placeholder="输入原题的答案"
          />
          <button
            className="hardware send row"
            type="submit"
            aria-disabled={!canSend}
            aria-busy={busy || undefined}
            aria-label={busy ? '收发中' : '发送答案'}
          >
            <Icon name="transmit" size={21} />
            发送
          </button>
        </form>
        <div className="station-controls">
          <button
            className="hardware recall row"
            type="button"
            title={solved ? (original ? undefined : '查看原题和解读') : '答对后，电台会发来原题'}
            disabled={!solved || busy}
            aria-controls="broadcast"
            onClick={original ? returnToGrid : openLetter}
          >
            <Icon name={!solved ? 'lock' : original ? 'wave' : 'letter'} size={19} />
            {original ? '返回频谱' : letter === 'closed' ? '重读来信' : '电台来信'}
          </button>
          <div className="skip">
            <button className="hardware row" disabled={!onStep} onClick={() => onStep?.(-1)}>
              {props.onlyUnsolved ? '上一未解' : '上一台'}
            </button>
            <button className="hardware row" disabled={!onStep} onClick={() => onStep?.(1)}>
              {props.onlyUnsolved ? '下一未解' : '下一台'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
