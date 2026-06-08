import type { FundingRate } from '../types';
import { FAPI_BASE } from './api';

/** BTCUSDT Perpetual começou em ~2019-09-13 */
export const FUNDING_START = Date.UTC(2019, 8, 13);

const ENDPOINT = `${FAPI_BASE}/fapi/v1/fundingRate`;

interface RawRecord {
  fundingTime: number;
  fundingRate: string;
}

export async function fetchFundingRates(symbol: string, startTime: number): Promise<FundingRate[]> {
  const rates: FundingRate[] = [];
  let cursor = startTime;

  while (true) {
    const url = `${ENDPOINT}?symbol=${symbol}&startTime=${cursor}&limit=1000`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Binance fapi ${res.status}: ${await res.text()}`);
    const page: RawRecord[] = await res.json();
    if (page.length === 0) break;

    for (const r of page) {
      rates.push({ t: r.fundingTime, rate: parseFloat(r.fundingRate) });
    }

    cursor = page[page.length - 1].fundingTime + 1;
    if (page.length < 1000) break;
  }

  return rates;
}
