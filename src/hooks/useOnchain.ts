import { useEffect, useState } from 'react';
import { fetchOnchainKpis, type OnchainKpis } from '../services/onchain';

interface State {
  loading: boolean;
  error: string | null;
  data: OnchainKpis | null;
}

const CACHE_KEY = 'btc-onchain:4';
const TTL = 6 * 60 * 60 * 1000; // 6h — dado é diário, evita bater no rate-limit do balanced price

interface Cached { at: number; data: OnchainKpis }

/**
 * KPIs on-chain de Bitcoin. Só busca quando `enabled` (moeda = BTC), com cache
 * de 6h no localStorage para respeitar o rate-limit baixo do balanced price.
 */
export function useOnchain(enabled: boolean) {
  const [state, setState] = useState<State>({ loading: false, error: null, data: null });

  useEffect(() => {
    if (!enabled) { setState({ loading: false, error: null, data: null }); return; }

    let cancelled = false;

    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const c: Cached = JSON.parse(raw);
        if (Date.now() - c.at < TTL) { setState({ loading: false, error: null, data: c.data }); return; }
      }
    } catch { /* cache inválido — segue para o fetch */ }

    setState((s) => ({ ...s, loading: true, error: null }));
    fetchOnchainKpis()
      .then((data) => {
        if (cancelled) return;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* cheio */ }
        setState({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (!cancelled) setState({ loading: false, error: e instanceof Error ? e.message : String(e), data: null });
      });

    return () => { cancelled = true; };
  }, [enabled]);

  return state;
}
