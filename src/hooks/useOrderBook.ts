import { useEffect, useRef, useState } from 'react';
import { fetchOrderBook } from '../services/orderBook';
import type { OrderBook } from '../types';

const POLL_MS = 4000;

/**
 * Mantém um snapshot do livro de ofertas atualizado via polling enquanto
 * `enabled` for true (só busca quando a aba do Order Book está ativa).
 */
export function useOrderBook(symbol: string, bucketSize: number, enabled: boolean, useFutures = false) {
  const [book, setBook] = useState<OrderBook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setBook(null);
    setError(null);
  }, [symbol, bucketSize]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const tick = async () => {
      try {
        const b = await fetchOrderBook(symbol, bucketSize, useFutures);
        if (!cancelled) { setBook(b); setError(null); }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setLoading(true);
    void tick();
    timer.current = window.setInterval(tick, POLL_MS);

    return () => {
      cancelled = true;
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [symbol, bucketSize, enabled, useFutures]);

  return { book, error, loading };
}
