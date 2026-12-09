import React from 'react';
import type { AssetAnalysis } from '../lib/quantEngine';
import { fmtBRL, fmtPct } from '../lib/quantEngine';
import { RegimeLabel, SignalLabel } from './Badges';

interface MultiAssetRadarProps {
  analyses: Record<string, AssetAnalysis>;
  activeTicker: string;
  onSelectTicker: (ticker: string) => void;
}

export const MultiAssetRadar: React.FC<MultiAssetRadarProps> = ({
  analyses,
  activeTicker,
  onSelectTicker,
}) => {
  const tickers = Object.keys(analyses);

  return (
    <section id="radar" className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">
            Radar Comparativo Multi-Ativo (Desconto vs. Média, Distância até P80 e Sinal)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Clique em qualquer linha para carregar os gráficos, matriz de Markov e faixas detalhadas do ativo.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
          {tickers.length} ativos monitorados
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-[#090d16] text-slate-400 font-medium border-b border-slate-800">
            <tr>
              <th className="py-3 px-3">Ativo</th>
              <th className="py-3 px-3 text-right">Último Preço</th>
              <th className="py-3 px-3 text-right">Desc. vs. Média</th>
              <th className="py-3 px-3 text-right">Dist. até P80</th>
              <th className="py-3 px-3 text-center">Regime Atual</th>
              <th className="py-3 px-3 text-right">Prob. Alta (t+1)</th>
              <th className="py-3 px-3 text-right">RSI (7)</th>
              <th className="py-3 px-3 text-right text-emerald-400">Faixa Compra</th>
              <th className="py-3 px-3 text-right text-rose-400">Faixa Venda</th>
              <th className="py-3 px-3 text-center">Sinal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
            {tickers.map((tk) => {
              const a = analyses[tk];
              const m = a.metrics;
              const isCurrent = tk === activeTicker;

              const discColor =
                m.discountVsMeanPct <= -5
                  ? 'text-emerald-400 font-semibold'
                  : m.discountVsMeanPct >= 5
                    ? 'text-rose-400'
                    : 'text-slate-300';

              const p80Color =
                m.distToP80Pct >= 15
                  ? 'text-emerald-400 font-semibold'
                  : m.distToP80Pct <= 0
                    ? 'text-rose-400'
                    : 'text-cyan-300';

              const rsiColor =
                m.rsi <= 35
                  ? 'text-emerald-400 font-semibold'
                  : m.rsi >= 65
                    ? 'text-rose-400 font-semibold'
                    : 'text-cyan-300';

              return (
                <tr
                  key={tk}
                  onClick={() => onSelectTicker(tk)}
                  className={`cursor-pointer transition-colors ${
                    isCurrent ? 'bg-blue-950/35' : 'hover:bg-slate-800/45'
                  }`}
                >
                  <td className="py-3 px-3 font-bold text-white">
                    {tk}
                    <span className="block font-sans text-[10px] font-normal text-slate-400">
                      {a.frequency}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-white">
                    R$ {fmtBRL(m.lastClose)}
                  </td>
                  <td className={`py-3 px-3 text-right ${discColor}`}>
                    {fmtPct(m.discountVsMeanPct, 1, true)}
                  </td>
                  <td className={`py-3 px-3 text-right ${p80Color}`}>
                    {fmtPct(m.distToP80Pct, 1, true)}
                  </td>
                  <td className="py-3 px-3 text-center font-sans">
                    <RegimeLabel regime={m.regime} code={m.regimeCode} />
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                    {fmtPct(m.probBullNext * 100, 1)}
                  </td>
                  <td className={`py-3 px-3 text-right ${rsiColor}`}>{m.rsi.toFixed(1)}</td>
                  <td className="py-3 px-3 text-right text-emerald-300 whitespace-nowrap">
                    R$ {fmtBRL(a.zones.buyLow)} – {fmtBRL(a.zones.buyHigh)}
                  </td>
                  <td className="py-3 px-3 text-right text-rose-300 whitespace-nowrap">
                    R$ {fmtBRL(a.zones.sellLow)} – {fmtBRL(a.zones.sellHigh)}
                  </td>
                  <td className="py-3 px-3 text-center font-sans">
                    <SignalLabel signalType={a.zones.signalType} label={a.zones.signalShort} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
