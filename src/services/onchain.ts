import { BG_FILES } from './api';

export type ChartPoint = { time: string; value: number };

/** KPIs on-chain de Bitcoin usados atualmente. */
export interface OnchainKpis {
  lthMvrv: number | null;
  /** [[ms, mvrv_ratio], ...] — cruzado com candles em App para gerar a linha vermelha do gráfico */
  lthMvrvRawPairs: [number, number][];
}

type Pair = [number, number | null];

function lastValue(pairs: Pair[]): number | null {
  for (let i = pairs.length - 1; i >= 0; i--) {
    const v = pairs[i]?.[1];
    if (v != null && Number.isFinite(v)) return v;
  }
  return null;
}

async function fetchPairs(file: string): Promise<Pair[]> {
  const res = await fetch(`${BG_FILES}/${file}.json`);
  if (!res.ok) throw new Error(`BGeometrics ${file} ${res.status}`);
  return res.json();
}

export async function fetchOnchainKpis(): Promise<OnchainKpis> {
  const safe = async <T>(p: Promise<T>, fallback: T): Promise<T> => {
    try { return await p; } catch { return fallback; }
  };

  const mvrv = await safe(fetchPairs('lth_mvrv'), [] as Pair[]);

  const lthMvrvRawPairs: [number, number][] = mvrv
    .filter((p): p is [number, number] => p[1] != null && Number.isFinite(p[1]) && (p[1] as number) > 0)
    .map(([ms, v]) => [ms, v as number]);

  return {
    lthMvrv: lastValue(mvrv),
    lthMvrvRawPairs,
  };
}
