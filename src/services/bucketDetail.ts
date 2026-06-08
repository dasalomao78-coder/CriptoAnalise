import type { BucketDetail, Candle, ProfileBucket, VolumeProfile, YearVolume } from '../types';

const HVN_THRESHOLD = 0.7; // ≥70% do maior volume = High Volume Node
const LVN_THRESHOLD = 0.15; // ≤15% do maior volume = Low Volume Node

/**
 * Recalcula uma única faixa varrendo todas as velas, produzindo o detalhamento
 * completo para o painel (construção por ano, datas, ranking, zona etc.).
 * Roda em ~ms mesmo com 3k+ velas, então é feito sob demanda ao clicar.
 */
export function computeBucketDetail(
  candles: Candle[],
  bucket: ProfileBucket,
  profile: VolumeProfile,
): BucketDetail {
  const { priceLow, priceHigh } = bucket;
  const yearMap = new Map<number, { buy: number; sell: number }>();

  let buy = 0;
  let sell = 0;
  let totalQuote = 0;
  let candleCount = 0;
  let firstTime = Infinity;
  let lastTime = -Infinity;

  for (const c of candles) {
    const range = c.high - c.low;
    let frac: number;

    if (range <= 0) {
      frac = c.close >= priceLow && c.close < priceHigh ? 1 : 0;
    } else {
      const overlap = Math.min(c.high, priceHigh) - Math.max(c.low, priceLow);
      frac = overlap > 0 ? overlap / range : 0;
    }
    if (frac <= 0) continue;

    const cBuy = c.buyVol * frac;
    const cSell = Math.max(0, c.vol - c.buyVol) * frac;
    buy += cBuy;
    sell += cSell;
    totalQuote += c.quoteVol * frac;
    candleCount++;
    if (c.t < firstTime) firstTime = c.t;
    if (c.t > lastTime) lastTime = c.t;

    const year = new Date(c.t).getUTCFullYear();
    const y = yearMap.get(year) ?? { buy: 0, sell: 0 };
    y.buy += cBuy;
    y.sell += cSell;
    yearMap.set(year, y);
  }

  const total = buy + sell;
  const byYear: YearVolume[] = [...yearMap.entries()]
    .map(([year, v]) => ({ year, buy: v.buy, sell: v.sell, total: v.buy + v.sell }))
    .sort((a, b) => a.year - b.year);

  const rank = profile.buckets.filter((b) => b.total > total).length + 1;
  const totalAll = profile.buckets.reduce((s, b) => s + b.total, 0);
  const ratio = profile.maxTotal > 0 ? total / profile.maxTotal : 0;

  const inFaixa = profile.currentPrice >= priceLow && profile.currentPrice < priceHigh;
  const side: BucketDetail['side'] = inFaixa
    ? 'current'
    : priceLow > profile.currentPrice
      ? 'resistance'
      : 'support';

  return {
    priceLow,
    priceHigh,
    buy,
    sell,
    total,
    totalQuote,
    candleCount,
    firstTime: firstTime === Infinity ? 0 : firstTime,
    lastTime: lastTime === -Infinity ? 0 : lastTime,
    avgPerCandle: candleCount > 0 ? total / candleCount : 0,
    byYear,
    rank,
    shareOfTotal: totalAll > 0 ? total / totalAll : 0,
    distanceFromPrice: (priceLow + priceHigh) / 2 - profile.currentPrice,
    side,
    zone: ratio >= HVN_THRESHOLD ? 'HVN' : ratio <= LVN_THRESHOLD ? 'LVN' : 'normal',
  };
}
