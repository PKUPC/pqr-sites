import { Fragment, useRef } from 'react';
import { Dialog } from '../../../components/Dialog';
import type { QuizProgress } from '../types';
import { completionArt } from './completionArt';

export function CompletionDialog({
  open,
  allComplete,
  title,
  edition,
  progress,
  onDismiss,
  returnFocus,
}: {
  open: boolean;
  allComplete: boolean;
  title: string;
  edition: number;
  progress: QuizProgress;
  onDismiss: () => void;
  returnFocus: () => HTMLElement | null;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onDismiss={onDismiss}
      initialFocus={() => closeButton.current}
      returnFocus={returnFocus}
      className="completion-card"
      backdropClassName="completion-backdrop"
      viewportClassName="completion-viewport"
    >
      <Dialog.Close ref={closeButton} className="completion-dismiss" aria-label="关闭">
        ×
      </Dialog.Close>
      <p className="completion-kicker">P&amp;KU 群聊集萃 · 第 {edition} 期</p>
      <Dialog.Title render={<h2 />}>恭喜完成！</Dialog.Title>
      <div className="completion-art" role="img" aria-label="举着 100 分牌微笑的红发角色彩色字符画">
        <pre className="completion-ascii" aria-hidden="true">
          {completionArt.map((row, rowIndex) => (
            <Fragment key={rowIndex}>
              {rowIndex > 0 && '\n'}
              {row.map(([text, color], spanIndex) =>
                color ? (
                  <span key={spanIndex} style={{ color }}>
                    {text}
                  </span>
                ) : (
                  text
                ),
              )}
            </Fragment>
          ))}
        </pre>
      </div>
      <p className="completion-score">
        正篇 {progress.main.score} / {progress.main.total} 分 · DLC {progress.dlc.score} /{' '}
        {progress.dlc.total} 分
      </p>
      <Dialog.Description className="completion-description">
        你已经解出<span className="inline-title">《{title}》</span>的
        {allComplete ? (
          <span className="inline-title">全部题目。</span>
        ) : (
          <>
            <span className="inline-title">全部正篇，</span>欢迎继续挑战 DLC。
          </>
        )}
      </Dialog.Description>
    </Dialog>
  );
}
