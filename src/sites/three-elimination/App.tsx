import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuiz } from '../../hooks/useQuiz';
import { CompletionDialog } from './components/CompletionDialog';
import { DocumentReader } from './components/DocumentReader';
import { Introduction } from './components/Introduction';
import { PuzzleCard } from './components/PuzzleCard';
import { PuzzlePage, usePuzzlePagination } from './components/PuzzlePagination';
import { ScoreSummary } from './components/ScoreSummary';
import { usePrintLayout } from './components/usePrintLayout';
import { useMultipleVisibility } from './components/useMultipleVisibility';
import type { QuizProgress, ThreeEliminationPuzzle } from './types';
import { getAuthors, site } from './site';

const completionSeenKey = `pqr:${site.id}:completion-seen:v1`;

export function App({ puzzles }: { puzzles: ThreeEliminationPuzzle[] }) {
  const preview = new URLSearchParams(location.search).get('preview') === 'completion';
  const questionNumbers = new Map(puzzles.map((puzzle, index) => [puzzle.id, index + 1]));
  const quiz = useQuiz({ storageId: site.id, puzzles, preview, getAuthors });
  const paper = useRef<HTMLElement>(null);
  const printing = usePrintLayout(paper);
  useMultipleVisibility();
  const progress = puzzles.reduce<QuizProgress>(
    (summary, puzzle) => {
      const group = puzzle.dlc ? summary.dlc : summary.main;
      const points = puzzle.difficulty ?? 0;
      group.total += points;
      if (quiz.solved.has(puzzle.id)) group.score += points;
      return summary;
    },
    { main: { score: 0, total: 0 }, dlc: { score: 0, total: 0 } },
  );
  const mainComplete = puzzles.every((puzzle) => puzzle.dlc || quiz.solved.has(puzzle.id));
  const canOpenCompletion = mainComplete || preview;
  const [completionSeen] = useState(() => {
    try {
      return localStorage.getItem(completionSeenKey) === '1';
    } catch {
      return false;
    }
  });
  const [dialogOpen, setDialogOpen] = useState(preview || (quiz.complete && !completionSeen));
  useEffect(() => {
    if (!dialogOpen || !quiz.complete || preview) return;
    try {
      localStorage.setItem(completionSeenKey, '1');
    } catch {
      // The dialog remains available when browser storage is unavailable.
    }
  }, [dialogOpen, quiz.complete, preview]);
  const pendingCompletion = useRef<number | null>(null);
  const completionInput = useRef<HTMLInputElement | null>(null);
  const completionTrigger = useRef<HTMLElement | null>(null);
  const completionFrame = useRef(0);
  const completionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      cancelAnimationFrame(completionFrame.current);
      clearTimeout(completionTimer.current);
    },
    [],
  );

  function solve(id: number, input: HTMLInputElement | null) {
    if (
      !preview &&
      !completionSeen &&
      !quiz.solved.has(id) &&
      quiz.solved.size + 1 === quiz.total
    ) {
      pendingCompletion.current = id;
      completionInput.current = input;
    }
    quiz.solve(id, input);
  }

  const openCompletion = useCallback((trigger: HTMLElement) => {
    completionTrigger.current = trigger;
    setDialogOpen(true);
  }, []);

  const onFeedbackPresented = useCallback((id: number, target: HTMLElement) => {
    if (pendingCompletion.current !== id) return;
    pendingCompletion.current = null;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
    // Start the reading interval after the revealed feedback has painted in view.
    completionFrame.current = requestAnimationFrame(() => {
      completionTimer.current = setTimeout(() => {
        completionTrigger.current = null;
        setDialogOpen(true);
      }, 600);
    });
  }, []);
  const items = quiz.items.map((item) => ({
    id: item.puzzle.id,
    dlc: item.puzzle.dlc,
    hidden: item.hidden,
    content: <PuzzleCard {...item} onSolve={solve} onFeedbackPresented={onFeedbackPresented} />,
  }));
  const dlc = items.filter((item) => item.dlc);
  const mainCount = items.length - dlc.length;
  const showDlc = dlc.some((item) => !item.hidden);
  const mainPagination = usePuzzlePagination({
    root: paper,
    items: items.filter((item) => !item.dlc),
    labelledBy: 'puzzle-title',
    printing,
  });
  const dlcPagination = usePuzzlePagination({
    root: paper,
    items: dlc,
    labelledBy: 'dlc-title',
    printing,
  });
  const pages = [
    {
      id: 'introduction',
      label: '摘要、规则与例题',
      content: (
        <>
          <header className="paper-title">
            <h1>
              三消<span lang="en">Quiz</span>
            </h1>
            <p className="edition">P&amp;KU 群聊集萃 · 第 {site.edition} 期</p>
            <div className="header-progress">
              <div className="score-table-link">
                {canOpenCompletion && (
                  <button
                    type="button"
                    className="header-progress-trigger"
                    aria-label="查看通关弹窗"
                    title="点击查看通关弹窗"
                    onClick={(event) => openCompletion(event.currentTarget)}
                  />
                )}
                <ScoreSummary progress={progress} variant="table" />
              </div>
              {canOpenCompletion && (
                <button
                  type="button"
                  className="completion-hint"
                  onClick={(event) => openCompletion(event.currentTarget)}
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
                  下面是正篇部分，共 {mainCount} 题，满分 {progress.main.total} 分，已获得{' '}
                  {progress.main.score}{' '}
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
                    <span>3</span> DLC
                  </h2>
                  <div className="sort-notes">
                    <p>
                      下面是 DLC 部分，共 {dlc.length} 题，满分 {progress.dlc.total} 分，已获得{' '}
                      {progress.dlc.score}{' '}
                      分，单独计分。本部分的题可能会更加不本格，也可能涉及一些略微冷门的内容，请大家酌情尝试。
                    </p>
                  </div>
                </div>
              )}
              <PuzzlePage
                ids={group}
                hosts={dlcPagination.hosts}
                first={false}
                labelledBy="dlc-title"
              />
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
      <DocumentReader pages={pages} documentRef={paper} progress={progress} printing={printing} />
      {mainPagination.portals}
      {dlcPagination.portals}
      <CompletionDialog
        open={dialogOpen}
        allComplete={quiz.complete}
        title={site.title}
        edition={site.edition}
        progress={progress}
        onDismiss={() => setDialogOpen(false)}
        returnFocus={() =>
          completionTrigger.current ??
          completionInput.current ??
          quiz.returnFocus.current ??
          paper.current?.querySelector<HTMLInputElement>('.problem:not([hidden]) input') ??
          null
        }
      />
    </>
  );
}
