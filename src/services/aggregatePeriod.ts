import type { Candle, FundingRate, Period } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Retorna a data YYYY-MM-DD (UTC) do início do período que contém ts (ms). */
function periodKey(ts: number, period: Period): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth(); // 0-11
  const day = d.getUTCDate();

  switch (period) {
    case 'D':
      return `${y}-${pad(m + 1)}-${pad(day)}`;
    case 'W': {
      // segunda-feira da semana (ISO)
      const dow = d.getUTCDay(); // 0=Dom ... 6=Sáb
      const toMon = dow === 0 ? -6 : 1 - dow;
      const mon = new Date(ts + toMon * 86_400_000);
      return `${mon.getUTCFullYear()}-${pad(mon.getUTCMonth() + 1)}-${pad(mon.getUTCDate())}`;
    }
    case 'M':
      return `${y}-${pad(m + 1)}-01`;
    case 'Q':
      return `${y}-${pad(Math.floor(m / 3) * 3 + 1)}-01`;
    case 'S':
      return `${y}-${pad(m < 6 ? 1 : 7)}-01`;
    case 'Y':
      return `${y}-01-01`;
  }
}

/** Rótulo legível do período a partir da chave YYYY-MM-DD. */
export function periodLabel(key: string, period: Period): string {
  const [y, m, day] = key.split('-').map(Number);
  switch (period) {
    case 'D':
      return `${pad(day)}/${pad(m)}/${y}`;
    case 'W':
      return `Semana de ${pad(day)}/${pad(m)}/${y}`;
    case 'M':
      return `${MONTHS[m - 1]}/${y}`;
    case 'Q':
      return `T${Math.floor((m - 1) / 3) + 1} ${y}`;
    case 'S':
      return `S${m <= 6 ? 1 : 2} ${y}`;
    case 'Y':
      return `${y}`;
  }
}

// ── Tipos de retorno compatíveis com lightweight-charts ─────────────────────

export interface OHLCPoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface BarPoint {
  time: string;
  value: number;
  color: string;
}

/** Barra de volume com compra/venda em BTC para tooltip. */
export interface VolumeBar extends BarPoint {
  /** volume comprado (taker buy) no período, em BTC */
  buyBtc: number;
  /** volume vendido (taker sell) no período, em BTC */
  sellBtc: number;
}

/** Barra de funding rate com dados extras para tooltip. */
export interface FundingBar extends BarPoint {
  /** rótulo legível do período (ex: "T2 2024") */
  label: string;
  /** maior taxa individual (8h) no período, em % */
  max: number;
  /** menor taxa individual (8h) no período, em % */
  min: number;
  /** quantidade de funding rates somados */
  count: number;
}

const UP = '#22c55e99';   // emerald-500/60
const DOWN = '#ef444499'; // rose-500/60

// ── Velas diárias → candles de preço por período ────────────────────────────

/** Agrega velas diárias em candles OHLC de preço por período (Diário/Semanal/Mensal). */
export function aggregatePriceCandles(candles: Candle[], period: Period): OHLCPoint[] {
  const groups = new Map<string, { open: number; high: number; low: number; close: number }>();
  for (const c of candles) {
    const k = periodKey(c.t, period);
    const g = groups.get(k);
    if (!g) {
      groups.set(k, { open: c.open, high: c.high, low: c.low, close: c.close });
    } else {
      g.high = Math.max(g.high, c.high);
      g.low = Math.min(g.low, c.low);
      g.close = c.close; // última vela do período
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, g]) => ({ time, open: g.open, high: g.high, low: g.low, close: g.close }));
}

// ── Linhas (EMA, on-chain) → 1 ponto por período, alinhado às velas ─────────

/**
 * Reamostra uma série diária `{time, value}` para o mesmo período das velas,
 * pegando o ÚLTIMO valor de cada período (igual ao close das velas). Garante
 * que a linha tenha exatamente uma chave de tempo por vela, ficando alinhada
 * no eixo em qualquer período (diário, semanal, mensal, anual…).
 */
export function aggregateLinePoints(
  points: { time: string; value: number }[],
  period: Period,
): { time: string; value: number }[] {
  if (period === 'D') return points; // já é diário
  const groups = new Map<string, number>();
  for (const p of points) {
    // time já é YYYY-MM-DD → reconstrói ms em UTC para reusar periodKey
    const [y, m, d] = p.time.split('-').map(Number);
    const k = periodKey(Date.UTC(y, m - 1, d), period);
    groups.set(k, p.value); // último valor do período vence (points vêm ordenados)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, value]) => ({ time, value }));
}

// ── Funding rate → barras por período ───────────────────────────────────────

/** Soma os funding rates do período (3/dia × 8h) → barra em % acumulada.
 *  Verde = positivo (longs pagam shorts); vermelho = negativo.
 *  Guarda também a maior e a menor taxa individual do período (tooltip). */
export function aggregateFundingBars(rates: FundingRate[], period: Period): FundingBar[] {
  const groups = new Map<string, { sum: number; max: number; min: number; count: number }>();
  for (const r of rates) {
    const k = periodKey(r.t, period);
    const pct = r.rate * 100;
    const g = groups.get(k);
    if (!g) {
      groups.set(k, { sum: pct, max: pct, min: pct, count: 1 });
    } else {
      g.sum += pct;
      g.max = Math.max(g.max, pct);
      g.min = Math.min(g.min, pct);
      g.count += 1;
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, g]) => ({
      time,
      value: g.sum,
      color: g.sum >= 0 ? UP : DOWN,
      label: periodLabel(time, period),
      max: g.max,
      min: g.min,
      count: g.count,
    }));
}

// ── Velas diárias → histograma de volume ────────────────────────────────────

/** Agrega velas diárias em barras de volume por período. A barra usa o volume
 *  em USDT (quoteVol); compra/venda em BTC ficam guardadas para o tooltip. */
export function aggregateVolume(candles: Candle[], period: Period): VolumeBar[] {
  const groups = new Map<string, { vol: number; buy: number; sell: number; firstClose: number; lastClose: number }>();
  for (const c of candles) {
    const k = periodKey(c.t, period);
    const g = groups.get(k) ?? { vol: 0, buy: 0, sell: 0, firstClose: c.close, lastClose: c.close };
    g.vol += c.quoteVol;
    g.buy += c.buyVol;
    g.sell += c.vol - c.buyVol;
    g.lastClose = c.close;
    groups.set(k, g);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, g]) => ({
      time,
      value: g.vol,
      color: g.lastClose >= g.firstClose ? UP : DOWN,
      buyBtc: g.buy,
      sellBtc: g.sell,
    }));
}
