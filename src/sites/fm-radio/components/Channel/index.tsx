import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { useAnswer } from '../../../../components/PuzzleCard/useAnswer';
import type { RadioPuzzle } from '../../types';
import type { ProgressOptions } from '../../../../hooks/useProgress';
import { saveReading, saveResume, type SaveResultHandler } from '../../reception';
import { Icon } from '../Icon';
import { Screen } from '../Screen';
import { Tuner } from '../Tuner';
import { useExchange } from './useExchange';
import type { useLookupTip } from './useLookupTip';
import type { StationMemory } from './useStationMemory';

interface ChannelProps {
  puzzle: RadioPuzzle;
  solved: boolean;
  savedAnswer?: string;
  onSolve: (answer: string, used?: number | null) => void;
  ref: Ref<StationMemory>;
  saved: StationMemory;
  progressMode: ProgressOptions['mode'];
  initialReading: number | null;
  onSaveResult: SaveResultHandler;
  onReply: () => void;
  onReplyFinished: () => void;
  onLetterVisible?: () => void;
  showDialHint: boolean;
  lookupTip: ReturnType<typeof useLookupTip>;
}

export function Channel(props: ChannelProps) {
  const { puzzle, saved, progressMode, onSaveResult, solved } = props;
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
    const next = preview ? maximum : saveReading(id, maximum, total, onSaveResult);
    setPeak(next);
    return next;
  }
  function revealLetter() {
    setFeedback(null);
    if (letter === 'unread') props.lookupTip.onRead();
    setLetter('open');
  }
  const { signal, print, transmit, retry } = useExchange(saved.retry, {
    onReply: props.onReply,
    onLetter: revealLetter,
    onFinished: props.onReplyFinished,
  });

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
    if (!preview) saveResume(id, position, onSaveResult, solved ? undefined : draft);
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
  const { onLetterVisible } = props;
  const readable = original && phase !== 'printing';
  // An instant reread must reset the completion timer before the question is painted.
  useLayoutEffect(() => {
    if (readable) onLetterVisible?.();
  }, [readable, onLetterVisible]);

  const controls = { step: level, dialTarget, onTune, disabled: busy };
  const result = busy ? null : feedback;
  const canSend = !readOnly && !locked && !original;
  const contents = puzzle.explanation ? '原题及解析' : '原题';
  const invalid = result === 'correct' ? null : result;
  const action = original ? 'original' : result === 'correct' ? 'recall' : 'send';
  return (
    <div className="receiver" data-action={action} data-phase={phase}>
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
        showDialHint={props.showDialHint && !solved && !locked && furthest === null}
        lookupTipRef={original ? props.lookupTip.tipRef : undefined}
        onPreview={setDialTarget}
      />
      <form
        className="response"
        onSubmit={canSend ? onSubmit : (event) => event.preventDefault()}
        data-error={invalid || undefined}
      >
        <input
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
          aria-label={busy ? '判题中' : '提交答案'}
        >
          <Icon name="transmit" size={21} />
          提交
        </button>
        <button
          className="hardware recall row"
          type="button"
          title={original ? undefined : (solved ? '查看' : '答对后可查看') + contents}
          disabled={!solved || busy}
          aria-controls="broadcast"
          onClick={original ? returnToGrid : openLetter}
        >
          <Icon name={!solved ? 'lock' : original ? 'wave' : 'question'} size={19} />
          {original ? '返回答题' : '查看原题'}
        </button>
      </form>
    </div>
  );
}
