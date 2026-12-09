import type { AssetDataset, OhlcvBar } from '../data/presetAssets';

export type RegimeCode = 'BULL_STABLE' | 'BULL_VOL' | 'NEUTRAL' | 'CRISIS';
export type SignalType = 'BUY' | 'HOLD' | 'SELL';
export type HorizonMode = 'short' | 'medium' | 'long';
export type EntryMode = 'single' | 'tranches';

export interface ModelParams {
  windowK: number;
  horizonN: number;
  bandMult: number;
  crisisThreshold: number; // negative % e.g. -4.5
}

export interface EnrichedBar extends OhlcvBar {
  pctChange: number;
  logRet: number;
  ma: number;
  upperBand: number;
  lowerBand: number;
  volAnn: number;
  rsi: number;
  momK: number;
  regime: string;
  regimeCode: RegimeCode;
}

export interface HorizonStepProb {
  step: number;
  probBull: number;
  probBear: number;
}

export interface MonteCarloPoint {
  step: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface MarkovSummary {
  pAA: number;
  pAQ: number;
  pQA: number;
  pQQ: number;
  counts: { aa: number; aq: number; qa: number; qq: number };
  pi0: number;
  pi1: number;
  horizonProbs: HorizonStepProb[];
  regimeCounts: Record<RegimeCode, number>;
}

export interface AssetAnalysis {
  ticker: string;
  companyName: string;
  frequency: string;
  periodsPerYear: number;
  enriched: EnrichedBar[];
  markov: MarkovSummary;
  metrics: {
    meanHist: number;
    minHist: number;
    maxHist: number;
    p20: number;
    p80: number;
    discountVsMeanPct: number;
    distToP80Pct: number;
    avgVol: number;
    lastClose: number;
    lastDate: string;
    lastPctChange: number;
    lastVolAnn: number;
    rsi: number;
    regime: string;
    regimeCode: RegimeCode;
    probBullNext: number;
  };
  zones: {
    buyLow: number;
    buyHigh: number;
    sellLow: number;
    sellHigh: number;
    stopPrice: number;
    signalType: SignalType;
    signalShort: string;
    signalTitle: string;
    score: number;
  };
  cone: MonteCarloPoint[];
}

export interface AllocationRow {
  ticker: string;
  companyName: string;
  weightPct: number;
  targetCapital: number;
  deployNow: number;
  refPrice: number;
  totalShares: number;
  standardLots: number;
  fractionalShares: number;
  estCost: number;
  assetResidual: number;
  tranchePlan: string;
  signalShort: string;
  signalType: SignalType;
  regimeCode: RegimeCode;
  regime: string;
}

export interface CapitalAllocationSummary {
  rows: AllocationRow[];
  totalCap: number;
  totalAllocated: number;
  totalCashResidual: number;
  immediateResidual: number;
  futureTranchesReserve: number;
}

export function fmtBRL(val: number): string {
  if (!Number.isFinite(val)) return '--';
  return val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtPct(val: number, decimals = 1, signed = false): string {
  if (!Number.isFinite(val)) return '--';
  const prefix = signed && val > 0 ? '+' : '';
  return `${prefix}${val.toFixed(decimals)}%`;
}

export function quantile(sortedArr: number[], q: number): number {
  if (!Array.isArray(sortedArr) || sortedArr.length === 0) return 0;
  const pos = (sortedArr.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sortedArr[base + 1] !== undefined) {
    return sortedArr[base] + rest * (sortedArr[base + 1] - sortedArr[base]);
  }
  return sortedArr[base];
}

// Seeded PRNG (Mulberry32) so Monte Carlo paths are reproducible per seed and re-simulable on demand
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function analyzeAsset(
  asset: AssetDataset,
  params: ModelParams,
  mcSeed = 42,
): AssetAnalysis {
  const bars = Array.isArray(asset.bars) ? asset.bars : [];
  const n = bars.length;
  const winK = Math.max(2, Math.min(15, Number(params.windowK) || 5));
  const horizonN = Math.max(1, Math.min(24, Number(params.horizonN) || 6));
  const bandMult = Math.max(0.5, Math.min(3.5, Number(params.bandMult) || 1.5));
  const crisisThresh = Number.isFinite(params.crisisThreshold) ? params.crisisThreshold : -4.5;
  const periodsPerYear = Number(asset.periodsPerYear) || 12;

  const sortedCloses = [...bars.map((b) => Number(b.close) || 0)].sort((a, b) => a - b);
  const meanHist = sortedCloses.reduce((a, b) => a + b, 0) / Math.max(1, sortedCloses.length);
  const p15 = quantile(sortedCloses, 0.15);
  const p20 = quantile(sortedCloses, 0.20);
  const p25 = quantile(sortedCloses, 0.25);
  const p75 = quantile(sortedCloses, 0.75);
  const p80 = quantile(sortedCloses, 0.80);
  const p85 = quantile(sortedCloses, 0.85);
  const minHist = sortedCloses[0] || 0;
  const maxHist = sortedCloses[sortedCloses.length - 1] || 0;

  const regimeCounts: Record<RegimeCode, number> = {
    BULL_STABLE: 0,
    BULL_VOL: 0,
    NEUTRAL: 0,
    CRISIS: 0,
  };

  const enriched: EnrichedBar[] = bars.map((b, idx) => {
    const close = Number(b.close) || 0;
    const prevClose = idx > 0 ? Number(bars[idx - 1].close) || close : close;
    const logRet = idx > 0 && prevClose > 0 && close > 0 ? Math.log(close / prevClose) : 0;

    const startIdx = Math.max(0, idx - winK + 1);
    const sliceCloses = bars.slice(startIdx, idx + 1).map((x) => Number(x.close) || 0);
    const ma = sliceCloses.reduce((a, c) => a + c, 0) / Math.max(1, sliceCloses.length);
    const variance =
      sliceCloses.reduce((acc, c) => acc + Math.pow(c - ma, 2), 0) / Math.max(1, sliceCloses.length);
    const stdPrice = Math.sqrt(variance);

    const sliceRets: number[] = [];
    for (let j = Math.max(1, idx - winK + 1); j <= idx; j++) {
      const cPrev = Number(bars[j - 1].close) || 0;
      const cCurr = Number(bars[j].close) || 0;
      if (cPrev > 0 && cCurr > 0) sliceRets.push(Math.log(cCurr / cPrev));
    }
    const retMean = sliceRets.length > 0 ? sliceRets.reduce((a, r) => a + r, 0) / sliceRets.length : 0;
    const retVar =
      sliceRets.length > 1
        ? sliceRets.reduce((acc, r) => acc + Math.pow(r - retMean, 2), 0) / (sliceRets.length - 1)
        : 0;
    const volAnn = Math.sqrt(retVar) * Math.sqrt(periodsPerYear) * 100;

    // RSI (7 periods)
    const rsiPeriod = 7;
    let gains = 0;
    let losses = 0;
    let countRsi = 0;
    for (let j = Math.max(1, idx - rsiPeriod + 1); j <= idx; j++) {
      const diff = (Number(bars[j].close) || 0) - (Number(bars[j - 1].close) || 0);
      if (diff > 0) gains += diff;
      else losses += Math.abs(diff);
      countRsi++;
    }
    const avgGain = countRsi > 0 ? gains / countRsi : 0;
    const avgLoss = countRsi > 0 ? losses / countRsi : 0;
    const rsi = avgLoss === 0 ? (avgGain > 0 ? 100 : 50) : 100 - 100 / (1 + avgGain / avgLoss);

    const pctChange =
      typeof b.pct === 'number' && Number.isFinite(b.pct)
        ? b.pct
        : idx > 0 && prevClose > 0
          ? ((close / prevClose) - 1) * 100
          : 0;

    const momK =
      idx >= winK && (Number(bars[idx - winK].close) || 0) > 0
        ? ((close / Number(bars[idx - winK].close)) - 1) * 100
        : ((close / (Number(bars[0].close) || close || 1)) - 1) * 100;

    let regime = 'Transição / Neutro';
    let regimeCode: RegimeCode = 'NEUTRAL';
    if (pctChange <= crisisThresh || momK <= -8) {
      regime = 'Crise / Estresse';
      regimeCode = 'CRISIS';
    } else if (momK > 3 && volAnn > 35) {
      regime = 'Alta Volátil';
      regimeCode = 'BULL_VOL';
    } else if (close >= ma && pctChange >= -1.5) {
      regime = 'Alta Estável';
      regimeCode = 'BULL_STABLE';
    }

    regimeCounts[regimeCode]++;

    return {
      ...b,
      close,
      pctChange,
      logRet,
      ma,
      upperBand: ma + bandMult * stdPrice,
      lowerBand: Math.max(0.01, ma - bandMult * stdPrice),
      volAnn,
      rsi,
      momK,
      regime,
      regimeCode,
    };
  });

  // 2-state Markov Transition Matrix (Alta: pctChange >= 0 vs Queda: pctChange < 0)
  let aa = 0;
  let aq = 0;
  let qa = 0;
  let qq = 0;
  for (let i = 1; i < enriched.length; i++) {
    const prevBull = enriched[i - 1].pctChange >= 0;
    const currBull = enriched[i].pctChange >= 0;
    if (prevBull && currBull) aa++;
    else if (prevBull && !currBull) aq++;
    else if (!prevBull && currBull) qa++;
    else qq++;
  }

  const pAA = aa + aq > 0 ? aa / (aa + aq) : 0.5;
  const pAQ = aa + aq > 0 ? aq / (aa + aq) : 0.5;
  const pQA = qa + qq > 0 ? qa / (qa + qq) : 0.5;
  const pQQ = qa + qq > 0 ? qq / (qa + qq) : 0.5;

  const denomPi = pQA + pAQ;
  const pi1 = denomPi > 0 ? pQA / denomPi : 0.5;
  const pi0 = 1 - pi1;

  const last = enriched[n - 1] || {
    close: 0,
    date: '--',
    pctChange: 0,
    volAnn: 25,
    rsi: 50,
    regime: 'Transição / Neutro',
    regimeCode: 'NEUTRAL' as RegimeCode,
    upperBand: 0,
    lowerBand: 0,
  };

  const currBullState = last.pctChange >= 0 ? 1 : 0;
  let stateVec = currBullState === 1 ? [0, 1] : [1, 0]; // [probBear, probBull]
  const horizonProbs: HorizonStepProb[] = [];
  for (let h = 1; h <= horizonN; h++) {
    const nextBear = stateVec[0] * pQQ + stateVec[1] * pAQ;
    const nextBull = stateVec[0] * pQA + stateVec[1] * pAA;
    stateVec = [nextBear, nextBull];
    horizonProbs.push({ step: h, probBull: nextBull, probBear: nextBear });
  }

  const discountVsMeanPct = meanHist > 0 ? ((last.close / meanHist) - 1) * 100 : 0;
  const distToP80Pct = last.close > 0 ? ((p80 / last.close) - 1) * 100 : 0;

  const buyLow = Math.max(0.01, Math.min(p15, p20, last.lowerBand > 0 ? last.lowerBand : p20));
  const buyHigh = Math.max(buyLow, Math.min(p25, p20 * 1.03));
  const sellLow = Math.max(buyHigh * 1.02, Math.min(p75, p80));
  const sellHigh = Math.max(sellLow, Math.max(p80, p85, last.upperBand || p80));
  const stopPrice = Math.max(0.01, Math.min(minHist * 0.96, buyLow * 0.94));

  let score = 0;
  if (last.close <= p20) score += 35;
  else if (last.close <= meanHist) score += 15;
  else if (last.close >= p80) score -= 35;
  else score -= 10;

  if (last.rsi <= 35) score += 25;
  else if (last.rsi >= 68) score -= 25;

  if ((horizonProbs[0]?.probBull ?? pi1) >= 0.55) score += 15;
  else if ((horizonProbs[0]?.probBull ?? pi1) <= 0.40) score -= 10;

  if (last.regimeCode === 'CRISIS' && last.rsi <= 40) score += 10;

  let signalType: SignalType = 'HOLD';
  let signalShort = 'Aguardar';
  let signalTitle = 'Zona Neutra / Aguardar Confirmação';
  if (score >= 25) {
    signalType = 'BUY';
    signalShort = 'Comprar';
    signalTitle = 'Zona Favorável de Compra / Acumulação';
  } else if (score <= -25) {
    signalType = 'SELL';
    signalShort = 'Realizar';
    signalTitle = 'Zona de Resistência / Realizar Parcial';
  }

  // 1,000 Markov-conditioned Monte Carlo simulations
  const validRets = enriched.slice(1).map((x) => x.logRet).filter((r) => Number.isFinite(r));
  const globalMu = validRets.length > 0 ? validRets.reduce((a, r) => a + r, 0) / validRets.length : 0;
  const globalSigma =
    validRets.length > 1
      ? Math.sqrt(validRets.reduce((acc, r) => acc + Math.pow(r - globalMu, 2), 0) / (validRets.length - 1))
      : 0.04;

  // Conditional regime stats (Alta vs Queda) blended with global moments for stability
  const bullRets = enriched.slice(1).filter((x) => x.pctChange >= 0).map((x) => x.logRet);
  const bearRets = enriched.slice(1).filter((x) => x.pctChange < 0).map((x) => x.logRet);
  const calcStats = (arr: number[]) => {
    if (arr.length < 3) return { mu: globalMu, sigma: globalSigma };
    const m = arr.reduce((a, b) => a + b, 0) / arr.length;
    const s = Math.sqrt(arr.reduce((acc, r) => acc + Math.pow(r - m, 2), 0) / (arr.length - 1));
    return {
      mu: 0.5 * m + 0.5 * globalMu,
      sigma: Math.max(0.008, 0.6 * s + 0.4 * globalSigma),
    };
  };
  const bullStats = calcStats(bullRets);
  const bearStats = calcStats(bearRets);

  // Condition volatility slightly on current regime (crisis raises initial vol dispersion)
  const crisisVolBoost = last.regimeCode === 'CRISIS' ? 1.15 : 1.0;

  const numSims = 1000;
  const rng = createRng(mcSeed + asset.ticker.split('').reduce((a, c) => a + c.charCodeAt(0), 0));

  const pathPrices = new Float64Array(numSims).fill(Math.max(0.01, last.close));
  const pathStates = new Uint8Array(numSims).fill(currBullState);
  const cone: MonteCarloPoint[] = [];

  for (let step = 1; step <= horizonN; step++) {
    const stepPrices: number[] = new Array(numSims);
    for (let s = 0; s < numSims; s++) {
      // Transition Markov state
      const uTrans = rng();
      const isBull = pathStates[s] === 1;
      const nextIsBull = isBull ? uTrans < pAA : uTrans < pQA;
      pathStates[s] = nextIsBull ? 1 : 0;

      const stats = nextIsBull ? bullStats : bearStats;
      const u1 = Math.max(1e-7, rng());
      const u2 = rng();
      const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);

      const stepSigma = stats.sigma * (step <= 2 ? crisisVolBoost : 1.0);
      const drift = stats.mu - 0.5 * stepSigma * stepSigma;
      const nextPrice = pathPrices[s] * Math.exp(drift + stepSigma * z);
      pathPrices[s] = nextPrice;
      stepPrices[s] = nextPrice;
    }

    stepPrices.sort((a, b) => a - b);
    cone.push({
      step,
      p10: quantile(stepPrices, 0.10),
      p25: quantile(stepPrices, 0.25),
      p50: quantile(stepPrices, 0.50),
      p75: quantile(stepPrices, 0.75),
      p90: quantile(stepPrices, 0.90),
    });
  }

  return {
    ticker: asset.ticker,
    companyName: asset.companyName,
    frequency: asset.frequency,
    periodsPerYear,
    enriched,
    markov: {
      pAA,
      pAQ,
      pQA,
      pQQ,
      counts: { aa, aq, qa, qq },
      pi0,
      pi1,
      horizonProbs,
      regimeCounts,
    },
    metrics: {
      meanHist,
      minHist,
      maxHist,
      p20,
      p80,
      discountVsMeanPct,
      distToP80Pct,
      avgVol: bars.reduce((a, b) => a + (Number(b.vol) || 0), 0) / Math.max(1, n),
      lastClose: last.close,
      lastDate: last.date,
      lastPctChange: last.pctChange,
      lastVolAnn: last.volAnn,
      rsi: last.rsi,
      regime: last.regime,
      regimeCode: last.regimeCode,
      probBullNext: horizonProbs[0]?.probBull ?? pi1,
    },
    zones: {
      buyLow,
      buyHigh,
      sellLow,
      sellHigh,
      stopPrice,
      signalType,
      signalShort,
      signalTitle,
      score,
    },
    cone,
  };
}

export function computeCapitalAllocation(
  analyses: Record<string, AssetAnalysis>,
  capitalAmount: number,
  horizonMode: HorizonMode,
  entryMode: EntryMode,
): CapitalAllocationSummary {
  const totalCap = Math.max(0, Number(capitalAmount) || 0);
  const tickers = Object.keys(analyses);

  const rawScores: Record<string, number> = {};
  tickers.forEach((tk) => {
    const a = analyses[tk];
    const m = a.metrics;
    const z = a.zones;

    const discountFactor = Math.max(-15, Math.min(25, -m.discountVsMeanPct));
    const p80Factor = Math.max(-10, Math.min(25, m.distToP80Pct * 0.6));
    const markovFactor = (m.probBullNext - 0.45) * 35;
    const rsiFactor = m.rsi <= 35 ? 18 : m.rsi >= 68 ? -15 : (50 - m.rsi) * 0.25;

    let score = 20 + z.score * 0.35;
    if (horizonMode === 'short') {
      score += markovFactor * 1.3 + rsiFactor * 1.1 + discountFactor * 0.6;
    } else if (horizonMode === 'medium') {
      score += discountFactor * 1.1 + p80Factor * 1.1 + markovFactor * 0.9 + rsiFactor * 0.8;
    } else {
      score += discountFactor * 1.4 + p80Factor * 1.3 + (m.regimeCode !== 'CRISIS' ? 8 : 4);
    }

    if (z.signalType === 'SELL') score = Math.max(4, score * 0.25);
    rawScores[tk] = Math.max(5, score);
  });

  const initialFactor = entryMode === 'tranches' ? 0.40 : 1.0;
  const sumScores = Math.max(1, tickers.reduce((acc, tk) => acc + rawScores[tk], 0));

  let totalAllocated = 0;
  let immediateResidual = 0;

  const rows: AllocationRow[] = tickers.map((tk) => {
    const a = analyses[tk];
    const m = a.metrics;
    const z = a.zones;
    const weightPct = (rawScores[tk] / sumScores) * 100;
    const targetCapital = totalCap * (weightPct / 100);
    const deployNow = targetCapital * initialFactor;

    const refPrice = m.lastClose;
    const totalShares = refPrice > 0 ? Math.floor(deployNow / refPrice) : 0;
    const standardLots = Math.floor(totalShares / 100);
    const fractionalShares = totalShares % 100;
    const estCost = totalShares * refPrice;
    const assetResidual = Math.max(0, deployNow - estCost);

    totalAllocated += estCost;
    immediateResidual += assetResidual;

    const t1Val = targetCapital * 0.40;
    const t2Val = targetCapital * 0.30;
    const t3Val = targetCapital * 0.30;
    const tranchePlan =
      entryMode === 'tranches'
        ? `T1 (Agora 40%): R$ ${fmtBRL(t1Val)} · T2 (Recuo ~R$ ${fmtBRL(z.buyHigh)}): R$ ${fmtBRL(t2Val)} · T3 (Conf./Trim.): R$ ${fmtBRL(t3Val)}`
        : `Aporte único de 100% (R$ ${fmtBRL(targetCapital)}) ao preço de referência atual.`;

    return {
      ticker: tk,
      companyName: a.companyName,
      weightPct,
      targetCapital,
      deployNow,
      refPrice,
      totalShares,
      standardLots,
      fractionalShares,
      estCost,
      assetResidual,
      tranchePlan,
      signalShort: z.signalShort,
      signalType: z.signalType,
      regimeCode: m.regimeCode,
      regime: m.regime,
    };
  });

  const futureTranchesReserve = entryMode === 'tranches' ? Math.max(0, totalCap * (1 - initialFactor)) : 0;

  return {
    rows,
    totalCap,
    totalAllocated,
    totalCashResidual: immediateResidual + futureTranchesReserve,
    immediateResidual,
    futureTranchesReserve,
  };
}

function parseLocalizedNumber(raw: string | undefined): number {
  if (!raw) return 0;
  let clean = raw.replace(/"/g, '').replace('%', '').trim();
  let multiplier = 1;
  if (clean.endsWith('B') || clean.endsWith('b')) {
    multiplier = 1000; // in Millions
    clean = clean.slice(0, -1);
  } else if (clean.endsWith('M') || clean.endsWith('m')) {
    multiplier = 1; // in Millions
    clean = clean.slice(0, -1);
  } else if (clean.endsWith('K') || clean.endsWith('k')) {
    multiplier = 0.001; // in Millions
    clean = clean.slice(0, -1);
  }

  // Handle PT-BR ("1.234,56" or "15,81") vs EN ("15.81")
  if (clean.includes(',') && clean.includes('.')) {
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes(',')) {
    clean = clean.replace(',', '.');
  }

  const parsed = parseFloat(clean);
  return Number.isFinite(parsed) ? parsed * multiplier : 0;
}

function parseFlexibleDate(raw: string): number {
  const s = raw.replace(/"/g, '').trim();
  // DD.MM.YYYY or DD/MM/YYYY
  const dmy = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  }
  const iso = Date.parse(s);
  return Number.isFinite(iso) ? iso : 0;
}

export function parseCsvBars(csvText: string): OhlcvBar[] {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  // Detect delimiter (comma vs semicolon) outside quotes
  const header = lines[0];
  const delimiter = (header.match(/;/g)?.length || 0) > (header.match(/,/g)?.length || 0) ? ';' : ',';
  const splitRegex =
    delimiter === ';' ? /;(?=(?:[^"]*"[^"]*")*[^"]*$)/ : /,(?=(?:[^"]*"[^"]*")*[^"]*$)/;

  const parsed: OhlcvBar[] = lines
    .slice(1)
    .map((line) => {
      const cols = line.split(splitRegex);
      const date = (cols[0] || '').replace(/"/g, '').trim();
      const close = parseLocalizedNumber(cols[1]);
      const open = parseLocalizedNumber(cols[2]) || close;
      const high = parseLocalizedNumber(cols[3]) || close;
      const low = parseLocalizedNumber(cols[4]) || close;
      const vol = parseLocalizedNumber(cols[5]);
      const pct = cols[6] !== undefined ? parseLocalizedNumber(cols[6]) : NaN;
      return { date, close, open, high, low, vol, pct };
    })
    .filter((b) => b.date && b.close > 0);

  if (parsed.length < 2) return [];

  // Ensure chronological order (oldest -> newest)
  const firstTs = parseFlexibleDate(parsed[0].date);
  const lastTs = parseFlexibleDate(parsed[parsed.length - 1].date);
  if (firstTs > 0 && lastTs > 0 && firstTs > lastTs) {
    parsed.reverse();
  }

  // Fill any missing pct values chronologically
  return parsed.map((b, idx) => {
    const prev = idx > 0 ? parsed[idx - 1].close : b.close;
    const computedPct = Number.isFinite(b.pct) ? b.pct : idx > 0 && prev > 0 ? ((b.close / prev) - 1) * 100 : 0;
    return { ...b, pct: computedPct };
  });
}
