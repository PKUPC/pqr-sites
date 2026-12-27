import { useRef } from 'react';
import { TabGuard } from '../../components/TabGuard';
import { useQuiz } from '../../hooks/useQuiz';
import { CompletionDialog } from './components/CompletionDialog';
import { DocumentReader } from './components/DocumentReader';
import { NumberValue, QuizTitle } from './components/Multiples';
import { Introduction } from './components/Introduction';
import { PuzzleCard } from './components/PuzzleCard';
import { PuzzlePage, usePuzzlePagination } from './components/DocumentReader/PuzzlePagination';
import { ScoreSummary } from './components/ScoreSummary';
import { useCompletionMilestones } from './components/CompletionDialog/useCompletionMilestones';
import { useMultipleVisibility } from './components/Multiples/useMultipleVisibility';
import type { QuizProgress, ThreeEliminationPuzzle } from './types';
import { site } from './site';

type AppProps = { puzzles: ThreeEliminationPuzzle[] };

export function App(props: AppProps) {
  const preview = new URLSearchParams(location.search).get('preview') === 'completion';
  return (
    <TabGuard siteId={site.id} edition={site.edition} preview={preview}>
      <Quiz {...props} preview={preview} />
    </TabGuard>
  );
}

function Quiz({ puzzles, preview }: AppProps & { preview: boolean }) {
  const questionNumbers = new Map(puzzles.map((puzzle, index) => [puzzle.id, index + 1]));
  const quiz = useQuiz({
    storageId: site.id,
    puzzles,
    preview,
    getAuthors: (puzzle) => puzzle.authors,
  });
  const paper = useRef<HTMLElement>(null);
  useMultipleVisibility();
  const progress: QuizProgress = { main: { score: 0, total: 0 }, dlc: { score: 0, total: 0 } };
  let remainingMain = 0;
  for (const { puzzle, solved } of quiz.items) {
    const group = puzzle.dlc ? progress.dlc : progress.main;
    const points = puzzle.difficulty ?? 0;
    group.total += points;
    if (solved) group.score += points;
    else if (!puzzle.dlc) remainingMain++;
  }
  const mainComplete = remainingMain === 0;
  const completion = useCompletionMilestones({
    preview,
    mainComplete,
    allComplete: quiz.complete,
  });

  const items = quiz.items.map((item) => ({
    id: item.puzzle.id,
    dlc: item.puzzle.dlc,
    hidden: item.hidden,
    content: (
      <PuzzleCard
        {...item}
        onSolve={(id, input, answer) => {
          if (!item.solved) {
            const finishesMain = !item.puzzle.dlc && remainingMain === 1;
            completion.queue(id, input, finishesMain, quiz.solved.size + 1 === quiz.total);
          }
          quiz.solve(id, input, answer);
        }}
        onFeedbackPresented={completion.onFeedbackPresented}
      />
    ),
  }));
  const dlc = items.filter((item) => item.dlc);
  const mainCount = items.length - dlc.length;
  const showDlc = dlc.some((item) => !item.hidden);
  const mainPagination = usePuzzlePagination({
    root: paper,
    items: items.filter((item) => !item.dlc),
    labelledBy: 'puzzle-title',
  });
  const dlcPagination = usePuzzlePagination({
    root: paper,
    items: dlc,
    labelledBy: 'dlc-title',
  });
  const pages = [
    {
      id: 'introduction',
      label: '摘要、规则与例题',
      content: (
        <>
          <header className="paper-title">
            <h1>
              <QuizTitle />
            </h1>
            <p className="edition">
              P&amp;KU 群聊集萃 · 第 <NumberValue value={site.edition} /> 期
            </p>
            <div className="header-progress">
              <div className="score-table-link">
                {mainComplete && (
                  <button
                    type="button"
                    className="header-progress-trigger"
                    aria-label="查看通关弹窗"
                    title="点击查看通关弹窗"
                    onClick={(event) => completion.reopen(event.currentTarget)}
                  />
                )}
                <ScoreSummary progress={progress} variant="table" />
              </div>
              {mainComplete && (
                <button
                  type="button"
                  className="completion-hint"
                  onClick={(event) => completion.reopen(event.currentTarget)}
                >
                  ↑ 点这里查看通关页面！
                </button>
              )}
            </div>
          </header>
          <Introduction mainCount={mainCount} dlcCount={dlc.length} />
          {quiz.warning && (
            <p className="storage-warning" role="status">
              {quiz.warning}
            </p>
          )}
          {preview && <p className="storage-warning">通关效果预览</p>}
        </>
      ),
    },
    ...mainPagination.groups.map((group, index) => ({
      id: `questions-${index}`,
      label: `题 ${group.map((id) => questionNumbers.get(id)).join('、')}`,
      content: (
        <>
          {index === 0 && (
            <div className="question-page-heading">
              <h2 className="section-heading" id="puzzle-title">
                <span>2</span> 正篇
              </h2>
              <div className="sort-notes">
                <p>
                  下面是正篇部分，共 <NumberValue value={mainCount} /> 题，满分{' '}
                  <NumberValue value={progress.main.total} /> 分，已获得{' '}
                  <NumberValue value={progress.main.score} />{' '}
                  分。请在各题「解.」处输入答案，按回车或点击「核对」提交。答对后会还原题面。有解析的题会自动展开解析。点击题面可收起或展开。
                </p>
              </div>
              <div className="problem-controls">
                <label>
                  作者：
                  <select
                    id="author-filter"
                    value={quiz.author}
                    onChange={(event) => quiz.setAuthor(event.target.value)}
                  >
                    <option value="">全部作者</option>
                    {quiz.authors.map((author) => (
                      <option key={author}>{author}</option>
                    ))}
                  </select>
                </label>
                <label>
                  排序：
                  <select
                    id="puzzle-sort"
                    value={quiz.order}
                    onChange={(event) => quiz.setOrder(event.target.value)}
                  >
                    <option value="original">原始题序</option>
                    <option value="easy">分数从低到高</option>
                    <option value="hard">分数从高到低</option>
                  </select>
                </label>
              </div>
            </div>
          )}
          <PuzzlePage ids={group} hosts={mainPagination.hosts} first={index === 0} />
        </>
      ),
    })),
    ...(showDlc
      ? dlcPagination.groups.map((group, index) => ({
          id: `dlc-${index}`,
          label: `DLC · 题 ${group.map((id) => questionNumbers.get(id)).join('、')}`,
          content: (
            <>
              {index === 0 && (
                <div className="question-page-heading">
                  <h2 className="section-heading" id="dlc-title">
                    <span data-multiple="">3</span> DLC
                  </h2>
                  <div className="sort-notes">
                    <p>
                      下面是 DLC 部分，共 <NumberValue value={dlc.length} /> 题，满分{' '}
                      <NumberValue value={progress.dlc.total} /> 分，已获得{' '}
                      <NumberValue value={progress.dlc.score} />{' '}
                      分，单独计分。本部分的题可能会更加不本格，也可能涉及一些略微冷门的内容，请大家酌情尝试。
                    </p>
                  </div>
                </div>
              )}
              <PuzzlePage ids={group} hosts={dlcPagination.hosts} labelledBy="dlc-title" />
            </>
          ),
        }))
      : []),
  ];
  return (
    <>
      <a href="#puzzles" className="skip-link">
        跳到题目
      </a>
      <DocumentReader pages={pages} documentRef={paper} progress={progress} />
      {mainPagination.portals}
      {dlcPagination.portals}
      <CompletionDialog
        open={completion.open}
        allComplete={completion.milestone === 'all'}
        hasMorePuzzles={!quiz.complete}
        progress={progress}
        onDismiss={completion.dismiss}
        returnFocus={() =>
          completion.focusTarget.current ??
          quiz.returnFocus.current ??
          paper.current?.querySelector<HTMLInputElement>('.problem:not([hidden]) input') ??
          null
        }
      />
    </>
  );
}
