import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createTextWatermark,
} from 'lightweight-charts';
import { periodLabel, type FundingBar, type OHLCPoint, type VolumeBar } from '../services/aggregatePeriod';
import { fmtBtc, fmtUsd } from '../services/format';
import type { ChartPoint } from '../services/onchain';
import type { Period } from '../types';

interface Props {
  period: Period;
  symbol: string;
  asset: string;
  fundingStartYear: number;
  price: OHLCPoint[];
  funding: FundingBar[];
  volume: VolumeBar[];
  /** Série diária da EMA de 200 semanas (USD) — linha verde sobreposta no gráfico de preço */
  ema200Series: ChartPoint[];
  /** Preço-custo dos LTH (price/mvrv) — linha vermelha sobreposta no gráfico de preço */
  lthCostBasisSeries: ChartPoint[];
}

const TOTAL_H = 560;
const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(4)}%`;

interface Tip {
  x: number;
  y: number;
  time: string;
  barX: number;
  barW: number;
}

/**
 * Preço (candles) + 200W EMA + LTH Cost Basis sobrepostas + Funding Rate + Volume.
 * Três painéis com eixo de tempo compartilhado.
 */
export default function ChartPanel({
  period, symbol, asset, fundingStartYear,
  price, funding, volume,
  ema200Series, lthCostBasisSeries,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef       = useRef<ReturnType<typeof createChart> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const priceRef       = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fundingRef     = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const volumeRef      = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ema200Ref      = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lthCostRef     = useRef<any>(null);

  const priceMap    = useRef<Map<string, OHLCPoint>>(new Map());
  const fundingMap  = useRef<Map<string, FundingBar>>(new Map());
  const volumeMap   = useRef<Map<string, VolumeBar>>(new Map());
  const ema200Map   = useRef<Map<string, number>>(new Map());
  const lthCostMap  = useRef<Map<string, number>>(new Map());

  const widthRef = useRef(0);
  const [tip, setTip] = useState<Tip | null>(null);

  // ── criação/destruição do gráfico (uma vez por moeda) ──────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    widthRef.current = containerRef.current.clientWidth;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: TOTAL_H,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#a3a3a3',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#262626' },
        horzLines: { color: '#262626' },
      },
      timeScale: { borderColor: '#404040', timeVisible: true },
      rightPriceScale: { borderColor: '#404040', minimumWidth: 72 },
      crosshair: {
        vertLine: { color: '#52525280' },
        horzLine: { color: '#52525280' },
      },
    });

    // ── pane 0: candles + EMA 200W (verde) + LTH Cost Basis (vermelho) ──
    const priceS = chart.addSeries(
      CandlestickSeries,
      {
        upColor: '#22c55e', downColor: '#ef4444',
        borderVisible: false,
        wickUpColor: '#22c55e', wickDownColor: '#ef4444',
        priceFormat: { type: 'price', precision: 0, minMove: 1 },
      },
      0,
    );
    const ema200S = chart.addSeries(
      LineSeries,
      {
        color: '#22c55e', lineWidth: 2, lineStyle: LineStyle.Solid,
        lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
      },
      0,
    );
    const lthCostS = chart.addSeries(
      LineSeries,
      {
        color: '#f87171', lineWidth: 1, lineStyle: LineStyle.Dashed,
        lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
      },
      0,
    );

    // ── pane 1: funding rate ──
    const fundingS = chart.addSeries(
      HistogramSeries,
      { color: '#22c55e99', base: 0, priceFormat: { type: 'price', precision: 3, minMove: 0.001 } },
      1,
    );

    // ── pane 2: volume ──
    const volumeS = chart.addSeries(
      HistogramSeries,
      { color: '#22c55e99', priceFormat: { type: 'volume' } },
      2,
    );

    const panes = chart.panes();
    panes[0].setStretchFactor(3);
    panes[1].setStretchFactor(2);
    panes[2].setStretchFactor(2);

    const wm = (i: number, text: string) =>
      createTextWatermark(panes[i], {
        horzAlign: 'left', vertAlign: 'top',
        lines: [{ text, color: '#737373', fontSize: 11 }],
      });
    wm(0, `Price ${symbol}`);
    wm(1, 'Funding Rate — Cumulative % (green = longs pay)');
    wm(2, 'Volume (USDT)');

    chartRef.current  = chart;
    priceRef.current  = priceS;
    fundingRef.current = fundingS;
    volumeRef.current  = volumeS;
    ema200Ref.current  = ema200S;
    lthCostRef.current = lthCostS;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onMove = (param: any) => {
      if (!param.time || !param.point || param.point.x < 0 || param.point.y < 0) {
        setTip(null); return;
      }
      const key = timeKey(param.time);
      if (!priceMap.current.has(key)) { setTip(null); return; }
      const barX = chart.timeScale().timeToCoordinate(param.time) ?? param.point.x;
      const barW = Math.max(3, chart.timeScale().options().barSpacing - 1);
      setTip({ x: param.point.x, y: param.point.y, time: key, barX, barW });
    };
    chart.subscribeCrosshairMove(onMove);

    const ro = new ResizeObserver(() => {
      const w = containerRef.current!.clientWidth;
      widthRef.current = w;
      chart.applyOptions({ width: w });
    });
    ro.observe(containerRef.current);

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      ro.disconnect();
      chart.remove();
      chartRef.current = priceRef.current = fundingRef.current = volumeRef.current = null;
      ema200Ref.current = lthCostRef.current = null;
    };
  }, [symbol]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── atualização de dados ────────────────────────────────────────────────────
  useEffect(() => {
    if (!priceRef.current || price.length === 0) return;
    priceMap.current = new Map(price.map((p) => [p.time, p]));
    priceRef.current.setData(price);
    chartRef.current?.timeScale().fitContent();
  }, [price]);

  useEffect(() => {
    if (!fundingRef.current) return;
    fundingMap.current = new Map(funding.map((b) => [b.time, b]));
    fundingRef.current.setData(funding.map(({ time, value, color }) => ({ time, value, color })));
  }, [funding]);

  useEffect(() => {
    if (!volumeRef.current) return;
    volumeMap.current = new Map(volume.map((b) => [b.time, b]));
    volumeRef.current.setData(volume.map(({ time, value, color }) => ({ time, value, color })));
  }, [volume]);

  useEffect(() => {
    if (!ema200Ref.current) return;
    ema200Map.current = new Map(ema200Series.map((p) => [p.time, p.value]));
    ema200Ref.current.setData(ema200Series);
  }, [ema200Series]);

  useEffect(() => {
    if (!lthCostRef.current) return;
    lthCostMap.current = new Map(lthCostBasisSeries.map((p) => [p.time, p.value]));
    lthCostRef.current.setData(lthCostBasisSeries);
  }, [lthCostBasisSeries]);

  // ── tooltip ─────────────────────────────────────────────────────────────────
  const TIP_W = 205;
  const onLeftHalf = tip ? tip.x < widthRef.current / 2 : true;
  const tipLeft = tip ? (onLeftHalf ? widthRef.current - TIP_W - 12 : 12) : 0;
  const p   = tip ? priceMap.current.get(tip.time)   : undefined;
  const f   = tip ? fundingMap.current.get(tip.time) : undefined;
  const v   = tip ? volumeMap.current.get(tip.time)  : undefined;
  const ema = tip ? ema200Map.current.get(tip.time)  : undefined;
  const lcb = tip ? lthCostMap.current.get(tip.time) : undefined;

  return (
    <div className="relative w-full" style={{ height: TOTAL_H }}>
      <div ref={containerRef} className="w-full h-full" />

      {/* faixa vertical de destaque na barra/vela hovered */}
      {tip && (
        <div
          className="absolute pointer-events-none rounded-sm bg-amber-300/15 ring-1 ring-amber-300/40 mix-blend-screen"
          style={{ left: tip.barX - tip.barW / 2, top: 0, width: tip.barW, height: TOTAL_H }}
        />
      )}

      {tip && p && (
        <div
          className="absolute z-10 pointer-events-none rounded-md bg-neutral-900/95 ring-1 ring-neutral-700 px-3 py-2 text-[11px] shadow-lg space-y-1.5"
          style={{ left: tipLeft, top: 8, width: TIP_W }}
        >
          <div className="text-neutral-200 font-medium">{periodLabel(tip.time, period)}</div>

          {/* preço */}
          <div className="space-y-0.5 tabular-nums">
            <Row label="Open"  value={fmtUsd(p.open)} />
            <Row label="Close" value={fmtUsd(p.close)}
              valueCls={p.close >= p.open ? 'text-emerald-400' : 'text-rose-400'} />
          </div>

          {/* linhas sobrepostas */}
          {(ema != null || lcb != null) && (
            <div className="border-t border-neutral-800 pt-1 space-y-0.5 tabular-nums">
              {ema != null && <Row label="200W EMA"       value={fmtUsd(ema)} valueCls="text-emerald-400" />}
              {lcb != null && <Row label="LTH Cost Basis" value={fmtUsd(lcb)} valueCls="text-rose-400"    />}
            </div>
          )}

          {/* funding */}
          <div className="border-t border-neutral-800 pt-1 space-y-0.5 tabular-nums">
            <div className="text-neutral-500">Funding Rate</div>
            {f ? (
              <>
                <Row label="Accumulated" value={fmtPct(f.value)} valueCls={f.value >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
                <Row label="High"        value={fmtPct(f.max)}   valueCls="text-emerald-400" />
                <Row label="Low"         value={fmtPct(f.min)}   valueCls="text-rose-400" />
              </>
            ) : (
              <div className="text-neutral-600">no data (before {fundingStartYear})</div>
            )}
          </div>

          {/* volume */}
          {v && (
            <div className="border-t border-neutral-800 pt-1 space-y-0.5 tabular-nums">
              <div className="text-neutral-500">Volume</div>
              <Row label="Buy"  value={`${fmtBtc(v.buyBtc)} ${asset}`}  valueCls="text-emerald-400" />
              <Row label="Sell" value={`${fmtBtc(v.sellBtc)} ${asset}`} valueCls="text-rose-400" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, valueCls }: { label: string; value: string; valueCls?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-neutral-400">{label}:</span>
      <span className={valueCls ?? 'text-neutral-200'}>{value}</span>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function timeKey(t: any): string {
  if (typeof t === 'string') return t;
  if (t && typeof t === 'object' && 'year' in t) {
    return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
  }
  return String(t);
}
