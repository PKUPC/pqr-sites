import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useQuiz } from '../../hooks/useQuiz';
import { decodeProgress, progressKey } from '../../lib/progress';
import { SolvedCount } from './components/Instrument';
import { Icon, Logo } from './components/Icon';
import { About } from './components/About';
import { Channel, initialStations, type StationMemory } from './components/Channel';
import { RadioCompletion, useRadioCompletion } from './components/RadioCompletion';
import { RadioDialog } from './components/RadioDialog';
import { initialReadings, storageId } from './reception';
import { useRadioView } from './useRadioView';
import { pad, type RadioPuzzle } from './types';

const rulesSeenKey = 'pqr:fm-radio:rules-seen:v1';

const placements = [
  { id: 'side', label: '侧排', position: '右侧' },
  { id: 'bottom', label: '底排', position: '底部' },
] as const;

function selectedId(puzzles: RadioPuzzle[]) {
  const id = Number(location.hash.match(/^#ch-(\d+)$/)?.[1]);
  return puzzles.find((p) => p.id === id)?.id ?? puzzles[0].id;
}

export function App({ puzzles }: { puzzles: RadioPuzzle[] }) {
  const { sample, placement, placeKeys, letterPreview, presetsPreview, mainPreview, previewName } =
    useRadioView();
  const preview = !!previewName;
  const quiz = useQuiz({
    storageId,
    puzzles,
    preview: sample
      ? []
      : mainPreview
        ? puzzles.filter((puzzle) => !puzzle.dlc).map((puzzle) => puzzle.id)
        : preview,
  });
  const [readings, setReadings] = useState(() =>
    initialReadings(
      puzzles,
      preview ? (letterPreview ? new Set<number>() : quiz.solved) : undefined,
    ),
  );
  const [current, setCurrent] = useState(() => selectedId(puzzles));
  const [saveFailed, setSaveFailed] = useState(false);
  const warning = quiz.warning || (saveFailed ? '有草稿或开格记录未保存，刷新后可能丢失。' : '');
  const [stations, remember] = useState(() =>
    initialStations(puzzles, quiz.solved, readings, preview, sample),
  );
  const snapshot = useRef<StationMemory>(null);
  const [pending, setPending] = useState(false);
  // undefined = no letter yet, null = the one-time tip has expired.
  const [firstLetter, setFirstLetter] = useState<number | null>();
  useEffect(() => {
    if (firstLetter == null) return;
    const timer = setTimeout(() => setFirstLetter(null), 6000);
    return () => clearTimeout(timer);
  }, [firstLetter]);
  const [unsolved, setUnsolved] = useState(false);
  const receiver = useRef<HTMLElement>(null);
  const positionFocus = useRef<'previous' | 'next' | 'tuner' | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Persist immediately, but let the reply arrive before lighting the key
  // or announcing a milestone. Changing stations also settles the reply.
  const complete = quiz.complete && !pending;
  const sections = ['正篇', 'DLC'].map((name, bank) => {
    const items = quiz.items
      .filter(({ puzzle }) => !!puzzle.dlc === (bank === 1))
      .map((item, index) => ({
        ...item,
        index,
        label: pad(index + 1),
        solved: item.solved && !(pending && item.puzzle.id === current),
      }));
    const solved = items.filter((item) => item.solved).length;
    const station = items.findIndex(({ puzzle }) => puzzle.id === current) + 1;
    return { name, items, total: items.length, solved, station };
  });
  const channels = sections.flatMap(({ items }) => items);
  const visible = channels.filter((item) => !item.hidden);
  const position = visible.findIndex(({ puzzle }) => puzzle.id === current);
  const currentChannel = visible[position];
  const hasUnsolved = visible.some((item) => !item.solved);
  const onlyUnsolved = unsolved && hasUnsolved;
  const { setAuthor, author: selectedAuthor, authors } = quiz;
  const mainComplete = sections[0].solved === sections[0].total;
  const rulesButton = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<'rules' | 'secret' | null>(() => {
    // A completed save goes straight to its milestone, never two dialogs in a row.
    if (preview || mainComplete) return null;
    try {
      return localStorage.getItem(rulesSeenKey) === '1' ? null : 'rules';
    } catch {
      return 'rules';
    }
  });
  useEffect(() => {
    if (dialog !== 'rules' || preview) return;
    try {
      localStorage.setItem(rulesSeenKey, '1');
    } catch {
      // The dialog remains dismissible when the browser blocks storage.
    }
  }, [dialog, preview]);
  const completion = useRadioCompletion({
    mainComplete,
    complete,
    preview,
    paused: !!sample || letterPreview || !!dialog,
  });
  // Synchronize completed stations, never another tab's dial position or draft.
  const receiveProgress = useEffectEvent(({ key, newValue: raw, storageArea }: StorageEvent) => {
    if (key !== progressKey(storageId) || !raw || storageArea !== localStorage) return;
    const ids = puzzles.map((p) => p.id);
    const incoming = decodeProgress(raw, ids);
    const added = puzzles.filter((p) => incoming.solved.has(p.id) && !quiz.solved.has(p.id));
    if (!added.length) return;
    const incomingReadings = initialReadings(added);
    const done = (p: RadioPuzzle) => quiz.solved.has(p.id) || incoming.solved.has(p.id);
    completion.receiveMilestones(
      added.some((p) => !p.dlc) && puzzles.every((p) => p.dlc || done(p)),
      puzzles.every(done),
    );
    setReadings((prev) => ({ ...prev, ...incomingReadings }));
    quiz.mergeProgress(incoming);
  });
  function open(kind: 'rules' | 'secret' | 'completion', button: HTMLButtonElement) {
    trigger.current = button;
    if (kind === 'completion') completion.show();
    else setDialog(kind);
  }
  const replay = (event: React.MouseEvent<HTMLButtonElement>) =>
    open('completion', event.currentTarget);

  // Switching is the only time we copy a station's state. Leave in-flight
  // replies on their own station and never carry a pointer or timer across.
  function select(id: number) {
    if (id === current) return;
    const last = snapshot.current;
    if (last) remember((previous) => ({ ...previous, [current]: last }));
    setPending(false);
    setCurrent(id);
  }

  const onHashChange = useEffectEvent(() => {
    setAuthor('');
    setUnsolved(false);
    select(selectedId(puzzles));
  });

  useEffect(() => {
    window.addEventListener('hashchange', onHashChange);
    if (!preview) window.addEventListener('storage', receiveProgress);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('storage', receiveProgress);
    };
  }, [preview]);

  function focusReceiver(target: typeof positionFocus.current) {
    const panel = receiver.current;
    if (!target || !panel) return;
    const knob = panel.querySelector<HTMLButtonElement>('.knob');
    const keys = panel.querySelectorAll<HTMLButtonElement>('.skip button');
    const key = target === 'tuner' ? knob : keys[target === 'next' ? 1 : 0];
    (key?.disabled ? knob : key)?.focus({ preventScroll: true });
    if (target !== 'tuner') return;
    const bounds = panel.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight)
      panel.scrollIntoView({ block: 'start' });
  }
  useLayoutEffect(() => {
    focusReceiver(positionFocus.current);
    positionFocus.current = null;
  }, [current]);

  function tune(id: number, focus: typeof positionFocus.current = null) {
    if (id === current) return focusReceiver(focus);
    positionFocus.current = focus;
    select(id);
    history.replaceState(null, '', '#ch-' + id);
  }
  function nextId(delta: number, skipSolved = onlyUnsolved) {
    for (let i = 1; i < visible.length; i++) {
      const item = visible[(position + delta * i + visible.length) % visible.length];
      if (!skipSolved || !item.solved) return item.puzzle.id;
    }
    return current;
  }
  function step(delta: number) {
    tune(nextId(delta), delta === 1 ? 'next' : 'previous');
  }
  function toggleUnsolved() {
    setUnsolved(!onlyUnsolved);
    if (!onlyUnsolved && currentChannel.solved) tune(nextId(1, true), 'tuner');
  }
  function chooseAuthor(author: string) {
    const matches = channels.filter((item) => !author || item.puzzle.author === author);
    const remaining = matches.filter((item) => !item.solved);
    const skip = onlyUnsolved && remaining.length > 0;
    const options = skip ? remaining : matches;
    setAuthor(author);
    setUnsolved(skip);
    const selected = options.find(({ puzzle }) => puzzle.id === current) ?? options[0];
    tune(selected.puzzle.id, options.length === 1 ? 'tuner' : null);
  }

  function record(used: number | null) {
    setReadings((prev) => ({ ...prev, [current]: used }));
    setPending(true);
  }

  return (
    <>
      <header className="masthead row">
        <div className="brand row">
          <Logo />
          <strong>PQR</strong>
          <span>
            <span className="brand-long">P&amp;KU 群聊集萃 · </span>第 6 期
          </span>
        </div>
        <nav className="row" aria-label="本期导航">
          <button className="row" ref={rulesButton} onClick={(e) => open('rules', e.currentTarget)}>
            <Icon name="rules" size={17} />
            <span>玩法说明</span>
          </button>
          <a className="row" href="/" aria-label="返回存档">
            <Icon name="back" size={17} />
            <span>返回存档</span>
          </a>
        </nav>
      </header>
      <main>
        <div className="console" data-layout={placement}>
          <section ref={receiver} className="radio" aria-labelledby="title">
            <Channel
              {...currentChannel}
              key={current}
              ref={snapshot}
              saved={stations[current]}
              solved={currentChannel.solved || sample === 'letter'}
              preview={preview}
              initialReading={readings[current]}
              showLookupTip={firstLetter === current}
              onRead={() => setFirstLetter((first) => (first === undefined ? current : first))}
              onSaveFailure={() => setSaveFailed(true)}
              onSolve={quiz.solve}
              onRecord={record}
              onReply={() => setPending(false)}
              onSecret={(button) => open('secret', button)}
              onStep={nextId(1) === current ? undefined : step}
              onlyUnsolved={onlyUnsolved}
            />
          </section>
          <section className="preset-deck" aria-labelledby="channel-title">
            <div className="channel-heading row">
              <h2 className="row" id="channel-title">
                选台
              </h2>
              <div className="placement" role="group" aria-label="选台键位置">
                {placements.map(({ id, label, position }) => (
                  <button
                    key={id}
                    className="row"
                    aria-pressed={placement === id}
                    aria-label={`${label}，选台键放${position}`}
                    onClick={() => placeKeys(id)}
                  >
                    <Icon name={id} size={16} />
                    {label}
                  </button>
                ))}
              </div>
              {completion.available && (
                <button className="replay" onClick={replay}>
                  回看通关
                </button>
              )}
              <div className="channel-tools">
                <button
                  className="unanswered row"
                  aria-pressed={onlyUnsolved}
                  disabled={!hasUnsolved}
                  title={hasUnsolved ? '换台时跳过已解题' : '已解完当前范围的题目'}
                  onClick={toggleUnsolved}
                >
                  只看未解
                </button>
                <label className="filter row">
                  <select
                    aria-label="按作者选台"
                    id="author-filter"
                    value={selectedAuthor}
                    onChange={(event) => chooseAuthor(event.currentTarget.value)}
                  >
                    <option value="">全部作者</option>
                    {authors.map((author) => (
                      <option key={author}>{author}</option>
                    ))}
                  </select>
                  <span aria-hidden="true">{selectedAuthor || '全部作者'}</span>
                  <Icon name="down" />
                </label>
              </div>
            </div>
            {sections.map(({ name, items, total, solved: count, station }) => (
              <div className="preset-row row" key={name} data-active={station > 0 || undefined}>
                <div
                  className="bank-meter"
                  data-complete={(!letterPreview && count === total) || undefined}
                  title={letterPreview ? undefined : `${name}已解 ${count} / ${total} 题`}
                >
                  <b className="row">{name}</b>
                  <progress
                    aria-label={name + (letterPreview ? '来信预览' : '解题进度')}
                    value={letterPreview ? station : count}
                    max={total}
                    style={{ '--stations': total } as CSSProperties}
                  />
                  <span className="bank-count">
                    <SolvedCount
                      solved={count}
                      total={total}
                      station={letterPreview ? station : undefined}
                    />
                  </span>
                  {completion.available && count === total && (
                    <button
                      className="bank-replay"
                      title="查看通关界面"
                      aria-label={`从${name}进度查看通关界面`}
                      onClick={replay}
                    />
                  )}
                </div>
                <div className="keys">
                  {items.map(({ puzzle, solved, label, hidden }) => {
                    const lit = solved && !letterPreview;
                    return hidden || (onlyUnsolved && solved && puzzle.id !== current) ? (
                      <span key={puzzle.id} className="key-slot" aria-hidden="true">
                        {label}
                      </span>
                    ) : (
                      <button
                        key={puzzle.id}
                        aria-label={`${name}第 ${label} 题${lit ? '，已解' : ''}`}
                        aria-current={puzzle.id === current ? 'true' : undefined}
                        data-solved={lit || undefined}
                        title={puzzle.author}
                        onClick={() => tune(puzzle.id, 'tuner')}
                      >
                        {label}
                        {lit && <Icon name="check" size={10} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        </div>
        {warning && (
          <p className="warning" role="status">
            {warning}
          </p>
        )}
        {preview && <p className="warning">{previewName} · 不写入进度</p>}
        <About mainCount={sections[0].total} dlcCount={sections[1].total} />
      </main>
      <footer className="row">
        <span>P&amp;KU Quiz Research</span>
        {!warning && !preview && <span>进度自动保存在当前浏览器</span>}
      </footer>
      <RadioDialog
        kind={dialog}
        onDismiss={() => setDialog(null)}
        returnFocus={() => trigger.current ?? rulesButton.current}
      />
      <RadioCompletion
        open={completion.open && (!presetsPreview || completion.manuallyOpened)}
        complete={complete}
        sections={sections}
        readings={readings}
        onDismiss={completion.onDismiss}
        returnFocus={() =>
          completion.manuallyOpened
            ? trigger.current
            : (receiver.current?.querySelector<HTMLInputElement>('.response input') ?? null)
        }
      />
    </>
  );
}
