import { useRef } from 'react';
import { FloatingNotes } from '../../components/FloatingNotes';
import { TabGuard } from '../../components/TabGuard';
import { useQuiz } from '../../hooks/useQuiz';
import type { UnicodePuzzle } from './types';
import { Introduction } from './components/Introduction';
import { PuzzleCard } from './components/PuzzleCard';
import { Completion, useCompletion } from '../../components/Completion';
import { Difficulty } from './components/Difficulty';

const site = { id: 'unicode-plus-one', title: 'unicode+1', edition: 3 } as const;

type AppProps = { puzzles: UnicodePuzzle[] };

export function App(props: AppProps) {
  const preview = new URLSearchParams(location.search).get('preview') === 'completion';
  return (
    <TabGuard siteId={site.id} edition={site.edition} preview={preview}>
      <Quiz {...props} preview={preview} />
    </TabGuard>
  );
}

function Quiz({ puzzles, preview }: AppProps & { preview: boolean }) {
  const quiz = useQuiz({ storageId: site.id, puzzles, preview });
  const completion = useCompletion({ storageId: site.id, complete: quiz.complete, preview });
  const shell = useRef<HTMLDivElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const main = quiz.items.filter(({ puzzle }) => !puzzle.dlc);
  const dlc = quiz.items.filter(({ puzzle }) => puzzle.dlc);
  return (
    <FloatingNotes>
      <a href="#puzzles" className="skip-link">
        跳到题目
      </a>
      <div className="shell" ref={shell}>
        <header className="top">
          <div className="brand">
            <h1 className="brand-title">
              unicode<span className="brand-shift">+1</span>
            </h1>
            <p className="brand-meta">P&amp;KU 群聊集萃 · 第 {site.edition} 期</p>
          </div>
          <div className="progress">
            <div className="progress-summary" aria-hidden="true">
              <span>{quiz.complete ? '查看通关界面' : '已解'}</span>
              <span>
                <strong id="count">{quiz.solved.size}</strong> / {quiz.total}
              </span>
            </div>
            <progress
              id="progress"
              max={quiz.total}
              value={quiz.solved.size}
              aria-label="答题进度"
              aria-valuetext={`已解 ${quiz.solved.size} / ${quiz.total}`}
            />
            {quiz.complete && (
              <button
                ref={replayButton}
                type="button"
                className="completion-replay"
                aria-label="查看通关界面"
                aria-haspopup="dialog"
                title="查看通关界面"
                onClick={completion.show}
              />
            )}
          </div>
        </header>
        <main>
          <Introduction />
          {quiz.warning && (
            <p className="storage-warning" role="status">
              {quiz.warning}
            </p>
          )}
          {preview && <p className="storage-warning">完成效果预览：不会保存此模式下的答题进度。</p>}
          <div className="sort-row">
            <p className="sort-notes">
              <span>答对后，悬停预览原问句，点按切换</span>
              {quiz.hasDifficulty && (
                <span className="difficulty-note">
                  <Difficulty level={3} decorative />
                  电波强度表示难度！~
                </span>
              )}
            </p>
            <div className="sort-controls" hidden={!quiz.authors.length && !quiz.hasDifficulty}>
              {quiz.authors.length > 0 && (
                <label>
                  作者
                  <select
                    id="author-filter"
                    value={quiz.author}
                    onChange={(event) => quiz.setAuthor(event.target.value)}
                  >
                    <option value="">全部作者</option>
                    {quiz.authors.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {quiz.hasDifficulty && (
                <label>
                  排序
                  <select
                    id="puzzle-sort"
                    value={quiz.order}
                    onChange={(event) => quiz.setOrder(event.target.value)}
                  >
                    <option value="original">原始题序</option>
                    <option value="easy">难度从低到高</option>
                    <option value="hard">难度从高到低</option>
                  </select>
                </label>
              )}
            </div>
          </div>
          <div className="grid" id="puzzles" tabIndex={-1}>
            {main.map((item) => (
              <PuzzleCard key={item.puzzle.id} {...item} onSolve={quiz.solve} />
            ))}
          </div>
          <section
            className="dlc-section"
            aria-labelledby="dlc-title"
            hidden={!dlc.some((item) => !item.hidden)}
          >
            <h2 id="dlc-title">DLC</h2>
            <div className="grid" id="dlc-puzzles">
              {dlc.map((item) => (
                <PuzzleCard key={item.puzzle.id} {...item} onSolve={quiz.solve} />
              ))}
            </div>
          </section>
          <p className="archive-navigation">
            <a href="/">← 返回 PQR 存档首页</a>
          </p>
        </main>
      </div>
      <Completion
        open={completion.open}
        onDismiss={completion.onDismiss}
        title={site.title}
        edition={site.edition}
        returnFocus={() =>
          completion.manuallyOpened
            ? replayButton.current
            : (quiz.returnFocus.current ??
              shell.current?.querySelector<HTMLInputElement>('.card:not([hidden]) input') ??
              null)
        }
      />
    </FloatingNotes>
  );
}
