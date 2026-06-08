import type { Candle, ProfileBucket, VolumeProfile } from '../types';

/**
 * Distribui o volume de cada vela nas faixas de preço que ela cobre [low, high],
 * proporcional à sobreposição com cada faixa (distribuição uniforme — padrão de
 * mercado para volume profile aproximado via klines).
 *
 * O split compra/venda usa o taker buy volume da Binance: o volume comprado por
 * agressores é "buy"; o restante é "sell". A mesma proporção da vela é aplicada
 * a cada faixa que ela toca.
 */
export function computeVolumeProfile(candles: Candle[], bucketSize: number): VolumeProfile {
  if (candles.length === 0) {
    return {
      buckets: [], maxTotal: 0, currentPrice: 0,
      bucketSize, candleCount: 0, fromTime: 0, toTime: 0,
    };
  }

  // bucketLow -> [buy, sell, days]
  const acc = new Map<number, [number, number, number]>();
  const bucketOf = (price: number) => Math.floor(price / bucketSize) * bucketSize;

  const add = (low: number, buy: number, sell: number) => {
    const cur = acc.get(low);
    if (cur) { cur[0] += buy; cur[1] += sell; cur[2] += 1; }
    else acc.set(low, [buy, sell, 1]);
  };

  for (const c of candles) {
    const buy = c.buyVol;
    const sell = Math.max(0, c.vol - c.buyVol);
    const range = c.high - c.low;

    if (range <= 0) {
      add(bucketOf(c.close), buy, sell);
      continue;
    }

    const firstLow = bucketOf(c.low);
    for (let b = firstLow; b < c.high; b += bucketSize) {
      const overlap = Math.min(c.high, b + bucketSize) - Math.max(c.low, b);
      if (overlap <= 0) continue;
      const frac = overlap / range;
      add(b, buy * frac, sell * frac);
    }
  }

  const buckets: ProfileBucket[] = [...acc.entries()]
    .map(([priceLow, [buy, sell, days]]) => ({
      priceLow,
      priceHigh: priceLow + bucketSize,
      buy,
      sell,
      total: buy + sell,
      days,
    }))
    .sort((a, b) => b.priceLow - a.priceLow); // preço alto no topo

  const maxTotal = buckets.reduce((m, b) => Math.max(m, b.total), 0);

  return {
    buckets,
    maxTotal,
    currentPrice: candles[candles.length - 1].close,
    bucketSize,
    candleCount: candles.length,
    fromTime: candles[0].t,
    toTime: candles[candles.length - 1].t,
  };
}
