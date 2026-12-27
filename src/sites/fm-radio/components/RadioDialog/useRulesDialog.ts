import { useEffect, useRef, useState } from 'react';

const rulesSeenKey = 'pqr:fm-radio:rules-seen:v1';

export function useRulesDialog(preview: boolean, mainComplete: boolean) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(() => {
    // A completed save goes straight to its milestone, never two dialogs in a row.
    if (preview || mainComplete) return false;
    try {
      return localStorage.getItem(rulesSeenKey) !== '1';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!open || preview) return;
    try {
      localStorage.setItem(rulesSeenKey, '1');
    } catch {
      // The dialog remains dismissible when the browser blocks storage.
    }
  }, [open, preview]);

  return {
    trigger: { ref: button, onClick: () => setOpen(true) },
    dialog: {
      open,
      returnFocus: () => button.current,
      onDismiss: () => setOpen(false),
    },
  };
}
