import React from 'react';
import type {
  CapitalAllocationSummary,
  EntryMode,
  HorizonMode,
} from '../lib/quantEngine';
import { fmtBRL } from '../lib/quantEngine';
import { SignalLabel } from './Badges';

interface CapitalAllocatorProps {
  capitalAmount: number;
  horizonMode: HorizonMode;
  entryMode: EntryMode;
  activeTicker: string;
  allocation: CapitalAllocationSummary;
  onChangeCapital: (amount: number) => void;
  onChangeHorizon: (mode: HorizonMode) => void;
  onChangeEntryMode: (mode: EntryMode) => void;
  onSelectTicker: (ticker: string) => void;
}

const HORIZON_OPTIONS: { id: HorizonMode; title: string; sub: string; note: string }[] = [
  {
    id: 'short',
    title: 'Curto Prazo',
    sub: '1–3 meses',
    note: 'Prioriza momentum imediato, probabilidade de alta em t+1 pela cadeia de Markov e RSI sem esticamento.',
  },
  {
    id: 'medium',
    title: 'Médio Prazo',
    sub: '3–12 meses',
    note: 'Equilibra desconto frente à média histórica, potencial até o percentil P80 e dinâmica de transição de regimes.',
  },
  {
    id: 'long',
    title: 'Longo Prazo',
    sub: '12+ meses',
    note: 'Enfatiza desconto estrutural frente à média histórica, margem até P80 e estabilidade fora de crises.',
  },
];

const ENTRY_OPTIONS: { id: EntryMode; title: string; sub: string; note: string }[] = [
  {
    id: 'single',
    title: 'Aporte Único',
    sub: '100% agora',
    note: 'Aloca integralmente o capital calculado no fechamento de referência atual.',
  },
  {
    id: 'tranches',
    title: '3 Tranches',
    sub: '40% · 30% · 30%',
    note: 'Tranche 1 (40%): entrada imediata · Tranche 2 (30%): recuo próximo a P20/suporte · Tranche 3 (30%): confirmação.',
  },
];

const QUICK_AMOUNTS = [500, 1000, 5000, 10000];

export const CapitalAllocator: React.FC<CapitalAllocatorProps> = ({
  capitalAmount,
  horizonMode,
  entryMode,
  activeTicker,
  allocation,
  onChangeCapital,
  onChangeHorizon,
  onChangeEntryMode,
  onSelectTicker,
}) => {
  const activeHorizonNote = HORIZON_OPTIONS.find((h) => h.id === horizonMode)?.note ?? '';
  const activeEntryNote = ENTRY_OPTIONS.find((e) => e.id === entryMode)?.note ?? '';

  return (
    <section
      id="alocador"
      className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <p className="text-xs font-medium text-blue-400">
            Alocador Quantitativo · Lote Padrão e Fracionário B3
          </p>
          <h2 className="text-lg font-semibold text-white mt-0.5">
            Simulador de Capital (R$) e Quais Ações Comprar no Tempo
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Distribui o capital disponível entre os ativos carregados ponderando desconto vs. média, distância até P80, Markov e horizonte.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums shrink-0">
          <div>
            <div className="text-slate-400 font-sans">Alocado Agora</div>
            <div className="text-base font-semibold text-emerald-400">
              R$ {fmtBRL(allocation.totalAllocated)}
            </div>
          </div>
          {allocation.futureTranchesReserve > 0 && (
            <div>
              <div className="text-slate-400 font-sans">Reserva T2 + T3</div>
              <div className="text-base font-semibold text-sky-300">
                R$ {fmtBRL(allocation.futureTranchesReserve)}
              </div>
            </div>
          )}
          <div>
            <div className="text-slate-400 font-sans">Caixa Residual Total</div>
            <div className="text-base font-semibold text-amber-300">
              R$ {fmtBRL(allocation.totalCashResidual)}
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 1. Capital */}
        <div className="lg:col-span-4 space-y-2.5">
          <label
            htmlFor="capital-amount-input"
            className="block text-xs font-semibold text-slate-200"
          >
            1. Capital Disponível (R$)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
              R$
            </span>
            <input
              id="capital-amount-input"
              type="number"
              min={0}
              step={50}
              value={capitalAmount}
              onChange={(e) => onChangeCapital(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono tabular-nums font-semibold text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {QUICK_AMOUNTS.map((val) => {
              const isSelected = capitalAmount === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChangeCapital(val)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-mono tabular-nums font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  R$ {val.toLocaleString('pt-BR')}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Horizon */}
        <div className="lg:col-span-4 space-y-2.5">
          <span className="block text-xs font-semibold text-slate-200">
            2. Horizonte de Tempo
          </span>
          <div className="grid grid-cols-3 gap-2">
            {HORIZON_OPTIONS.map((opt) => {
              const isActive = horizonMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeHorizon(opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    isActive
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#090d16] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap">{opt.title}</div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 ${
                      isActive ? 'text-blue-300' : 'text-slate-400'
                    }`}
                  >
                    {opt.sub}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{activeHorizonNote}</p>
        </div>

        {/* 3. Entry Strategy */}
        <div className="lg:col-span-4 space-y-2.5">
          <span className="block text-xs font-semibold text-slate-200">
            3. Estratégia de Entrada no Tempo
          </span>
          <div className="grid grid-cols-2 gap-2">
            {ENTRY_OPTIONS.map((opt) => {
              const isActive = entryMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeEntryMode(opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    isActive
                      ? 'bg-emerald-600/15 border-emerald-500/60 text-white'
                      : 'bg-[#090d16] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap">{opt.title}</div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 ${
                      isActive ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {opt.sub}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{activeEntryNote}</p>
        </div>
      </div>

      {/* Execution Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-[#090d16] text-slate-400 font-medium border-b border-slate-800">
            <tr>
              <th className="py-3 px-3">Ação</th>
              <th className="py-3 px-3 text-right">% Capital</th>
              <th className="py-3 px-3 text-right">Valor Alocado</th>
              <th className="py-3 px-3 text-right">Preço Ref.</th>
              <th className="py-3 px-3 text-center">Qtd. Total (Lote 100 + Frac.)</th>
              <th className="py-3 px-3 text-right">Custo Est.</th>
              <th className="py-3 px-3 text-right">Sobra T1</th>
              <th className="py-3 px-3">Plano no Tempo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
            {allocation.rows.map((r) => {
              const isSelected = r.ticker === activeTicker;
              return (
                <tr
                  key={r.ticker}
                  onClick={() => onSelectTicker(r.ticker)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-950/35' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-3 px-3 font-sans">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-white">{r.ticker}</span>
                      <SignalLabel signalType={r.signalType} label={r.signalShort} />
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right text-blue-300 font-semibold">
                    {r.weightPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-right text-white font-semibold">
                    R$ {fmtBRL(r.deployNow)}
                    <span className="block text-[10px] font-normal text-slate-400">
                      Meta: R$ {fmtBRL(r.targetCapital)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300">
                    R$ {fmtBRL(r.refPrice)}
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    {r.totalShares > 0 ? (
                      <>
                        <span className="font-bold text-white">{r.totalShares}</span>{' '}
                        <span className="text-slate-400">
                          ({r.standardLots} lote{r.standardLots === 1 ? '' : 's'} + {r.fractionalShares} frac.)
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-500">0 ações</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                    R$ {fmtBRL(r.estCost)}
                  </td>
                  <td className="py-3 px-3 text-right text-amber-300">
                    R$ {fmtBRL(r.assetResidual)}
                  </td>
                  <td className="py-3 px-3 font-sans text-[11px] text-slate-300 min-w-[240px]">
                    {r.tranchePlan}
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
