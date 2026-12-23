import { useEffect, useState } from 'react';
import type { RadioSignal } from '../../motion';

export function Nameplate({
  signal,
  onSecret,
}: {
  signal: RadioSignal;
  onSecret: (button: HTMLButtonElement) => void;
}) {
  const [taps, setTaps] = useState(0);
  useEffect(() => {
    if (!taps) return;
    const timeout = setTimeout(() => setTaps(0), 1800);
    return () => clearTimeout(timeout);
  }, [taps]);
  return (
    <header className="nameplate row">
      <h1 id="title">
        <button
          type="button"
          className="call-sign row"
          aria-haspopup="dialog"
          title="轻按三次，搜寻隐藏电台"
          disabled={signal.locked}
          data-taps={taps || undefined}
          onClick={(event) => {
            if (taps < 2) setTaps(taps + 1);
            else {
              setTaps(0);
              onSecret(event.currentTarget);
            }
          }}
        >
          <i className="stripes" aria-hidden="true" />
          调频广播
        </button>
      </h1>
      <span className="model">FM-06</span>
      <div className="lamps row" aria-hidden="true">
        <span className="row" title="发射" data-lit={signal.light === 'tx' && 'tx'}>
          <i />
          TX
        </span>
        <span className="row" title="接收" data-lit={signal.light === 'rx' && 'rx'}>
          <i />
          RX
        </span>
      </div>
      <div className="grille" aria-hidden="true" />
    </header>
  );
}
