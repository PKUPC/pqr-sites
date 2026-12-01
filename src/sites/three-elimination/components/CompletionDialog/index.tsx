import { useRef } from 'react';
import { Dialog } from '../../../../components/Dialog';
import { site } from '../../site';
import type { QuizProgress } from '../../types';
import { NumberValue, QuizTitle } from '../Multiples';
import { CompletionArtwork } from './CompletionArtwork';

export function CompletionDialog({
  open,
  allComplete,
  hasMorePuzzles,
  progress,
  onDismiss,
  returnFocus,
}: {
  open: boolean;
  allComplete: boolean;
  hasMorePuzzles: boolean;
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
      <p className="completion-kicker">
        P&amp;KU 群聊集萃 · 第 <NumberValue value={site.edition} /> 期
      </p>
      <Dialog.Title render={<h2 />}>恭喜完成！</Dialog.Title>
      <div className="completion-art" role="img" aria-label="举着 100 分牌微笑的红发角色彩色字符画">
        <CompletionArtwork play={open && !hasMorePuzzles} />
      </div>
      <p className="completion-score">
        正篇 <NumberValue value={progress.main.score} /> /{' '}
        <NumberValue value={progress.main.total} /> 分 · DLC{' '}
        <NumberValue value={progress.dlc.score} /> / <NumberValue value={progress.dlc.total} /> 分
      </p>
      <Dialog.Description
        className={`completion-description${hasMorePuzzles ? ' completion-description-main' : ''}`}
      >
        <span>
          你已经解出
          <span className="inline-title">
            《<QuizTitle />》
          </span>
          的
          <span className="inline-title">
            {allComplete ? '全部题目。' : `全部正篇${hasMorePuzzles ? '，' : '。'}`}
          </span>
        </span>
        {hasMorePuzzles && <span>欢迎继续挑战 DLC。</span>}
      </Dialog.Description>
    </Dialog>
  );
}
