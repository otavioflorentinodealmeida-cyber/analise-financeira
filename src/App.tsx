import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { PRESET_ASSETS, type AssetDataset, type OhlcvBar } from './data/presetAssets';
import {
  analyzeAsset,
  computeCapitalAllocation,
  fmtBRL,
  fmtPct,
  parseCsvBars,
  type AssetAnalysis,
  type EntryMode,
  type HorizonMode,
  type ModelParams,
} from './lib/quantEngine';
import { RegimeLabel, SignalLabel } from './components/Badges';
import { QuantCharts } from './components/QuantCharts';
import { MarkovMatrixPanel } from './components/MarkovMatrixPanel';
import { CapitalAllocator } from './components/CapitalAllocator';
import { MultiAssetRadar } from './components/MultiAssetRadar';
import { HistoryAndScenarioPanel } from './components/HistoryAndScenarioPanel';

const STORAGE_KEY = 'quant_regime_b3_state_v1';

const DEFAULT_PARAMS: ModelParams = {
  windowK: 5,
  horizonN: 6,
  bandMult: 1.5,
  crisisThreshold: -4.5,
};

interface PersistedState {
  activeTicker: string;
  assets: Record<string, AssetDataset>;
  params: ModelParams;
  capitalAmount: number;
  horizonMode: HorizonMode;
  entryMode: EntryMode;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.assets && Object.keys(parsed.assets).length > 0) {
        const activeTicker =
          parsed.activeTicker && parsed.assets[parsed.activeTicker]
            ? parsed.activeTicker
            : Object.keys(parsed.assets)[0];
        return {
          activeTicker,
          assets: parsed.assets,
          params: { ...DEFAULT_PARAMS, ...(parsed.params || {}) },
          capitalAmount:
            typeof parsed.capitalAmount === 'number' && parsed.capitalAmount >= 0
              ? parsed.capitalAmount
              : 5000,
          horizonMode: parsed.horizonMode || 'medium',
          entryMode: parsed.entryMode || 'tranches',
        };
      }
    }
  } catch {
    // Fallback to clean presets if storage is corrupted
  }
  return {
    activeTicker: 'KLBN11',
    assets: JSON.parse(JSON.stringify(PRESET_ASSETS)) as Record<string, AssetDataset>,
    params: { ...DEFAULT_PARAMS },
    capitalAmount: 5000,
    horizonMode: 'medium',
    entryMode: 'tranches',
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [assets, setAssets] = useState<Record<string, AssetDataset>>(initial.assets);
  const [activeTicker, setActiveTicker] = useState<string>(initial.activeTicker);
  const [params, setParams] = useState<ModelParams>(initial.params);
  const [capitalAmount, setCapitalAmount] = useState<number>(initial.capitalAmount);
  const [horizonMode, setHorizonMode] = useState<HorizonMode>(initial.horizonMode);
  const [entryMode, setEntryMode] = useState<EntryMode>(initial.entryMode);
  const [mcSeed, setMcSeed] = useState<number>(42);
  const [csvFeedback, setCsvFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist workspace state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        activeTicker,
        assets,
        params,
        capitalAmount,
        horizonMode,
        entryMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [activeTicker, assets, params, capitalAmount, horizonMode, entryMode]);

  const analyses = useMemo<Record<string, AssetAnalysis>>(() => {
    const out: Record<string, AssetAnalysis> = {};
    Object.keys(assets).forEach((tk) => {
      out[tk] = analyzeAsset(assets[tk], params, mcSeed);
    });
    return out;
  }, [assets, params, mcSeed]);

  const activeAnalysis = analyses[activeTicker] || analyses[Object.keys(analyses)[0]];

  const allocation = useMemo(
    () => computeCapitalAllocation(analyses, capitalAmount, horizonMode, entryMode),
    [analyses, capitalAmount, horizonMode, entryMode],
  );

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const parsedBars = parseCsvBars(text);
      if (parsedBars.length < 2) {
        setCsvFeedback({
          type: 'err',
          text: `Não foi possível extrair pregões válidos de "${file.name}". Verifique o formato Investing.com (Data, Último, Abertura, Máxima, Mínima, Vol., Var%).`,
        });
        return;
      }

      // Derive ticker from filename if it matches e.g. PETR4.csv, else update active ticker
      const nameToken = file.name
        .replace(/\.[^.]+$/, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      const looksLikeTicker = /^[A-Z]{4}\d{1,2}$/.test(nameToken);
      const targetTicker = looksLikeTicker ? nameToken : activeTicker;

      setAssets((prev) => ({
        ...prev,
        [targetTicker]: {
          ticker: targetTicker,
          companyName: prev[targetTicker]?.companyName || `CSV Importado (${targetTicker})`,
          frequency: `CSV (${parsedBars.length}p)`,
          periodsPerYear: parsedBars.length > 40 ? 252 : 12,
          bars: parsedBars,
        },
      }));
      setActiveTicker(targetTicker);
      setCsvFeedback({
        type: 'ok',
        text: `${parsedBars.length} pregões carregados em ${targetTicker} a partir de "${file.name}".`,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddSimulatedBar = (bar: OhlcvBar) => {
    setAssets((prev) => {
      const curr = prev[activeTicker];
      if (!curr) return prev;
      return {
        ...prev,
        [activeTicker]: {
          ...curr,
          bars: [...curr.bars, bar],
        },
      };
    });
  };

  const handleClearSimulated = () => {
    setAssets((prev) => {
      const curr = prev[activeTicker];
      if (!curr) return prev;
      const filtered = curr.bars.filter((b) => !b.isSimulated);
      if (filtered.length === 0) return prev;
      return {
        ...prev,
        [activeTicker]: {
          ...curr,
          bars: filtered,
        },
      };
    });
  };

  const handleResetAll = () => {
    setAssets(JSON.parse(JSON.stringify(PRESET_ASSETS)) as Record<string, AssetDataset>);
    setActiveTicker('KLBN11');
    setParams({ ...DEFAULT_PARAMS });
    setCapitalAmount(5000);
    setHorizonMode('medium');
    setEntryMode('tranches');
    setMcSeed(42);
    setCsvFeedback(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const tickers = Object.keys(assets);
  const m = activeAnalysis.metrics;
  const z = activeAnalysis.zones;

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-slate-100">
      {/* Top Bar: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#090d16]/95 backdrop-blur border-b border-slate-800/90">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#alocador"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            QuantRegime B3
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
            <a
              href="#alocador"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Alocador
            </a>
            <a
              href="#graficos"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Gráficos
            </a>
            <a
              href="#markov"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Markov
            </a>
            <a
              href="#radar"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Radar
            </a>
            <a
              href="#historico"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Histórico
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <input
              ref={fileInputRef}
              id="csv-upload"
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar CSV
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Workspace Toolbar: Asset Tabs + Quantitative Parameters */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div
              id="asset-tabs"
              className="inline-flex flex-wrap p-1 rounded-lg bg-[#090d16] border border-slate-800 gap-1"
            >
              {tickers.map((tk) => {
                const isActive = tk === activeTicker;
                return (
                  <button
                    key={tk}
                    type="button"
                    onClick={() => setActiveTicker(tk)}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {tk}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-400">
              <span className="text-slate-200 font-medium">{activeAnalysis.companyName}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono">{activeAnalysis.frequency}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-slate-300">
              <span className="whitespace-nowrap">Janela (k):</span>
              <input
                type="number"
                min={2}
                max={15}
                value={params.windowK}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    windowK: Math.max(2, Math.min(15, Number(e.target.value) || 5)),
                  }))
                }
                className="w-14 px-2 py-1 rounded-md bg-[#090d16] border border-slate-700 font-mono tabular-nums text-white text-center focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex items-center gap-2 text-slate-300">
              <span className="whitespace-nowrap">Horizonte (N):</span>
              <input
                type="number"
                min={1}
                max={24}
                value={params.horizonN}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    horizonN: Math.max(1, Math.min(24, Number(e.target.value) || 6)),
                  }))
                }
                className="w-14 px-2 py-1 rounded-md bg-[#090d16] border border-slate-700 font-mono tabular-nums text-white text-center focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex items-center gap-2 text-slate-300">
              <span className="whitespace-nowrap">Banda σ:</span>
              <input
                type="number"
                min={0.5}
                max={3.5}
                step={0.1}
                value={params.bandMult}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    bandMult: Math.max(0.5, Math.min(3.5, Number(e.target.value) || 1.5)),
                  }))
                }
                className="w-16 px-2 py-1 rounded-md bg-[#090d16] border border-slate-700 font-mono tabular-nums text-white text-center focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex items-center gap-2 text-slate-300">
              <span className="whitespace-nowrap">Limiar Crise (%):</span>
              <input
                type="number"
                min={-25}
                max={-1}
                step={0.5}
                value={params.crisisThreshold}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    crisisThreshold: Math.min(-1, Math.max(-25, Number(e.target.value) || -4.5)),
                  }))
                }
                className="w-16 px-2 py-1 rounded-md bg-[#090d16] border border-slate-700 font-mono tabular-nums text-white text-center focus:outline-none focus:border-blue-500"
              />
            </label>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Padrão
            </button>
          </div>
        </section>

        {csvFeedback && (
          <div
            className={`px-4 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-4 ${
              csvFeedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
            }`}
          >
            <span>{csvFeedback.text}</span>
            <button
              type="button"
              onClick={() => setCsvFeedback(null)}
              className="text-slate-300 hover:text-white font-medium whitespace-nowrap"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Active Asset KPI Grid (4 columns) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">
              Último Fechamento · {m.lastDate}
            </div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              R$ {fmtBRL(m.lastClose)}
            </div>
            <div
              className={`text-xs font-mono tabular-nums mt-1 ${
                m.discountVsMeanPct <= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {fmtPct(m.discountVsMeanPct, 1, true)} vs. Média (R$ {fmtBRL(m.meanHist)})
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Regime Atual &amp; RSI (7)</div>
            <div className="mt-2">
              <RegimeLabel regime={m.regime} code={m.regimeCode} />
            </div>
            <div className="text-xs font-mono tabular-nums text-cyan-300 mt-2">
              RSI(7): {m.rsi.toFixed(1)} · Vol. Anual: {m.lastVolAnn.toFixed(1)}%
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Faixa Operacional (P20 / P80)</div>
            <div className="text-sm font-semibold text-emerald-400 font-mono tabular-nums mt-1.5">
              Compra: R$ {fmtBRL(z.buyLow)} – {fmtBRL(z.buyHigh)}
            </div>
            <div className="text-sm font-semibold text-rose-400 font-mono tabular-nums mt-1">
              Venda: R$ {fmtBRL(z.sellLow)} – {fmtBRL(z.sellHigh)}
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Prob. Alta (t+1) &amp; Potencial P80</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
              {fmtPct(m.probBullNext * 100, 1)}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-300 mt-1">
              Dist. até P80: {fmtPct(m.distToP80Pct, 1, true)}
            </div>
          </div>
        </section>

        {/* Quantitative Decision Panel */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
              <span className="font-mono font-semibold text-white">{activeAnalysis.ticker}</span>
              <span aria-hidden="true">·</span>
              <span>{activeAnalysis.frequency}</span>
              <span aria-hidden="true">·</span>
              <SignalLabel signalType={z.signalType} label={`${z.signalShort} (Score ${z.score})`} />
            </div>
            <h1 className="text-lg font-semibold text-white">{z.signalTitle}</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Zona de Compra:{' '}
              <strong className="font-mono tabular-nums text-emerald-400">
                R$ {fmtBRL(z.buyLow)} – R$ {fmtBRL(z.buyHigh)}
              </strong>{' '}
              · Zona de Realização:{' '}
              <strong className="font-mono tabular-nums text-rose-400">
                R$ {fmtBRL(z.sellLow)} – R$ {fmtBRL(z.sellHigh)}
              </strong>{' '}
              · Referência de Proteção (Stop):{' '}
              <strong className="font-mono tabular-nums text-amber-300">
                R$ {fmtBRL(z.stopPrice)}
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-6 px-4 py-3 rounded-lg bg-[#090d16] border border-slate-800 text-xs font-mono tabular-nums shrink-0">
            <div>
              <div className="text-slate-400 font-sans">π Alta (Longo Prazo)</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                {fmtPct(activeAnalysis.markov.pi1 * 100, 1)}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div>
              <div className="text-slate-400 font-sans">π Queda (Longo Prazo)</div>
              <div className="text-sm font-semibold text-rose-400 mt-0.5">
                {fmtPct(activeAnalysis.markov.pi0 * 100, 1)}
              </div>
            </div>
          </div>
        </section>

        {/* Capital Allocator */}
        <CapitalAllocator
          capitalAmount={capitalAmount}
          horizonMode={horizonMode}
          entryMode={entryMode}
          activeTicker={activeTicker}
          allocation={allocation}
          onChangeCapital={setCapitalAmount}
          onChangeHorizon={setHorizonMode}
          onChangeEntryMode={setEntryMode}
          onSelectTicker={setActiveTicker}
        />

        {/* Interactive Canvas Charts */}
        <QuantCharts
          analysis={activeAnalysis}
          onResimulate={() => setMcSeed((s) => s + 17)}
        />

        {/* Markov Transition Matrix & Regime Breakdown */}
        <MarkovMatrixPanel analysis={activeAnalysis} />

        {/* Multi-Asset Comparison Radar */}
        <MultiAssetRadar
          analyses={analyses}
          activeTicker={activeTicker}
          onSelectTicker={setActiveTicker}
        />

        {/* Scenario Simulator & Historical Series */}
        <HistoryAndScenarioPanel
          analysis={activeAnalysis}
          onAddBar={handleAddSimulatedBar}
          onClearSimulated={handleClearSimulated}
        />
      </main>

      <footer className="border-t border-slate-800/80 py-5 px-4 text-center text-xs text-slate-500">
        Aviso Educacional: Este analisador utiliza modelos estatísticos históricos (Cadeias de Markov, percentis P20/P80, bandas de volatilidade, RSI e Monte Carlo) para fins educativos e de pesquisa quantitativa. Não constitui recomendação de investimento.
      </footer>
    </div>
  );
}
