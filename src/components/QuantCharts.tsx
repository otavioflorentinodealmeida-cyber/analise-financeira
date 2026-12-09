import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AssetAnalysis, RegimeCode } from '../lib/quantEngine';
import { fmtBRL, fmtPct } from '../lib/quantEngine';

interface QuantChartsProps {
  analysis: AssetAnalysis;
  onResimulate: () => void;
}

type SecondaryMode = 'vol' | 'rsi';

const REGIME_FILL: Record<RegimeCode, string> = {
  BULL_STABLE: 'rgba(16, 185, 129, 0.07)',
  BULL_VOL: 'rgba(6, 182, 212, 0.08)',
  NEUTRAL: 'rgba(245, 158, 11, 0.06)',
  CRISIS: 'rgba(244, 63, 94, 0.10)',
};

export const QuantCharts: React.FC<QuantChartsProps> = ({ analysis, onResimulate }) => {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const secCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [secHoverIdx, setSecHoverIdx] = useState<number | null>(null);
  const [secondaryMode, setSecondaryMode] = useState<SecondaryMode>('vol');
  const [showBands, setShowBands] = useState(true);
  const [containerWidth, setContainerWidth] = useState(800);

  // Observe container resize so Canvas redraws cleanly
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas || !canvas.parentElement) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    obs.observe(canvas.parentElement);
    return () => obs.disconnect();
  }, []);

  // Draw Main Chart (Historical Price + Regimes + MA/Bands + P20/P80 + Monte Carlo Cone)
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const hist = analysis.enriched;
    const cone = analysis.cone;
    if (hist.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, canvas.parentElement?.clientWidth || containerWidth);
    const height = 350;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 22, right: 20, bottom: 32, left: 62 };
    const plotW = Math.max(40, width - pad.left - pad.right);
    const plotH = Math.max(40, height - pad.top - pad.bottom);

    const bandVals = showBands ? hist.flatMap((r) => [r.upperBand, r.lowerBand]) : [];
    const coneVals = cone.flatMap((c) => [c.p10, c.p50, c.p90]);
    const allVals = [
      ...hist.map((r) => r.close),
      ...hist.map((r) => r.ma),
      ...bandVals,
      ...coneVals,
      analysis.metrics.p20,
      analysis.metrics.p80,
    ].filter((v) => Number.isFinite(v) && v > 0);

    const minVal = Math.min(...allVals) * 0.965;
    const maxVal = Math.max(...allVals) * 1.035;
    const span = Math.max(0.01, maxVal - minVal);

    const totalPoints = hist.length + cone.length;
    const totalSteps = Math.max(1, totalPoints - 1);
    const getX = (idx: number) => pad.left + (idx / totalSteps) * plotW;
    const getY = (val: number) => pad.top + plotH - ((val - minVal) / span) * plotH;

    // 1. Regime background bands for historical bars
    const stepW = plotW / totalSteps;
    hist.forEach((row, i) => {
      const xLeft = i === 0 ? pad.left : getX(i) - stepW / 2;
      const xRight = i === hist.length - 1 ? getX(i) + stepW / 2 : getX(i) + stepW / 2;
      ctx.fillStyle = REGIME_FILL[row.regimeCode];
      ctx.fillRect(xLeft, pad.top, Math.max(1, xRight - xLeft), plotH);
    });

    // Future projection region tint
    if (cone.length > 0) {
      const splitX = getX(hist.length - 1);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.04)';
      ctx.fillRect(splitX, pad.top, pad.left + plotW - splitX, plotH);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(splitX, pad.top);
      ctx.lineTo(splitX, pad.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Horizontal grid lines & Y-axis labels
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    for (let g = 0; g <= 4; g++) {
      const v = minVal + (span * g) / 4;
      const y = getY(v);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      ctx.fillText(`R$${v.toFixed(2)}`, pad.left - 8, y + 3.5);
    }

    // 3. P80 (Venda) and P20 (Compra) horizontal levels
    const drawHorizontalZone = (priceLevel: number, color: string, label: string, labelOffsetY: number) => {
      const y = getY(priceLevel);
      if (y < pad.top || y > pad.top + plotH) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, pad.left + 6, y + labelOffsetY);
      ctx.restore();
    };
    drawHorizontalZone(
      analysis.metrics.p80,
      'rgba(251, 113, 133, 0.85)',
      `P80 Venda R$${analysis.metrics.p80.toFixed(2)}`,
      -5,
    );
    drawHorizontalZone(
      analysis.metrics.p20,
      'rgba(52, 211, 153, 0.85)',
      `P20 Compra R$${analysis.metrics.p20.toFixed(2)}`,
      12,
    );

    // 4. Volatility bands envelope
    if (showBands && hist.length > 1) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.beginPath();
      hist.forEach((row, i) => {
        const x = getX(i);
        const y = getY(row.upperBand);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      for (let i = hist.length - 1; i >= 0; i--) {
        ctx.lineTo(getX(i), getY(hist[i].lowerBand));
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      hist.forEach((row, i) => {
        const x = getX(i);
        const y = getY(row.upperBand);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.beginPath();
      hist.forEach((row, i) => {
        const x = getX(i);
        const y = getY(row.lowerBand);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Moving Average line
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    hist.forEach((row, i) => {
      const x = getX(i);
      const y = getY(row.ma);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // 6. Monte Carlo Cone (P10-P90, P25-P75, P50 median)
    if (cone.length > 0) {
      const baseIdx = hist.length - 1;
      const baseX = getX(baseIdx);
      const baseY = getY(analysis.metrics.lastClose);

      // P10-P90 fan
      ctx.fillStyle = 'rgba(251, 191, 36, 0.11)';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      cone.forEach((c, idx) => ctx.lineTo(getX(baseIdx + idx + 1), getY(c.p90)));
      for (let idx = cone.length - 1; idx >= 0; idx--) {
        ctx.lineTo(getX(baseIdx + idx + 1), getY(cone[idx].p10));
      }
      ctx.closePath();
      ctx.fill();

      // P25-P75 inner fan
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      cone.forEach((c, idx) => ctx.lineTo(getX(baseIdx + idx + 1), getY(c.p75)));
      for (let idx = cone.length - 1; idx >= 0; idx--) {
        ctx.lineTo(getX(baseIdx + idx + 1), getY(cone[idx].p25));
      }
      ctx.closePath();
      ctx.fill();

      // P50 median
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      cone.forEach((c, idx) => ctx.lineTo(getX(baseIdx + idx + 1), getY(c.p50)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 7. Historical close series
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    hist.forEach((row, i) => {
      const x = getX(i);
      const y = getY(row.close);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Dots on last point and crisis points
    hist.forEach((row, i) => {
      if (row.regimeCode === 'CRISIS' || i === hist.length - 1) {
        const x = getX(i);
        const y = getY(row.close);
        ctx.fillStyle = row.regimeCode === 'CRISIS' ? '#fb7185' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(x, y, i === hist.length - 1 ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 8. X-axis labels (sparse ticks)
    ctx.fillStyle = '#64748b';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const tickIndices = new Set<number>([
      0,
      Math.floor((hist.length - 1) / 2),
      hist.length - 1,
      totalPoints - 1,
    ]);
    tickIndices.forEach((idx) => {
      if (idx < 0 || idx >= totalPoints) return;
      const x = getX(idx);
      const label = idx < hist.length ? hist[idx].date.slice(0, 5) : `t+${idx - hist.length + 1}`;
      ctx.fillText(label, x, height - 10);
    });

    // 9. Hover crosshair
    if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < totalPoints) {
      const x = getX(hoverIdx);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      const yVal =
        hoverIdx < hist.length ? hist[hoverIdx].close : cone[hoverIdx - hist.length].p50;
      const y = getY(yVal);
      ctx.fillStyle = hoverIdx < hist.length ? '#38bdf8' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, [analysis, containerWidth, hoverIdx, showBands]);

  // Draw Secondary Chart (Var% + Annualized Vol OR RSI 7)
  useEffect(() => {
    const canvas = secCanvasRef.current;
    if (!canvas) return;
    const hist = analysis.enriched;
    if (hist.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, canvas.parentElement?.clientWidth || containerWidth);
    const height = 195;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 18, right: 48, bottom: 26, left: 62 };
    const plotW = Math.max(40, width - pad.left - pad.right);
    const plotH = Math.max(40, height - pad.top - pad.bottom);

    const totalSteps = Math.max(1, hist.length - 1);
    const getX = (idx: number) => pad.left + (idx / totalSteps) * plotW;

    if (secondaryMode === 'vol') {
      const pcts = hist.map((r) => r.pctChange);
      const maxAbsPct = Math.max(5, ...pcts.map((p) => Math.abs(p))) * 1.15;
      const getPctY = (val: number) =>
        pad.top + plotH / 2 - (val / maxAbsPct) * (plotH / 2);

      const vols = hist.map((r) => r.volAnn);
      const maxVol = Math.max(20, ...vols) * 1.15;
      const getVolY = (val: number) => pad.top + plotH - (val / maxVol) * plotH;

      // Zero line
      const zeroY = getPctY(0);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, zeroY);
      ctx.lineTo(width - pad.right, zeroY);
      ctx.stroke();

      // Left axis labels (Var%)
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(`+${maxAbsPct.toFixed(0)}%`, pad.left - 8, pad.top + 8);
      ctx.fillText(`0%`, pad.left - 8, zeroY + 3);
      ctx.fillText(`-${maxAbsPct.toFixed(0)}%`, pad.left - 8, pad.top + plotH);

      // Right axis labels (Vol%)
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'left';
      ctx.fillText(`${maxVol.toFixed(0)}%`, width - pad.right + 6, pad.top + 8);
      ctx.fillText(`0%`, width - pad.right + 6, pad.top + plotH);

      // Bars for Var%
      const barW = Math.max(4, Math.min(18, (plotW / hist.length) * 0.56));
      hist.forEach((row, i) => {
        const x = getX(i) - barW / 2;
        const yVal = getPctY(row.pctChange);
        const top = Math.min(zeroY, yVal);
        const h = Math.max(1.5, Math.abs(yVal - zeroY));
        ctx.fillStyle =
          row.pctChange >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.6)';
        ctx.fillRect(x, top, barW, h);
      });

      // Line for Annualized Volatility
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      hist.forEach((row, i) => {
        const x = getX(i);
        const y = getVolY(row.volAnn);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    } else {
      // RSI (7) Mode
      const getRsiY = (val: number) => pad.top + plotH - (val / 100) * plotH;

      [30, 50, 70].forEach((lvl) => {
        const y = getRsiY(lvl);
        ctx.strokeStyle =
          lvl === 30
            ? 'rgba(52, 211, 153, 0.55)'
            : lvl === 70
              ? 'rgba(251, 113, 133, 0.55)'
              : 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(String(lvl), pad.left - 8, y + 3);
      });

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      hist.forEach((row, i) => {
        const x = getX(i);
        const y = getRsiY(row.rsi);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    if (secHoverIdx !== null && secHoverIdx >= 0 && secHoverIdx < hist.length) {
      const x = getX(secHoverIdx);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
    }

    ctx.restore();
  }, [analysis, containerWidth, secondaryMode, secHoverIdx]);

  const handleMainMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padLeft = 62;
    const padRight = 20;
    const plotW = Math.max(40, rect.width - padLeft - padRight);
    const totalPoints = analysis.enriched.length + analysis.cone.length;
    const relX = e.clientX - rect.left - padLeft;
    const ratio = Math.max(0, Math.min(1, relX / plotW));
    setHoverIdx(Math.round(ratio * (totalPoints - 1)));
  };

  const handleSecMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = secCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padLeft = 62;
    const padRight = 48;
    const plotW = Math.max(40, rect.width - padLeft - padRight);
    const relX = e.clientX - rect.left - padLeft;
    const ratio = Math.max(0, Math.min(1, relX / plotW));
    setSecHoverIdx(Math.round(ratio * (analysis.enriched.length - 1)));
  };

  const histLen = analysis.enriched.length;
  const activeHistHover = hoverIdx !== null && hoverIdx < histLen ? analysis.enriched[hoverIdx] : null;
  const activeConeHover =
    hoverIdx !== null && hoverIdx >= histLen ? analysis.cone[hoverIdx - histLen] : null;
  const activeConeProb =
    hoverIdx !== null && hoverIdx >= histLen
      ? analysis.markov.horizonProbs[hoverIdx - histLen]
      : null;
  const secHoverBar = secHoverIdx !== null ? analysis.enriched[secHoverIdx] : null;

  return (
    <section id="graficos" className="space-y-4">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
          <div>
            <h2 className="text-base font-semibold text-white">
              Série Histórica, Regimes & Cone de Monte Carlo — {analysis.ticker}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              1.000 trajetórias condicionadas à matriz de Markov · Bandas de volatilidade · Zonas P20 e P80
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBands((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                showBands
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {showBands ? 'Ocultar Bandas σ' : 'Exibir Bandas σ'}
            </button>
            <button
              type="button"
              onClick={onResimulate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Re-simular Monte Carlo
            </button>
          </div>
        </div>

        {/* Live inspection readout bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs font-mono tabular-nums border-b border-slate-800/60 min-h-[38px]">
          {activeHistHover ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
              <span className="text-white font-semibold">{activeHistHover.date}</span>
              <span>Fech: R$ {fmtBRL(activeHistHover.close)}</span>
              <span className={activeHistHover.pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                Var: {fmtPct(activeHistHover.pctChange, 2, true)}
              </span>
              <span className="text-amber-300">MA: R$ {fmtBRL(activeHistHover.ma)}</span>
              <span className="text-sky-300">Vol.Anual: {activeHistHover.volAnn.toFixed(1)}%</span>
              <span className="text-cyan-300">RSI(7): {activeHistHover.rsi.toFixed(1)}</span>
              <span className="text-slate-200">{activeHistHover.regime}</span>
            </div>
          ) : activeConeHover ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
              <span className="text-amber-300 font-semibold">Projeção t+{activeConeHover.step}</span>
              <span className="text-rose-300">P10: R$ {fmtBRL(activeConeHover.p10)}</span>
              <span className="text-amber-300 font-semibold">Mediana P50: R$ {fmtBRL(activeConeHover.p50)}</span>
              <span className="text-emerald-300">P90: R$ {fmtBRL(activeConeHover.p90)}</span>
              {activeConeProb && (
                <span className="text-sky-300">Prob. Alta: {fmtPct(activeConeProb.probBull * 100, 1)}</span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-400">
              <span className="text-sky-300">― Fechamento</span>
              <span className="text-amber-300">- - Média Móvel &amp; Mediana P50</span>
              <span className="text-emerald-400">- - P20 Compra</span>
              <span className="text-rose-400">- - P80 Venda</span>
              <span className="text-slate-500">Passe o mouse sobre o gráfico para inspecionar</span>
            </div>
          )}
        </div>

        <div className="mt-3 w-full">
          <canvas
            ref={mainCanvasRef}
            onMouseMove={handleMainMove}
            onMouseLeave={() => setHoverIdx(null)}
            className="w-full block cursor-crosshair"
          />
        </div>
      </div>

      {/* Secondary Chart: Var% + Annualized Volatility or RSI */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {secondaryMode === 'vol'
                ? 'Variação por Pregão (Var%) e Volatilidade Realizada Anualizada'
                : 'Índice de Força Relativa — RSI (7 períodos)'}
            </h3>
            {secHoverBar ? (
              <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5">
                {secHoverBar.date} · Var:{' '}
                <span className={secHoverBar.pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(secHoverBar.pctChange, 2, true)}
                </span>{' '}
                · Vol. Anualizada: <span className="text-sky-300">{secHoverBar.volAnn.toFixed(1)}%</span> · RSI(7):{' '}
                <span className="text-cyan-300">{secHoverBar.rsi.toFixed(1)}</span>
              </p>
            ) : (
              <p className="text-xs text-slate-400 mt-0.5">
                {secondaryMode === 'vol'
                  ? 'Barras indicam retorno percentual; linha azul indica σ̂ anualizada móvel.'
                  : 'Faixas de sobrevenda (≤30) e sobrecompra (≥70) para calibragem de entradas.'}
              </p>
            )}
          </div>

          <div className="inline-flex p-1 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setSecondaryMode('vol')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                secondaryMode === 'vol' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Var% &amp; Volatilidade
            </button>
            <button
              type="button"
              onClick={() => setSecondaryMode('rsi')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                secondaryMode === 'rsi' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              RSI (7)
            </button>
          </div>
        </div>

        <div className="mt-2 w-full">
          <canvas
            ref={secCanvasRef}
            onMouseMove={handleSecMove}
            onMouseLeave={() => setSecHoverIdx(null)}
            className="w-full block cursor-crosshair"
          />
        </div>
      </div>
    </section>
  );
};
