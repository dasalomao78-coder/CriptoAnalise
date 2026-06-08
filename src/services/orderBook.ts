import type { OrderBook } from '../types';
import { API_BASE, FAPI_BASE } from './api';

const SPOT_DEPTH = `${API_BASE}/api/v3/depth`;
const FUTURES_DEPTH = `${FAPI_BASE}/fapi/v1/depth`;

interface RawDepth {
  bids: [string, string][]; // [preço, quantidade] — preço decrescente
  asks: [string, string][]; // [preço, quantidade] — preço crescente
}

/**
 * Snapshot do livro de ofertas. Spot aceita até 5000 níveis; futuros, 1000.
 * Se `useFutures` for true, lê do perpétuo (`/fapi`) — necessário para moedas
 * sem mercado spot na Binance (ex: HYPE).
 */
export async function fetchOrderBook(symbol: string, bucketSize: number, useFutures = false): Promise<OrderBook> {
  const base = useFutures ? FUTURES_DEPTH : SPOT_DEPTH;
  const limit = useFutures ? 1000 : 5000;
  const res = await fetch(`${base}?symbol=${symbol}&limit=${limit}`);
  if (!res.ok) throw new Error(`Binance depth ${res.status}: ${await res.text()}`);
  const raw: RawDepth = await res.json();
  return aggregate(raw, bucketSize);
}

function aggregate(raw: RawDepth, bucketSize: number): OrderBook {
  const bucketOf = (p: number) => Math.floor(p / bucketSize) * bucketSize;
  const map = new Map<number, { bids: number; asks: number }>();

  let totalBids = 0;
  let totalAsks = 0;

  const get = (low: number) => {
    let b = map.get(low);
    if (!b) { b = { bids: 0, asks: 0 }; map.set(low, b); }
    return b;
  };

  for (const [p, q] of raw.bids) {
    const qty = parseFloat(q);
    get(bucketOf(parseFloat(p))).bids += qty;
    totalBids += qty;
  }
  for (const [p, q] of raw.asks) {
    const qty = parseFloat(q);
    get(bucketOf(parseFloat(p))).asks += qty;
    totalAsks += qty;
  }

  const buckets = [...map.entries()]
    .map(([priceLow, v]) => ({ priceLow, priceHigh: priceLow + bucketSize, bids: v.bids, asks: v.asks }))
    .sort((a, b) => b.priceLow - a.priceLow);

  const maxVol = buckets.reduce((m, b) => Math.max(m, b.bids, b.asks), 0);
  const bestBid = raw.bids.length ? parseFloat(raw.bids[0][0]) : 0;
  const bestAsk = raw.asks.length ? parseFloat(raw.asks[0][0]) : 0;

  return {
    buckets,
    maxVol,
    bestBid,
    bestAsk,
    midPrice: bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk,
    totalBids,
    totalAsks,
    updatedAt: Date.now(),
    bucketSize,
  };
}
