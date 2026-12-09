export interface OhlcvBar {
  date: string;
  close: number;
  open: number;
  high: number;
  low: number;
  vol: number;
  pct: number;
  isSimulated?: boolean;
}

export interface AssetDataset {
  ticker: string;
  companyName: string;
  frequency: string;
  periodsPerYear: number;
  bars: OhlcvBar[];
}

export const PRESET_ASSETS: Record<string, AssetDataset> = {
  KLBN11: {
    ticker: 'KLBN11',
    companyName: 'Klabin S.A. (Unit)',
    frequency: 'Mensal (24m)',
    periodsPerYear: 12,
    bars: [
      { date: '01.01.2025', close: 20.30, open: 20.99, high: 21.55, low: 19.11, vol: 97.55, pct: -3.28 },
      { date: '01.02.2025', close: 17.88, open: 20.31, high: 20.53, low: 17.78, vol: 83.34, pct: -11.90 },
      { date: '01.03.2025', close: 16.92, open: 18.18, high: 18.53, low: 16.65, vol: 91.62, pct: -5.40 },
      { date: '01.04.2025', close: 16.80, open: 16.95, high: 17.64, low: 15.83, vol: 129.58, pct: -0.70 },
      { date: '01.05.2025', close: 16.80, open: 16.80, high: 18.21, low: 16.29, vol: 106.85, pct: 0.00 },
      { date: '01.06.2025', close: 16.92, open: 16.91, high: 17.61, low: 16.01, vol: 109.69, pct: 0.76 },
      { date: '01.07.2025', close: 17.06, open: 17.04, high: 18.15, low: 16.25, vol: 98.92, pct: 0.81 },
      { date: '01.08.2025', close: 17.21, open: 17.17, high: 17.84, low: 16.40, vol: 88.39, pct: 0.85 },
      { date: '01.09.2025', close: 16.77, open: 17.29, high: 17.61, low: 16.43, vol: 115.55, pct: -2.54 },
      { date: '01.10.2025', close: 16.77, open: 16.77, high: 17.16, low: 16.01, vol: 127.29, pct: 0.00 },
      { date: '01.11.2025', close: 16.73, open: 16.87, high: 17.47, low: 16.12, vol: 97.08, pct: -0.24 },
      { date: '01.12.2025', close: 18.76, open: 16.71, high: 18.97, low: 16.57, vol: 133.70, pct: 12.14 },
      { date: '01.01.2026', close: 19.16, open: 18.79, high: 19.80, low: 18.13, vol: 110.35, pct: 2.13 },
      { date: '01.02.2026', close: 20.56, open: 19.16, high: 21.25, low: 18.88, vol: 124.64, pct: 7.31 },
      { date: '01.03.2026', close: 19.51, open: 20.45, high: 20.66, low: 18.35, vol: 100.75, pct: -5.11 },
      { date: '01.04.2026', close: 17.48, open: 19.51, high: 19.86, low: 17.34, vol: 114.99, pct: -10.40 },
      { date: '01.05.2026', close: 16.67, open: 17.56, high: 18.37, low: 16.10, vol: 116.84, pct: -4.63 },
      { date: '01.06.2026', close: 16.74, open: 16.80, high: 17.61, low: 16.37, vol: 108.87, pct: 0.42 },
      { date: '01.07.2026', close: 18.25, open: 16.66, high: 18.60, low: 16.61, vol: 97.00, pct: 9.02 },
      { date: '01.08.2026', close: 18.90, open: 18.38, high: 19.30, low: 17.25, vol: 114.63, pct: 3.56 },
      { date: '01.09.2026', close: 18.11, open: 18.90, high: 19.81, low: 17.85, vol: 111.67, pct: -4.18 },
      { date: '01.10.2026', close: 17.20, open: 18.19, high: 19.22, low: 16.79, vol: 174.42, pct: -5.02 },
      { date: '01.11.2026', close: 16.76, open: 17.12, high: 18.29, low: 16.36, vol: 118.76, pct: -2.56 },
      { date: '01.12.2026', close: 15.14, open: 16.72, high: 16.94, low: 15.12, vol: 36.35, pct: -9.67 },
    ],
  },
  CPFE3: {
    ticker: 'CPFE3',
    companyName: 'CPFL Energia S.A.',
    frequency: 'Mensal (24m)',
    periodsPerYear: 12,
    bars: [
      { date: '01.01.2025', close: 34.38, open: 31.59, high: 34.67, low: 30.80, vol: 35.90, pct: 8.83 },
      { date: '01.02.2025', close: 35.08, open: 34.48, high: 36.05, low: 33.06, vol: 49.67, pct: 2.04 },
      { date: '01.03.2025', close: 37.70, open: 35.26, high: 39.23, low: 34.48, vol: 49.03, pct: 7.47 },
      { date: '01.04.2025', close: 38.19, open: 37.68, high: 40.19, low: 35.33, vol: 35.20, pct: 1.30 },
      { date: '01.05.2025', close: 40.49, open: 38.15, high: 41.48, low: 36.80, vol: 29.44, pct: 6.02 },
      { date: '01.06.2025', close: 40.86, open: 40.57, high: 41.61, low: 39.20, vol: 22.18, pct: 0.91 },
      { date: '01.07.2025', close: 37.91, open: 40.96, high: 41.29, low: 37.01, vol: 25.67, pct: -7.22 },
      { date: '01.08.2025', close: 39.37, open: 38.31, high: 40.77, low: 37.39, vol: 32.12, pct: 3.85 },
      { date: '01.09.2025', close: 39.40, open: 39.50, high: 40.56, low: 37.44, vol: 29.59, pct: 0.08 },
      { date: '01.10.2025', close: 41.60, open: 39.44, high: 41.92, low: 37.71, vol: 29.47, pct: 5.58 },
      { date: '01.11.2025', close: 48.77, open: 42.04, high: 49.29, low: 41.00, vol: 49.76, pct: 17.24 },
      { date: '01.12.2025', close: 53.29, open: 48.87, high: 53.91, low: 46.84, vol: 46.22, pct: 9.27 },
      { date: '01.01.2026', close: 51.46, open: 53.79, high: 56.35, low: 49.03, vol: 42.15, pct: -3.43 },
      { date: '01.02.2026', close: 50.35, open: 51.45, high: 53.54, low: 49.20, vol: 34.88, pct: -2.16 },
      { date: '01.03.2026', close: 48.76, open: 49.82, high: 52.35, low: 45.52, vol: 40.40, pct: -3.16 },
      { date: '01.04.2026', close: 48.93, open: 48.93, high: 57.21, low: 46.78, vol: 47.39, pct: 0.35 },
      { date: '01.05.2026', close: 43.39, open: 48.90, high: 49.95, low: 42.34, vol: 45.29, pct: -11.32 },
      { date: '01.06.2026', close: 44.78, open: 43.34, high: 45.77, low: 42.21, vol: 31.28, pct: 3.20 },
      { date: '01.07.2026', close: 46.14, open: 44.55, high: 47.88, low: 43.88, vol: 25.60, pct: 3.04 },
      { date: '01.08.2026', close: 44.54, open: 46.32, high: 47.34, low: 40.24, vol: 33.56, pct: -3.47 },
      { date: '01.09.2026', close: 45.51, open: 44.94, high: 47.77, low: 43.47, vol: 40.87, pct: 2.18 },
      { date: '01.10.2026', close: 41.90, open: 45.98, high: 52.92, low: 41.00, vol: 56.38, pct: -7.93 },
      { date: '01.11.2026', close: 44.55, open: 41.99, high: 49.05, low: 41.12, vol: 37.63, pct: 6.32 },
      { date: '01.12.2026', close: 42.51, open: 45.03, high: 45.20, low: 42.19, vol: 9.72, pct: -4.58 },
    ],
  },
  CMIG4: {
    ticker: 'CMIG4',
    companyName: 'CEMIG PN',
    frequency: 'Mensal (24m)',
    periodsPerYear: 12,
    bars: [
      { date: '01.01.2025', close: 10.96, open: 11.10, high: 11.49, low: 10.22, vol: 279.73, pct: -1.35 },
      { date: '01.02.2025', close: 11.13, open: 10.94, high: 11.51, low: 10.75, vol: 209.88, pct: 1.55 },
      { date: '01.03.2025', close: 10.26, open: 11.27, high: 11.56, low: 10.23, vol: 305.35, pct: -7.82 },
      { date: '01.04.2025', close: 10.95, open: 10.18, high: 11.11, low: 9.76, vol: 352.12, pct: 6.73 },
      { date: '01.05.2025', close: 10.84, open: 10.33, high: 11.34, low: 10.07, vol: 266.21, pct: -1.00 },
      { date: '01.06.2025', close: 10.80, open: 10.84, high: 11.00, low: 10.23, vol: 224.95, pct: -0.37 },
      { date: '01.07.2025', close: 10.33, open: 10.85, high: 11.27, low: 10.09, vol: 240.70, pct: -4.35 },
      { date: '01.08.2025', close: 11.11, open: 10.42, high: 11.23, low: 10.09, vol: 232.12, pct: 7.55 },
      { date: '01.09.2025', close: 11.15, open: 11.06, high: 11.53, low: 10.75, vol: 189.81, pct: 0.36 },
      { date: '01.10.2025', close: 11.34, open: 11.18, high: 11.54, low: 10.45, vol: 216.17, pct: 1.70 },
      { date: '01.11.2025', close: 11.50, open: 11.40, high: 12.23, low: 10.92, vol: 195.46, pct: 1.41 },
      { date: '01.12.2025', close: 11.20, open: 11.51, high: 11.86, low: 10.80, vol: 241.08, pct: -2.61 },
      { date: '01.01.2026', close: 11.48, open: 11.22, high: 11.85, low: 10.61, vol: 301.41, pct: 2.50 },
      { date: '01.02.2026', close: 12.07, open: 11.54, high: 12.50, low: 11.23, vol: 216.56, pct: 5.14 },
      { date: '01.03.2026', close: 12.61, open: 12.02, high: 12.71, low: 11.33, vol: 308.26, pct: 4.47 },
      { date: '01.04.2026', close: 12.54, open: 12.64, high: 13.87, low: 11.92, vol: 363.98, pct: -0.56 },
      { date: '01.05.2026', close: 10.76, open: 12.30, high: 12.67, low: 10.50, vol: 304.50, pct: -14.19 },
      { date: '01.06.2026', close: 10.87, open: 11.05, high: 11.27, low: 10.56, vol: 336.37, pct: 1.02 },
      { date: '01.07.2026', close: 11.27, open: 10.73, high: 11.59, low: 10.52, vol: 240.75, pct: 3.68 },
      { date: '01.08.2026', close: 10.63, open: 11.26, high: 11.39, low: 9.81, vol: 328.34, pct: -5.64 },
      { date: '01.09.2026', close: 11.16, open: 10.71, high: 11.72, low: 10.53, vol: 329.71, pct: 4.94 },
      { date: '01.10.2026', close: 10.07, open: 11.20, high: 12.33, low: 9.81, vol: 479.49, pct: -9.77 },
      { date: '01.11.2026', close: 11.47, open: 10.01, high: 11.77, low: 9.86, vol: 281.60, pct: 13.90 },
      { date: '01.12.2026', close: 11.20, open: 11.50, high: 11.57, low: 10.92, vol: 90.90, pct: -2.35 },
    ],
  },
  BBAS3: {
    ticker: 'BBAS3',
    companyName: 'Banco do Brasil ON',
    frequency: 'Diário (22p)',
    periodsPerYear: 252,
    bars: [
      { date: '09.11.2026', close: 17.02, open: 17.31, high: 17.39, low: 16.73, vol: 41.42, pct: -0.64 },
      { date: '10.11.2026', close: 17.10, open: 17.04, high: 17.17, low: 16.82, vol: 27.69, pct: 0.47 },
      { date: '11.11.2026', close: 16.89, open: 17.13, high: 17.31, low: 16.89, vol: 29.42, pct: -1.23 },
      { date: '12.11.2026', close: 15.48, open: 15.00, high: 15.67, low: 14.72, vol: 146.45, pct: -8.35 },
      { date: '13.11.2026', close: 15.10, open: 15.48, high: 15.60, low: 14.98, vol: 85.57, pct: -2.45 },
      { date: '16.11.2026', close: 14.95, open: 15.08, high: 15.14, low: 14.57, vol: 70.75, pct: -0.99 },
      { date: '17.11.2026', close: 14.62, open: 14.99, high: 15.03, low: 14.56, vol: 65.87, pct: -2.21 },
      { date: '18.11.2026', close: 14.12, open: 14.62, high: 14.72, low: 14.06, vol: 68.55, pct: -3.42 },
      { date: '19.11.2026', close: 14.30, open: 14.16, high: 14.50, low: 14.02, vol: 65.96, pct: 1.27 },
      { date: '23.11.2026', close: 14.20, open: 14.20, high: 14.48, low: 14.12, vol: 35.33, pct: -0.70 },
      { date: '24.11.2026', close: 14.18, open: 14.31, high: 14.76, low: 14.17, vol: 52.49, pct: -0.14 },
      { date: '25.11.2026', close: 14.69, open: 14.25, high: 14.79, low: 14.06, vol: 45.66, pct: 3.60 },
      { date: '26.11.2026', close: 16.54, open: 15.05, high: 16.54, low: 15.04, vol: 54.76, pct: 12.59 },
      { date: '27.11.2026', close: 16.90, open: 17.45, high: 18.60, low: 16.66, vol: 131.27, pct: 2.18 },
      { date: '30.11.2026', close: 16.68, open: 17.00, high: 17.31, low: 16.68, vol: 55.56, pct: -1.30 },
      { date: '01.12.2026', close: 17.15, open: 16.79, high: 17.54, low: 16.74, vol: 72.75, pct: 2.82 },
      { date: '02.12.2026', close: 16.32, open: 17.22, high: 17.22, low: 16.32, vol: 37.44, pct: -4.84 },
      { date: '03.12.2026', close: 15.63, open: 16.25, high: 16.38, low: 15.63, vol: 40.40, pct: -4.23 },
      { date: '04.12.2026', close: 15.33, open: 15.64, high: 15.73, low: 15.28, vol: 37.20, pct: -1.92 },
      { date: '07.12.2026', close: 15.04, open: 15.37, high: 15.63, low: 15.02, vol: 23.73, pct: -1.89 },
      { date: '08.12.2026', close: 16.16, open: 14.88, high: 16.16, low: 14.77, vol: 63.35, pct: 7.45 },
      { date: '09.12.2026', close: 15.81, open: 16.15, high: 16.21, low: 15.77, vol: 19.10, pct: -2.17 },
    ],
  },
};
