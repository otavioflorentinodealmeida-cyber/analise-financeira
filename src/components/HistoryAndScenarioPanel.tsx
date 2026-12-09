import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import type { OhlcvBar } from '../data/presetAssets';
import type { AssetAnalysis } from '../lib/quantEngine';
import { fmtBRL, fmtPct } from '../lib/quantEngine';
import { RegimeLabel } from './Badges';

interface HistoryAndScenarioPanelProps {
  analysis: AssetAnalysis;
  onAddBar: (bar: OhlcvBar) => void;
  onClearSimulated: () => void;
}

export const HistoryAndScenarioPanel: React.FC<HistoryAndScenarioPanelProps> = ({
  analysis,
  onAddBar,
  onClearSimulated,
}) => {
  const lastClose = analysis.metrics.lastClose || 10;
  const [dateInput, setDateInput] = useState('10.12.2026');
  const [closeInput, setCloseInput] = useState(lastClose.toFixed(2));
  const [volInput, setVolInput] = useState(analysis.metrics.avgVol.toFixed(2));

  useEffect(() => {
    setCloseInput((analysis.metrics.lastClose || 10).toFixed(2));
    setVolInput(analysis.metrics.avgVol.toFixed(2));
  }, [analysis.ticker, analysis.metrics.lastClose, analysis.metrics.avgVol]);

  const simulatedCount = analysis.enriched.filter((b) => b.isSimulated).length;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const close = parseFloat(closeInput.replace(',', '.'));
    if (!Number.isFinite(close) || close <= 0) return;
    const vol = Math.max(0, parseFloat(volInput.replace(',', '.')) || 0);
    const pct = lastClose > 0 ? ((close / lastClose) - 1) * 100 : 0;

    onAddBar({
      date: dateInput.trim() || 'Simulado',
      close,
      open: lastClose,
      high: Math.max(lastClose, close),
      low: Math.min(lastClose, close),
      vol,
      pct,
      isSimulated: true,
    });
  };

  const handleQuickShock = (shockPct: number) => {
    const newClose = Number((lastClose * (1 + shockPct / 100)).toFixed(2));
    setCloseInput(newClose.toFixed(2));
    onAddBar({
      date: `Sim ${shockPct > 0 ? '+' : ''}${shockPct}%`,
      close: newClose,
      open: lastClose,
      high: Math.max(lastClose, newClose),
      low: Math.min(lastClose, newClose),
      vol: Number((analysis.metrics.avgVol * 1.25).toFixed(2)),
      pct: shockPct,
      isSimulated: true,
    });
  };

  return (
    <section id="historico" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Manual Scenario Builder */}
      <div className="lg:col-span-4 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Simular Novo Pregão — {analysis.ticker}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Adicione um pregão hipotético para testar mudanças de regime, matriz de Markov e alocação em tempo real.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleQuickShock(-6)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition-colors whitespace-nowrap"
          >
            <TrendingDown className="w-3.5 h-3.5" />
            Testar Queda −6%
          </button>
          <button
            type="button"
            onClick={() => handleQuickShock(6)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-colors whitespace-nowrap"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Testar Alta +6%
          </button>
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-3 pt-2 border-t border-slate-800/80">
          <div>
            <label htmlFor="sim-date" className="block text-[11px] font-medium text-slate-300 mb-1">
              Data do Pregão
            </label>
            <input
              id="sim-date"
              type="text"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              placeholder="10.12.2026"
              className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="sim-close" className="block text-[11px] font-medium text-slate-300 mb-1">
                Fechamento (R$)
              </label>
              <input
                id="sim-close"
                type="number"
                step="0.01"
                min="0.01"
                value={closeInput}
                onChange={(e) => setCloseInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label htmlFor="sim-vol" className="block text-[11px] font-medium text-slate-300 mb-1">
                Volume (M)
              </label>
              <input
                id="sim-vol"
                type="number"
                step="0.1"
                min="0"
                value={volInput}
                onChange={(e) => setVolInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Pregão
            </button>
            {simulatedCount > 0 && (
              <button
                type="button"
                onClick={onClearSimulated}
                className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Limpar ({simulatedCount})
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Full Historical Enriched Table */}
      <div className="lg:col-span-8 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">
              Série Histórica Enriquecida — {analysis.ticker}
            </h3>
            <p className="text-xs text-slate-400">
              Ordenada do pregão mais recente para o mais antigo · {analysis.enriched.length} registros.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[340px] rounded-lg border border-slate-800">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#090d16] text-slate-400 font-medium border-b border-slate-800 sticky top-0">
              <tr>
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3 text-right">Fechamento</th>
                <th className="py-2.5 px-3 text-right">Var%</th>
                <th className="py-2.5 px-3 text-right">Média Móvel</th>
                <th className="py-2.5 px-3 text-right">Vol. Anual.</th>
                <th className="py-2.5 px-3 text-right">RSI (7)</th>
                <th className="py-2.5 px-3 text-center">Regime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/75 font-mono tabular-nums">
              {[...analysis.enriched].reverse().map((row, idx) => (
                <tr
                  key={`${row.date}-${idx}`}
                  className={row.isSimulated ? 'bg-blue-950/25' : 'hover:bg-slate-800/35'}
                >
                  <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                    {row.date}
                    {row.isSimulated && (
                      <span className="ml-1.5 text-[10px] font-sans text-blue-300">(Sim)</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold text-white">
                    R$ {fmtBRL(row.close)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right ${
                      row.pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {fmtPct(row.pctChange, 2, true)}
                  </td>
                  <td className="py-2 px-3 text-right text-amber-300">R$ {fmtBRL(row.ma)}</td>
                  <td className="py-2 px-3 text-right text-sky-300">{row.volAnn.toFixed(1)}%</td>
                  <td className="py-2 px-3 text-right text-cyan-300">{row.rsi.toFixed(1)}</td>
                  <td className="py-2 px-3 text-center font-sans">
                    <RegimeLabel regime={row.regime} code={row.regimeCode} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
