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
      <header className="row">
        <Dialog.Title render={<h2 />}>零号电台</Dialog.Title>
        <span>FM 00.0</span>
        <Dialog.Close aria-label="关闭" ref={close}>
          <Icon name="close" />
        </Dialog.Close>
      </header>
      <SecretStation />
      <Dialog.Close className="night-back">返回广播</Dialog.Close>
    </Dialog>
  );
}
