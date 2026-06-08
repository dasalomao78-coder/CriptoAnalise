import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCandles } from '../services/binance';
import { loadCache, saveCache } from '../services/cache';
import { computeVolumeProfile } from '../services/volumeProfile';
import type { Candle, VolumeProfile } from '../types';

const INTERVAL = '1d';

interface State {
  loading: boolean;
  error: string | null;
  progress: number;
  candles: Candle[];
}

export function useVolumeProfile(symbol: string, bucketSize: number, listingDate: number, useFutures = false) {
  const [state, setState] = useState<State>({ loading: true, error: null, progress: 0, candles: [] });
  const loadingRef = useRef(false);

  // reset imediato ao trocar de moeda para não mostrar dados antigos
  useEffect(() => {
    loadingRef.current = false;
    setState({ loading: true, error: null, progress: 0, candles: [] });
  }, [symbol]);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const cached = loadCache(symbol, INTERVAL) ?? [];
      const startTime = cached.length > 0 ? cached[cached.length - 1].t : listingDate;

      const fresh = await fetchCandles(symbol, INTERVAL, startTime, (count) =>
        setState((s) => ({ ...s, progress: cached.length + count })),
        useFutures,
      );

      const merged = mergeCandles(cached, fresh);
      saveCache(symbol, INTERVAL, merged);
      setState({ loading: false, error: null, progress: merged.length, candles: merged });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : String(e) }));
    } finally {
      loadingRef.current = false;
    }
  }, [symbol, listingDate, useFutures]);

  useEffect(() => { void load(); }, [load]);

  const profile: VolumeProfile = useMemo(
    () => computeVolumeProfile(state.candles, bucketSize),
    [state.candles, bucketSize],
  );

  return { ...state, profile, reload: load };
}

/** Substitui a última vela do cache (se coincidir) e anexa as novas. */
function mergeCandles(cached: Candle[], fresh: Candle[]): Candle[] {
  if (fresh.length === 0) return cached;
  if (cached.length === 0) return fresh;
  const cutoff = fresh[0].t;
  const base = cached.filter((c) => c.t < cutoff);
  return [...base, ...fresh];
}
