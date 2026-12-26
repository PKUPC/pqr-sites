import { useEffect, useState } from 'react';
import { Logo } from './Icon';

export function RadioTitle({
  disabled,
  onSecret,
}: {
  disabled: boolean;
  onSecret: (button: HTMLButtonElement) => void;
}) {
  const [taps, setTaps] = useState(0);
  useEffect(() => {
    if (!taps) return;
    const timeout = setTimeout(() => setTaps(0), 1800);
    return () => clearTimeout(timeout);
  }, [taps]);
  return (
    <h1 id="title">
      <button
        type="button"
        className="call-sign row"
        aria-haspopup="dialog"
        title="轻按三次，搜寻隐藏电台"
        disabled={disabled}
        data-taps={taps || undefined}
        onClick={(event) => {
          if (taps < 2) setTaps(taps + 1);
          else {
            setTaps(0);
            onSecret(event.currentTarget);
          }
        }}
      >
        <Logo />
        调频广播
      </button>
    </h1>
  );
}
