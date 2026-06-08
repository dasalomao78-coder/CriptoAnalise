import type { Candle } from '../types';

export interface MovingAvgKpi {
  /** valor atual da média (USD) */
  value: number;
  /** preço atual ÷ média (estilo Mayer): <1 abaixo da média, >2 historicamente caro */
  multiple: number;
  /** semanas de histórico disponíveis (precisa de 200 para ser válido) */
  weeks: number;
  ready: boolean;
}

/** Chave da semana (segunda-feira como início, igual à agregação semanal do gráfico). */
function weekStartKey(ms: number): number {
  const d = new Date(ms);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - dow * 86_400_000;
}

/**
 * EMA de 200 semanas a partir das velas diárias. Reamostra para o último
 * fechamento de cada semana e aplica EMA(200) sobre essa série semanal.
 * Funciona para qualquer moeda com >= 200 semanas de histórico.
 */
export function compute200wEma(candles: Candle[], currentPrice: number): MovingAvgKpi {
  const empty = { value: 0, multiple: 0, weeks: 0, ready: false };
  if (candles.length === 0) return empty;

  const weekly: number[] = [];
  let curKey = NaN;
  for (const c of candles) {
    const k = weekStartKey(c.t);
    if (k !== curKey) { weekly.push(c.close); curKey = k; }
    else weekly[weekly.length - 1] = c.close;
  }

  const PERIOD = 200;
  const weeks = weekly.length;
  if (weeks < PERIOD) return { ...empty, weeks };

  const k = 2 / (PERIOD + 1);
  let ema = weekly.slice(0, PERIOD).reduce((a, b) => a + b, 0) / PERIOD;
  for (let i = PERIOD; i < weeks; i++) ema = weekly[i] * k + ema * (1 - k);

  return { value: ema, multiple: ema > 0 ? currentPrice / ema : 0, weeks, ready: true };
}

/**
 * Série diária da EMA de 200 semanas para plotagem no gráfico.
 * A EMA é calculada sobre fechamentos semanais mas emitida como ponto diário
 * (o valor da semana é repetido para cada dia da semana) para que a linha
 * apareça corretamente em qualquer período do gráfico.
 */
export function compute200wEmaSeries(candles: Candle[]): { time: string; value: number }[] {
  if (candles.length === 0) return [];
  const PERIOD = 200;
  const k = 2 / (PERIOD + 1);

  // fechamento semanal = último close de cada semana
  const weeklyCloses: { wk: number; close: number }[] = [];
  let curKey = NaN;
  for (const c of candles) {
    const wk = weekStartKey(c.t);
    if (wk !== curKey) { weeklyCloses.push({ wk, close: c.close }); curKey = wk; }
    else weeklyCloses[weeklyCloses.length - 1].close = c.close;
  }

  if (weeklyCloses.length < PERIOD) return [];

  // EMA por semana, mapeada pela chave de segunda-feira
  const emaByWeek = new Map<number, number>();
  let ema = weeklyCloses.slice(0, PERIOD).reduce((a, w) => a + w.close, 0) / PERIOD;
  emaByWeek.set(weeklyCloses[PERIOD - 1].wk, ema);
  for (let i = PERIOD; i < weeklyCloses.length; i++) {
    ema = weeklyCloses[i].close * k + ema * (1 - k);
    emaByWeek.set(weeklyCloses[i].wk, ema);
  }

  // emite um ponto por candle diário usando o valor EMA da sua semana
  const result: { time: string; value: number }[] = [];
  for (const c of candles) {
    const v = emaByWeek.get(weekStartKey(c.t));
    if (v != null) {
      result.push({ time: new Date(c.t).toISOString().slice(0, 10), value: v });
    }
  }
  return result;
}

/**
 * Série de preço-custo dos LTH (price / lth_mvrv) — cruzamento entre
 * os dados on-chain de MVRV e os candles de preço.
 * Representa o nível abaixo do qual os holders de longo prazo entram em prejuízo.
 */
export function computeLthCostBasisSeries(
  candles: Candle[],
  mvrvPairs: [number, number][],
): { time: string; value: number }[] {
  if (!candles.length || !mvrvPairs.length) return [];
  const priceByDate = new Map<string, number>(
    candles.map((c) => [new Date(c.t).toISOString().slice(0, 10), c.close]),
  );
  const result: { time: string; value: number }[] = [];
  for (const [ms, mvrv] of mvrvPairs) {
    if (mvrv <= 0) continue;
    const date = new Date(ms).toISOString().slice(0, 10);
    const price = priceByDate.get(date);
    if (price != null) result.push({ time: date, value: price / mvrv });
  }
  return result;
}
