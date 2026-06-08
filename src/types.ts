/** Seletor de período para sub-gráficos. */
export type Period = 'D' | 'W' | 'M' | 'Q' | 'S' | 'Y';

/** Ponto de funding rate da BTCUSDT perp. */
export interface FundingRate {
  /** fundingTime em ms (UTC) */
  t: number;
  /** taxa em decimal — ex: 0.0001 = 0.01% a cada 8h */
  rate: number;
}

/** Candle diário compacto — apenas os campos usados no cálculo do profile. */
export interface Candle {
  /** openTime em ms (UTC) */
  t: number;
  /** preço de abertura */
  open: number;
  high: number;
  low: number;
  /** volume total da vela em BTC (base asset) */
  vol: number;
  /** volume comprado por takers (agressores de compra) em BTC */
  buyVol: number;
  /** volume total da vela em USDT (quote asset) */
  quoteVol: number;
  close: number;
}

/** Volume agregado numa faixa de preço. */
export interface ProfileBucket {
  /** limite inferior da faixa (USDT) */
  priceLow: number;
  /** limite superior da faixa (USDT) */
  priceHigh: number;
  /** volume comprado (taker buy) em BTC */
  buy: number;
  /** volume vendido (taker sell) em BTC */
  sell: number;
  /** buy + sell */
  total: number;
  /** quantidade de velas (dias) que acumularam volume nesta faixa */
  days: number;
}

export interface VolumeProfile {
  buckets: ProfileBucket[];
  /** maior `total` entre os buckets — usado para normalizar barras */
  maxTotal: number;
  /** último preço de fechamento conhecido */
  currentPrice: number;
  /** tamanho da faixa em USDT */
  bucketSize: number;
  /** quantidade de velas usadas */
  candleCount: number;
  /** intervalo coberto */
  fromTime: number;
  toTime: number;
}

/** Ordens em aberto agregadas numa faixa de preço. */
export interface OrderBookBucket {
  priceLow: number;
  priceHigh: number;
  /** ordens de compra (bids) na faixa, em BTC */
  bids: number;
  /** ordens de venda (asks) na faixa, em BTC */
  asks: number;
}

export interface OrderBook {
  buckets: OrderBookBucket[];
  /** maior (bids|asks) entre as faixas — normaliza as barras */
  maxVol: number;
  bestBid: number;
  bestAsk: number;
  midPrice: number;
  /** soma total de bids/asks no snapshot (BTC) */
  totalBids: number;
  totalAsks: number;
  updatedAt: number;
  bucketSize: number;
}

export interface OrderBookWall {
  priceLow: number;
  priceHigh: number;
  volume: number;
}

/** Profundidade acumulada a uma distância percentual do preço. */
export interface DepthLevel {
  /** distância % do mid price */
  pct: number;
  /** total de bids acumulados abaixo do preço até este nível */
  bids: number;
  /** total de asks acumulados acima do preço até este nível */
  asks: number;
}

/** Detalhe calculado ao clicar numa faixa do order book. */
export interface OrderBookDetail {
  priceLow: number;
  priceHigh: number;
  bids: number;
  asks: number;
  /** (bids − asks) / (bids + asks) → −1 a +1 */
  imbalance: number;
  // métricas globais do book
  bidAskRatio: number;
  spread: number;
  spreadPct: number;
  midPrice: number;
  totalBids: number;
  totalAsks: number;
  /** faixa com maior concentração de bids (muro de compra) */
  topBidWall: OrderBookWall | null;
  /** faixa com maior concentração de asks (muro de venda) */
  topAskWall: OrderBookWall | null;
  /** profundidade acumulada em 1%, 2%, 3%, 5% do preço */
  depth: DepthLevel[];
}

/** Volume acumulado de uma faixa num ano específico. */
export interface YearVolume {
  year: number;
  buy: number;
  sell: number;
  total: number;
}

/** Detalhamento completo de uma faixa de preço (calculado sob demanda ao clicar). */
export interface BucketDetail {
  priceLow: number;
  priceHigh: number;
  buy: number;
  sell: number;
  total: number;
  /** volume total da faixa em USDT */
  totalQuote: number;
  /** velas que tocaram a faixa */
  candleCount: number;
  /** primeira e última vez que o preço passou pela faixa */
  firstTime: number;
  lastTime: number;
  /** volume médio por vela na faixa (BTC) */
  avgPerCandle: number;
  /** construção do volume ao longo dos anos */
  byYear: YearVolume[];
  /** posição no ranking de volume (1 = maior) */
  rank: number;
  /** fração do volume histórico total que está nesta faixa */
  shareOfTotal: number;
  /** distância do preço atual em USDT (negativo = abaixo) */
  distanceFromPrice: number;
  /** 'support' se abaixo do preço atual, 'resistance' se acima, 'current' se na faixa */
  side: 'support' | 'resistance' | 'current';
  /** zona de alto (HVN) ou baixo (LVN) volume relativo */
  zone: 'HVN' | 'LVN' | 'normal';
}
