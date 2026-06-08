import type { Candle, FundingRate } from '../types';

const VERSION = 3;
const key = (symbol: string, interval: string) => `btcvp:${VERSION}:${symbol}:${interval}`;

/** Armazena velas como arrays compactos para caber no localStorage. */
type Packed = [t: number, open: number, high: number, low: number, vol: number, buyVol: number, quoteVol: number, close: number];

const pack = (c: Candle): Packed => [c.t, c.open, c.high, c.low, c.vol, c.buyVol, c.quoteVol, c.close];
const unpack = ([t, open, high, low, vol, buyVol, quoteVol, close]: Packed): Candle =>
  ({ t, open, high, low, vol, buyVol, quoteVol, close });

export function loadCache(symbol: string, interval: string): Candle[] | null {
  try {
    const raw = localStorage.getItem(key(symbol, interval));
    if (!raw) return null;
    return (JSON.parse(raw) as Packed[]).map(unpack);
  } catch {
    return null;
  }
}

export function saveCache(symbol: string, interval: string, candles: Candle[]): void {
  try {
    localStorage.setItem(key(symbol, interval), JSON.stringify(candles.map(pack)));
  } catch {
    // localStorage cheio/indisponível — segue sem cache
  }
}

// ── Funding Rate cache ──────────────────────────────────────────────────────

const FR_KEY = (symbol: string) => `btcfr:1:${symbol}`;
type PackedFR = [t: number, rate: number];

export function loadFundingCache(symbol: string): FundingRate[] | null {
  try {
    const raw = localStorage.getItem(FR_KEY(symbol));
    if (!raw) return null;
    return (JSON.parse(raw) as PackedFR[]).map(([t, rate]) => ({ t, rate }));
  } catch {
    return null;
  }
}

export function saveFundingCache(symbol: string, rates: FundingRate[]): void {
  try {
    localStorage.setItem(FR_KEY(symbol), JSON.stringify(rates.map((r) => [r.t, r.rate])));
  } catch {
    // localStorage cheio — segue sem cache
  }
}
