import { useRef } from 'react';
import { Dialog } from '../../../../components/Dialog';
import { Icon, Logo } from '../Icon';
import { SecretStation } from './SecretStation';
import { TuningExample } from './TuningExample';

interface DialogProps {
  open: boolean;
  onDismiss: () => void;
  returnFocus: () => HTMLElement | null;
}

export function RulesDialog(props: DialogProps) {
  const close = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      {...props}
      initialFocus={() => close.current}
      className="sheet"
      backdropClassName="backdrop"
      viewportClassName="viewport"
    >
      <header className="row">
        <Logo />
        <Dialog.Title render={<h2 />}>玩法说明</Dialog.Title>
        <Dialog.Close aria-label="关闭" ref={close}>
          <Icon name="close" />
        </Dialog.Close>
      </header>
      <div className="sheet-body" tabIndex={0}>
        <div className="instructions">
          <p>
            将一道 Quiz
            中的所有标点删除，剩余的文字按照出现次数从高到低慢慢放出。左侧给出的是汉字出现的频数与次数。
          </p>
          <p>
            每点击一次旋钮，都会有更多信息。<strong>尽可能早地回答出原 Quiz 的答案吧！</strong>
          </p>
        </div>
        <TuningExample />
      </div>
    </Dialog>
  );
}

export function SecretDialog(props: DialogProps) {
  const close = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      {...props}
      initialFocus={() => close.current}
      className="night-radio"
      backdropClassName="backdrop"
      viewportClassName="viewport"
    >
      <Dialog.Title render={<h2 />} hidden>
        零号电台
      </Dialog.Title>
      <Dialog.Close className="night-close" aria-label="关闭" ref={close}>
        <Icon name="close" />
      </Dialog.Close>
      <SecretStation />
    </Dialog>
  );
}
