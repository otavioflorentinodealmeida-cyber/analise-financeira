import React from 'react';
import type { AssetAnalysis, RegimeCode } from '../lib/quantEngine';
import { fmtBRL, fmtPct } from '../lib/quantEngine';

interface MarkovMatrixPanelProps {
  analysis: AssetAnalysis;
}

const REGIME_LABELS: { code: RegimeCode; name: string; desc: string; barColor: string }[] = [
  {
    code: 'BULL_STABLE',
    name: 'Alta Estável',
    desc: 'Fechamento ≥ MA com baixa pressão vendedora',
    barColor: 'bg-emerald-500',
  },
  {
    code: 'BULL_VOL',
    name: 'Alta Volátil',
    desc: 'Momento > +3% com volatilidade anualizada > 35%',
    barColor: 'bg-cyan-500',
  },
  {
    code: 'NEUTRAL',
    name: 'Transição / Neutro',
    desc: 'Consolidação lateral sem gatilho extremo',
    barColor: 'bg-amber-500',
  },
  {
    code: 'CRISIS',
    name: 'Crise / Estresse',
    desc: 'Choque agudo de retorno ou momento ≤ −8%',
    barColor: 'bg-rose-500',
  },
];

export const MarkovMatrixPanel: React.FC<MarkovMatrixPanelProps> = ({ analysis }) => {
  const { markov, cone, enriched, ticker } = analysis;
  const totalBars = Math.max(1, enriched.length);

  return (
    <section id="markov" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 1. Transition Matrix 2x2 & Stationary Distribution */}
      <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Matriz de Transição de Markov (P) — {ticker}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Probabilidades condicionais de transição entre pregões de Alta (Var ≥ 0%) e Queda (Var &lt; 0%).
          </p>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-800">
          <table className="w-full text-xs text-center border-collapse font-mono tabular-nums">
            <thead className="bg-[#090d16] text-slate-400 font-sans border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 text-left">Estado Atual \ Próximo</th>
                <th className="py-2.5 px-3 text-emerald-400">Alta (t+1)</th>
                <th className="py-2.5 px-3 text-rose-400">Queda (t+1)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-3 text-left font-sans font-medium text-slate-200">
                  Vindo de Alta
                </td>
                <td className="py-3 px-3 bg-emerald-500/10 text-emerald-300 font-semibold">
                  {fmtPct(markov.pAA * 100, 1)}
                  <span className="block text-[10px] font-normal text-slate-400">
                    ({markov.counts.aa}x)
                  </span>
                </td>
                <td className="py-3 px-3 bg-rose-500/5 text-rose-300">
                  {fmtPct(markov.pAQ * 100, 1)}
                  <span className="block text-[10px] font-normal text-slate-400">
                    ({markov.counts.aq}x)
                  </span>
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 text-left font-sans font-medium text-slate-200">
                  Vindo de Queda
                </td>
                <td className="py-3 px-3 bg-emerald-500/5 text-emerald-300 font-semibold">
                  {fmtPct(markov.pQA * 100, 1)}
                  <span className="block text-[10px] font-normal text-slate-400">
                    ({markov.counts.qa}x)
                  </span>
                </td>
                <td className="py-3 px-3 bg-rose-500/10 text-rose-300">
                  {fmtPct(markov.pQQ * 100, 1)}
                  <span className="block text-[10px] font-normal text-slate-400">
                    ({markov.counts.qq}x)
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Distribuição Estacionária (Longo Prazo)</span>
            <span className="font-mono tabular-nums text-slate-200">
              π Alta <strong className="text-emerald-400">{fmtPct(markov.pi1 * 100, 1)}</strong> · π Queda{' '}
              <strong className="text-rose-400">{fmtPct(markov.pi0 * 100, 1)}</strong>
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden bg-rose-500/30 flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${Math.max(2, Math.min(98, markov.pi1 * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Horizon Step Projections (Markov + Monte Carlo quantiles) */}
      <div className="lg:col-span-4 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Projeção por Horizonte (t+1 até t+{cone.length})
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Probabilidade de alta via potência de matriz Pⁿ e faixas P10 / P50 / P90 de Monte Carlo.
          </p>
        </div>

        <div className="overflow-y-auto max-h-[235px] rounded-lg border border-slate-800">
          <table className="w-full text-xs text-right border-collapse font-mono tabular-nums">
            <thead className="bg-[#090d16] text-slate-400 font-sans border-b border-slate-800 sticky top-0">
              <tr>
                <th className="py-2 px-2.5 text-left">Passo</th>
                <th className="py-2 px-2.5 text-emerald-400">Prob. Alta</th>
                <th className="py-2 px-2.5 text-rose-300">P10</th>
                <th className="py-2 px-2.5 text-amber-300">P50</th>
                <th className="py-2 px-2.5 text-emerald-300">P90</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {cone.map((c, idx) => {
                const prob = markov.horizonProbs[idx]?.probBull ?? markov.pi1;
                return (
                  <tr key={c.step} className="hover:bg-slate-800/35">
                    <td className="py-2 px-2.5 text-left text-slate-300">t+{c.step}</td>
                    <td className="py-2 px-2.5 text-emerald-400 font-semibold">
                      {fmtPct(prob * 100, 1)}
                    </td>
                    <td className="py-2 px-2.5 text-slate-300">R$ {fmtBRL(c.p10)}</td>
                    <td className="py-2 px-2.5 text-amber-300 font-semibold">R$ {fmtBRL(c.p50)}</td>
                    <td className="py-2 px-2.5 text-slate-300">R$ {fmtBRL(c.p90)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Historical Regime Distribution */}
      <div className="lg:col-span-3 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">Frequência de Regimes</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Distribuição histórica nos {enriched.length} pregões analisados.
          </p>
        </div>

        <div className="space-y-3">
          {REGIME_LABELS.map((item) => {
            const count = markov.regimeCounts[item.code] || 0;
            const pct = (count / totalBars) * 100;
            return (
              <div key={item.code} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{item.name}</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {count} ({pct.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${item.barColor} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-500">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
