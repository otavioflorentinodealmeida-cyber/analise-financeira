import React from 'react';
import type { RegimeCode, SignalType } from '../lib/quantEngine';

export function RegimeLabel({ regime, code }: { regime: string; code: RegimeCode }) {
  const styles: Record<RegimeCode, string> = {
    BULL_STABLE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    BULL_VOL: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    CRISIS: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    NEUTRAL: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  };
  return (
    <span
      className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-medium border ${styles[code]}`}
    >
      {regime}
    </span>
  );
}

export function SignalLabel({ signalType, label }: { signalType: SignalType; label: string }) {
  const styles: Record<SignalType, string> = {
    BUY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    SELL: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    HOLD: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  };
  return (
    <span
      className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${styles[signalType]}`}
    >
      {label}
    </span>
  );
}
