import { useEffect, useRef, useState } from 'react';
import { Icon, Logo } from './components/Icon';
import { About } from './components/About';
import { Channel } from './components/Channel';
import { useStationMemory } from './components/Channel/useStationMemory';
import { PresetDeck } from './components/PresetDeck';
import { RadioCompletion } from './components/RadioCompletion';
import { useRadioCompletion } from './components/RadioCompletion/useRadioCompletion';
import { RulesDialog, SecretDialog } from './components/RadioDialog';
import { useRadioDialogs } from './components/RadioDialog/useRadioDialogs';
import { useRadioProgress, useProgressSync } from './useRadioProgress';
import { useRadioView } from './useRadioView';
import { useStationNavigation } from './useStationNavigation';

export function App() {
  const { view, placement, placeKeys } = useRadioView();
  const { preview } = view;
  const progress = useRadioProgress(view.progress, view.positionMeter);
  const { report, warning } = progress;
  const { banks, channels, mainComplete, complete } = report;
  const memory = useStationMemory({
    channels,
    readings: progress.readings,
    preview,
    sample: view.sample,
  });
  const { receiver, onStep, selection } = useStationNavigation(channels, (id) => {
    memory.remember(id);
    progress.finishReply();
  });
  const { currentChannel, onlyUnsolved } = selection;
  const current = currentChannel.puzzle.id;
  const dialogs = useRadioDialogs(preview, mainComplete);
  const completion = useRadioCompletion({
    mainComplete,
    complete,
    preview,
    mode: view.completion,
    awaitingLetter: progress.awaitingLetter,
    paused: dialogs.active,
  });
  useProgressSync(progress.sync, completion.receiveMilestones);

  const replayButton = useRef<HTMLButtonElement>(null);
  function replay(event: React.MouseEvent<HTMLButtonElement>) {
    replayButton.current = event.currentTarget;
    completion.show();
  }

  // undefined = no letter yet, null = the one-time tip has expired.
  const [firstLetter, setFirstLetter] = useState<number | null>();
  useEffect(() => {
    if (firstLetter == null) return;
    const timer = setTimeout(() => setFirstLetter(null), 6000);
    return () => clearTimeout(timer);
  }, [firstLetter]);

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
          <button className="row" ref={dialogs.rulesButton} onClick={dialogs.openRules}>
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
              puzzle={currentChannel.puzzle}
              savedAnswer={progress.answers[current]}
              key={current}
              ref={memory.snapshot}
              saved={memory.stations[current]}
              solved={currentChannel.solved || view.sample === 'letter'}
              progressMode={view.progress.mode}
              initialReading={progress.readings[current]}
              showLookupTip={firstLetter === current}
              onRead={() => setFirstLetter((first) => (first === undefined ? current : first))}
              onSaveFailure={progress.onSaveFailure}
              onSolve={(answer, used) => progress.solveStation(current, answer, used)}
              onReply={progress.receiveReply}
              onReplyFinished={progress.finishReply}
              onLetterVisible={completion.onLetterVisible}
              onSecret={dialogs.openSecret}
              onStep={onStep}
              onlyUnsolved={onlyUnsolved}
            />
          </section>
          <PresetDeck
            banks={banks}
            selection={selection}
            placement={placement}
            placeKeys={placeKeys}
            positionMeter={view.positionMeter}
            replay={completion.available ? replay : undefined}
          />
        </div>
        {warning && (
          <p className="warning" role="status">
            {warning}
          </p>
        )}
        {preview && <p className="warning">{view.name} · 不写入进度</p>}
        <About mainCount={banks[0].stations.length} dlcCount={banks[1].stations.length} />
      </main>
      <footer className="row">
        <span>P&amp;KU Quiz Research</span>
        {!warning && !preview && <span>进度自动保存在当前浏览器</span>}
      </footer>
      <RulesDialog {...dialogs.rules} />
      <SecretDialog {...dialogs.secret} />
      <RadioCompletion
        open={completion.open}
        report={report}
        onDismiss={completion.onDismiss}
        returnFocus={() =>
          completion.manuallyOpened
            ? replayButton.current
            : (receiver.current?.querySelector<HTMLInputElement>('.response input') ?? null)
        }
      />
    </>
  );
}
