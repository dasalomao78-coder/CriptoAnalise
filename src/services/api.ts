/** Spot/klines — proxy em dev, mirror público em prod. */
export const API_BASE = import.meta.env.DEV ? '/binance' : 'https://data-api.binance.vision';

/** Perpetual futures (funding rate) — proxy em dev, API direta em prod. */
export const FAPI_BASE = import.meta.env.DEV ? '/fapi' : 'https://fapi.binance.com';

/** Balanced Price (bitcoin-data.com) — proxy em dev, direto em prod. */
export const BTCDATA_BASE = import.meta.env.DEV ? '/btcdata' : 'https://bitcoin-data.com';

/** Métricas on-chain estáticas da BGeometrics (CORS aberto, sem proxy). */
export const BG_FILES = 'https://charts.bgeometrics.com/files';
