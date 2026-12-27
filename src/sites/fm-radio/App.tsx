import { useRef } from 'react';
import { TabGuard } from '../../components/TabGuard';
import { Icon, Logo } from './components/Icon';
import { About } from './components/About';
import { Channel } from './components/Channel';
import { useLookupTip } from './components/Channel/useLookupTip';
import { useStationMemory } from './components/Channel/useStationMemory';
import { PresetDeck } from './components/PresetDeck';
import { RadioCompletion } from './components/RadioCompletion';
import { useRadioCompletion } from './components/RadioCompletion/useRadioCompletion';
import { RulesDialog } from './components/RadioDialog';
import { useRulesDialog } from './components/RadioDialog/useRulesDialog';
import { storageId } from './reception';
import { useRadioProgress, useProgressSync } from './useRadioProgress';
import { type RadioView, useRadioView } from './useRadioView';
import { useStationNavigation } from './useStationNavigation';

const edition = 6;

export function App() {
  const view = useRadioView();
  return (
    <TabGuard siteId={storageId} edition={edition} preview={view.progress.mode !== 'saved'}>
      <Radio view={view} />
    </TabGuard>
  );
}

function Radio({ view }: { view: RadioView }) {
  const progress = useRadioProgress(view.progress);
  const { report, warning, preview } = progress;
  const { banks, channels, mainComplete, complete } = report;
  const memory = useStationMemory({
    channels,
    readings: progress.readings,
    preview,
    sample: view.sample,
  });
  const { receiver, selection } = useStationNavigation(channels, (id) => {
    memory.remember(id);
    progress.finishReply();
  });
  const { currentChannel } = selection;
  const current = currentChannel.puzzle.id;
  const rules = useRulesDialog(preview, mainComplete);
  const completion = useRadioCompletion({
    mainComplete,
    complete,
    preview,
    mode: view.completion,
    awaitingLetter: progress.awaitingLetter,
    paused: rules.dialog.open,
  });
  useProgressSync(progress, completion.receiveMilestones);

  const replayButton = useRef<HTMLButtonElement>(null);
  function replay(event: React.MouseEvent<HTMLButtonElement>) {
    replayButton.current = event.currentTarget;
    completion.show();
  }

  const lookupTip = useLookupTip(current, rules.dialog.open || completion.open);

  return (
    <>
      <header className="masthead row">
        <div className="brand row">
          <h1 id="title" className="row">
            <Logo />
            调频广播
          </h1>
          <strong>
            <span>PQR</span>第 {edition} 期
          </strong>
        </div>
        <nav className="row" aria-label="本期导航">
          <button className="row" aria-haspopup="dialog" {...rules.trigger}>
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
        <div className="console">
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
              showDialHint={memory.showDialHint && !rules.dialog.open}
              lookupTip={lookupTip}
              onSaveResult={progress.onSaveResult}
              onSolve={(answer, used) => progress.solveStation(current, answer, used)}
              onReply={progress.receiveReply}
              onReplyFinished={progress.finishReply}
              onLetterVisible={completion.onLetterVisible}
            />
          </section>
          <PresetDeck
            banks={banks}
            selection={selection}
            stationMeter={view.stationMeter}
            replay={completion.available ? replay : undefined}
          />
        </div>
        {warning && (
          <p className="warning" role="status">
            {warning}
          </p>
        )}
        {preview && <p className="preview-note">{view.name} · 不写入进度</p>}
        <About mainCount={banks[0].stations.length} dlcCount={banks[1].stations.length} />
      </main>
      <footer className="row">
        <span>P&amp;KU Quiz Research</span>
        {!warning && !preview && <span>进度自动保存在当前浏览器</span>}
      </footer>
      <RulesDialog {...rules.dialog} />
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
