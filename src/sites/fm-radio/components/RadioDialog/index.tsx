import { useRef } from 'react';
import { Dialog } from '../../../../components/Dialog';
import { Icon, Logo } from '../Icon';
import { SecretStation } from './SecretStation';
import { TuningExample } from './TuningExample';

interface RadioDialogProps {
  kind: 'rules' | 'secret' | null;
  onDismiss: () => void;
  returnFocus: () => HTMLElement | null;
}
export function RadioDialog({ kind, onDismiss, returnFocus }: RadioDialogProps) {
  const close = useRef<HTMLButtonElement>(null);
  const secret = kind === 'secret';
  return (
    <Dialog
      open={kind !== null}
      onDismiss={onDismiss}
      initialFocus={() => close.current}
      returnFocus={returnFocus}
      className={secret ? 'night-radio' : 'sheet'}
      backdropClassName="backdrop"
      viewportClassName="viewport"
    >
      <header className="row">
        {!secret && <Logo />}
        <Dialog.Title render={<h2 />}>{secret ? '零号电台' : '玩法说明'}</Dialog.Title>
        {secret && <span>FM 00.0</span>}
        <Dialog.Close aria-label="关闭" ref={close}>
          <Icon name="close" />
        </Dialog.Close>
      </header>
      {secret ? (
        <>
          <SecretStation />
          <Dialog.Close className="night-back">返回广播</Dialog.Close>
        </>
      ) : (
        <div className="sheet-body" tabIndex={0}>
          <TuningExample />
        </div>
      )}
    </Dialog>
  );
}
