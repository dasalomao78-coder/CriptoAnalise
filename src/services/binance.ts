import type { Candle } from '../types';
import { API_BASE, FAPI_BASE } from './api';

const SPOT = `${API_BASE}/api/v3/klines`;
const FUTURES = `${FAPI_BASE}/fapi/v1/klines`;
const MAX_LIMIT = 1000;

/** BTCUSDT começou a ser listado na Binance em 2017-08-17. */
export const BTCUSDT_LISTING = Date.UTC(2017, 7, 17);

/**
 * Índices do array retornado pelo endpoint /klines da Binance.
 * https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints
 */
const K = {
  openTime: 0,
  open: 1,
  high: 2,
  low: 3,
  close: 4,
  volume: 5,
  closeTime: 6,
  quoteVolume: 7,
  takerBuyBase: 9,
} as const;

type RawKline = (string | number)[];

function parseKline(k: RawKline): Candle {
  return {
    t: k[K.openTime] as number,
    open: parseFloat(k[K.open] as string),
    high: parseFloat(k[K.high] as string),
    low: parseFloat(k[K.low] as string),
    vol: parseFloat(k[K.volume] as string),
    buyVol: parseFloat(k[K.takerBuyBase] as string),
    quoteVol: parseFloat(k[K.quoteVolume] as string),
    close: parseFloat(k[K.close] as string),
  };
}

async function fetchPage(symbol: string, interval: string, startTime: number, useFutures: boolean): Promise<RawKline[]> {
  const base = useFutures ? FUTURES : SPOT;
  const url = `${base}?symbol=${symbol}&interval=${interval}&startTime=${startTime}&limit=${MAX_LIMIT}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Binance ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

/**
 * Baixa velas a partir de `startTime` (inclusive) até o presente, paginando
 * de 1000 em 1000. Velas diárias de 2017→hoje cabem em ~4 requisições.
 * Se `useFutures` for true, busca do perpétuo (`/fapi`) — usado para moedas
 * que só existem em futuros na Binance (ex: HYPE).
 */
export async function fetchCandles(
  symbol: string,
  interval: string,
  startTime: number,
  onProgress?: (count: number) => void,
  useFutures = false,
): Promise<Candle[]> {
  const candles: Candle[] = [];
  let cursor = startTime;

  while (true) {
    const page = await fetchPage(symbol, interval, cursor, useFutures);
    if (page.length === 0) break;

    for (const k of page) candles.push(parseKline(k));
    onProgress?.(candles.length);

    const lastCloseTime = page[page.length - 1][K.closeTime] as number;
    cursor = lastCloseTime + 1;

    // página incompleta = chegamos ao fim dos dados disponíveis
    if (page.length < MAX_LIMIT) break;
  }

  return candles;
}
