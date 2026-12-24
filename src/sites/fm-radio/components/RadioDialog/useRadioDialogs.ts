import { useEffect, useRef, useState } from 'react';

const rulesSeenKey = 'pqr:fm-radio:rules-seen:v1';

export function useRadioDialogs(preview: boolean, mainComplete: boolean) {
  const secretButton = useRef<HTMLButtonElement>(null);
  const rulesButton = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<'rules' | 'secret' | null>(() => {
    // A completed save goes straight to its milestone, never two dialogs in a row.
    if (preview || mainComplete) return null;
    try {
      return localStorage.getItem(rulesSeenKey) === '1' ? null : 'rules';
    } catch {
      return 'rules';
    }
  });
  useEffect(() => {
    if (dialog !== 'rules' || preview) return;
    try {
      localStorage.setItem(rulesSeenKey, '1');
    } catch {
      // The dialog remains dismissible when the browser blocks storage.
    }
  }, [dialog, preview]);

  return {
    active: dialog !== null,
    rulesButton,
    openRules: () => setDialog('rules'),
    openSecret: (button: HTMLButtonElement) => {
      secretButton.current = button;
      setDialog('secret');
    },
    rules: {
      open: dialog === 'rules',
      returnFocus: () => rulesButton.current,
      onDismiss: () => setDialog(null),
    },
    secret: {
      open: dialog === 'secret',
      returnFocus: () => secretButton.current,
      onDismiss: () => setDialog(null),
    },
  };
}
