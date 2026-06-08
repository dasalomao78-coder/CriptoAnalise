import type { DepthLevel, OrderBook, OrderBookBucket, OrderBookDetail, OrderBookWall } from '../types';

const PCT_LEVELS = [1, 2, 3, 5];

export function computeOrderBookDetail(book: OrderBook, bucket: OrderBookBucket): OrderBookDetail {
  const { bids, asks } = bucket;
  const imbalance = bids + asks > 0 ? (bids - asks) / (bids + asks) : 0;

  const spread = book.bestAsk - book.bestBid;
  const spreadPct = book.midPrice > 0 ? spread / book.midPrice : 0;
  const bidAskRatio = book.totalAsks > 0 ? book.totalBids / book.totalAsks : 0;

  let topBidWall: OrderBookWall | null = null;
  let topAskWall: OrderBookWall | null = null;
  for (const b of book.buckets) {
    if (b.bids > 0 && (!topBidWall || b.bids > topBidWall.volume))
      topBidWall = { priceLow: b.priceLow, priceHigh: b.priceHigh, volume: b.bids };
    if (b.asks > 0 && (!topAskWall || b.asks > topAskWall.volume))
      topAskWall = { priceLow: b.priceLow, priceHigh: b.priceHigh, volume: b.asks };
  }

  const midLow = Math.floor(book.midPrice / book.bucketSize) * book.bucketSize;
  const bidSide = book.buckets.filter((b) => b.priceLow <= midLow).sort((a, b) => b.priceLow - a.priceLow);
  const askSide = book.buckets.filter((b) => b.priceLow > midLow).sort((a, b) => a.priceLow - b.priceLow);

  const depth: DepthLevel[] = PCT_LEVELS.map((pct) => {
    const bidLimit = book.midPrice * (1 - pct / 100);
    const askLimit = book.midPrice * (1 + pct / 100);
    const cumBids = bidSide.filter((b) => b.priceLow >= bidLimit).reduce((s, b) => s + b.bids, 0);
    const cumAsks = askSide.filter((b) => b.priceHigh <= askLimit).reduce((s, b) => s + b.asks, 0);
    return { pct, bids: cumBids, asks: cumAsks };
  });

  return {
    priceLow: bucket.priceLow,
    priceHigh: bucket.priceHigh,
    bids,
    asks,
    imbalance,
    bidAskRatio,
    spread,
    spreadPct,
    midPrice: book.midPrice,
    totalBids: book.totalBids,
    totalAsks: book.totalAsks,
    topBidWall,
    topAskWall,
    depth,
  };
}
