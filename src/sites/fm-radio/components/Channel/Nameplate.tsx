import { useEffect, useState } from 'react';
import type { Phase } from './useExchange';

export function Nameplate({
  phase,
  onSecret,
}: {
  phase?: Phase;
  onSecret: (button: HTMLButtonElement) => void;
}) {
  const receiving = phase === 'rx' || phase === 'printing';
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
          disabled={!!phase && phase !== 'printing'}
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
        <span className="row" title="发射" data-lit={phase === 'tx' && 'tx'}>
          <i />
          TX
        </span>
        <span className="row" title="接收" data-lit={receiving && 'rx'}>
          <i />
          RX
        </span>
      </div>
      <div className="grille" aria-hidden="true" />
    </header>
  );
}
