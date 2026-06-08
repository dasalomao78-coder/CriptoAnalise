import { useEffect, useState } from 'react';
import { fetchFundingRates } from '../services/fundingRate';
import { loadFundingCache, saveFundingCache } from '../services/cache';
import type { FundingRate } from '../types';

interface State {
  loading: boolean;
  error: string | null;
  rates: FundingRate[];
}

export function useFundingRate(symbol: string, fundingStart: number) {
  const [state, setState] = useState<State>({ loading: true, error: null, rates: [] });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, error: null, rates: [] });

    async function load() {
      try {
        const cached = loadFundingCache(symbol) ?? [];
        const startTime = cached.length > 0 ? cached[cached.length - 1].t + 1 : fundingStart;
        const fresh = await fetchFundingRates(symbol, startTime);
        if (cancelled) return;
        const cutoff = fresh[0]?.t ?? Infinity;
        const merged = [...cached.filter((r) => r.t < cutoff), ...fresh];
        saveFundingCache(symbol, merged);
        setState({ loading: false, error: null, rates: merged });
      } catch (e) {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : String(e) }));
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [symbol, fundingStart]);

  return state;
}
