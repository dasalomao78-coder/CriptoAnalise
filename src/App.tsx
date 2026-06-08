import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ExternalLink, X } from 'lucide-react';
import Controls from './components/Controls';
import VolumeFilter from './components/VolumeFilter';
import BucketDetailPanel from './components/BucketDetailPanel';
import OrderBookDetailPanel from './components/OrderBookDetailPanel';
import OrderBookChart from './components/OrderBookChart';
import CombinedChart from './components/CombinedChart';
import ChartPanel from './components/ChartPanel';
import { useVolumeProfile } from './hooks/useVolumeProfile';
import { useOrderBook } from './hooks/useOrderBook';
import { useFundingRate } from './hooks/useFundingRate';
import { useOnchain } from './hooks/useOnchain';
import { computeBucketDetail } from './services/bucketDetail';
import { computeOrderBookDetail } from './services/computeOrderBookDetail';
import { aggregatePriceCandles, aggregateFundingBars, aggregateVolume, aggregateLinePoints } from './services/aggregatePeriod';
import { compute200wEma, compute200wEmaSeries, computeLthCostBasisSeries } from './services/indicators';
import { fmtBtc, fmtUsd } from './services/format';
import type { OrderBookBucket, Period, ProfileBucket } from './types';

interface CoinConfig {
  symbol: string;
  name: string;
  listing: number;
  fundingStart: number;
  color: string;
  bucketOptions: number[];
  defaultBucket: number;
  /** true para moedas sem mercado spot na Binance (usa /fapi para tudo). */
  futuresOnly?: boolean;
}

const COINS: CoinConfig[] = [
  { symbol: 'BTCUSDT',  name: 'Bitcoin',     listing: Date.UTC(2017, 7,  17), fundingStart: Date.UTC(2019, 8,  13), color: '#f59e0b', bucketOptions: [500, 1000, 2000, 5000],             defaultBucket: 1000  },
  { symbol: 'ETHUSDT',  name: 'Ethereum',    listing: Date.UTC(2017, 7,  17), fundingStart: Date.UTC(2019, 11,  7), color: '#818cf8', bucketOptions: [25, 50, 100, 250],                  defaultBucket: 50    },
  { symbol: 'SOLUSDT',  name: 'Solana',      listing: Date.UTC(2020, 8,  11), fundingStart: Date.UTC(2020, 8,  11), color: '#34d399', bucketOptions: [2, 5, 10, 25],                      defaultBucket: 5     },
  { symbol: 'BNBUSDT',  name: 'BNB',         listing: Date.UTC(2017, 10,  6), fundingStart: Date.UTC(2020, 6,  14), color: '#fbbf24', bucketOptions: [10, 25, 50, 100],                   defaultBucket: 25    },
  { symbol: 'XRPUSDT',  name: 'XRP',         listing: Date.UTC(2018, 4,   4), fundingStart: Date.UTC(2020, 6,  14), color: '#38bdf8', bucketOptions: [0.05, 0.1, 0.25, 0.5],              defaultBucket: 0.1   },
  { symbol: 'DOGEUSDT', name: 'Dogecoin',    listing: Date.UTC(2019, 6,   5), fundingStart: Date.UTC(2021, 3,  16), color: '#fde68a', bucketOptions: [0.002, 0.005, 0.01, 0.025],         defaultBucket: 0.005 },
  { symbol: 'ADAUSDT',  name: 'Cardano',     listing: Date.UTC(2018, 3,  17), fundingStart: Date.UTC(2020, 6,  14), color: '#60a5fa', bucketOptions: [0.02, 0.05, 0.1, 0.25],             defaultBucket: 0.05  },
  { symbol: 'HYPEUSDT', name: 'Hyperliquid', listing: Date.UTC(2024, 11, 23), fundingStart: Date.UTC(2024, 11, 23), color: '#5eead4', bucketOptions: [0.25, 0.5, 1, 2.5],                  defaultBucket: 1,    futuresOnly: true },
  { symbol: 'XLMUSDT',  name: 'Stellar',     listing: Date.UTC(2018, 5,  12), fundingStart: Date.UTC(2020, 9,  19), color: '#e0e7ff', bucketOptions: [0.005, 0.01, 0.025, 0.05],          defaultBucket: 0.01  },
  { symbol: 'TRXUSDT',  name: 'TRON',        listing: Date.UTC(2018, 5,  11), fundingStart: Date.UTC(2019, 11,  3), color: '#fb7185', bucketOptions: [0.005, 0.01, 0.025, 0.05],          defaultBucket: 0.01  },
];

type View = 'movement' | 'chart' | 'orderbook';

export default function App() {
  const [view, setView] = useState<View>('movement');
  const [symbolKey, setSymbolKey] = useState('BTCUSDT');
  const coin = COINS.find((c) => c.symbol === symbolKey) ?? COINS[0];
  const [bucketSize, setBucketSize] = useState(1000);
  const [threshold, setThreshold] = useState(0);
  const [showDays, setShowDays] = useState(false);
  const [period, setPeriod] = useState<Period>('D');
  const [selected, setSelected] = useState<ProfileBucket | null>(null);
  const [selectedBookBucket, setSelectedBookBucket] = useState<OrderBookBucket | null>(null);
  const [showMvrvDetail, setShowMvrvDetail] = useState(false);

  // reset painéis e faixa ao trocar de moeda
  useEffect(() => {
    setSelected(null);
    setSelectedBookBucket(null);
    setThreshold(0);
    setBucketSize(coin.defaultBucket);
    setShowMvrvDetail(false);
  }, [symbolKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const asset = coin.symbol.replace('USDT', '');
  const fundingStartYear = new Date(coin.fundingStart).getUTCFullYear();

  const { loading, error, progress, candles, profile, reload } = useVolumeProfile(coin.symbol, bucketSize, coin.listing, coin.futuresOnly);
  const orderBook = useOrderBook(coin.symbol, bucketSize, true, coin.futuresOnly);
  const fundingRate = useFundingRate(coin.symbol, coin.fundingStart);

  useEffect(() => {
    setThreshold(0);
    setSelected(null);
  }, [bucketSize]);

  const showChart = profile.buckets.length > 0;

  // preço ao vivo vem do mid do book (atualiza a cada 4s); cai pro último close se o book ainda não chegou
  const livePrice = orderBook.book?.midPrice ?? profile.currentPrice;
  const currentLow = Math.floor(livePrice / bucketSize) * bucketSize;

  const average = useMemo(() => {
    if (profile.buckets.length === 0) return 0;
    const sum = profile.buckets.reduce((s, b) => s + b.total, 0);
    return sum / profile.buckets.length;
  }, [profile]);

  const shownCount = useMemo(
    () => profile.buckets.filter((b) => b.total >= threshold || b.priceLow === currentLow).length,
    [profile, threshold, currentLow],
  );

  const detail = useMemo(
    () => (selected ? computeBucketDetail(candles, selected, profile) : null),
    [selected, candles, profile],
  );

  const bookDetail = useMemo(
    () => (selectedBookBucket && orderBook.book ? computeOrderBookDetail(orderBook.book, selectedBookBucket) : null),
    [selectedBookBucket, orderBook.book],
  );

  const priceCandleData = useMemo(
    () => aggregatePriceCandles(candles, period),
    [candles, period],
  );

  const fundingBarData = useMemo(
    () => aggregateFundingBars(fundingRate.rates, period),
    [fundingRate.rates, period],
  );

  const volumeHistData = useMemo(
    () => aggregateVolume(candles, period),
    [candles, period],
  );

  const ma200 = useMemo(() => compute200wEma(candles, livePrice), [candles, livePrice]);
  const isBtc = coin.symbol === 'BTCUSDT';
  const onchain = useOnchain(isBtc);

  // séries das linhas sobrepostas — reamostradas para o mesmo período das velas
  const ema200ChartSeries = useMemo(
    () => aggregateLinePoints(compute200wEmaSeries(candles), period),
    [candles, period],
  );
  const lthCostBasisSeries = useMemo(
    () => aggregateLinePoints(computeLthCostBasisSeries(candles, onchain.data?.lthMvrvRawPairs ?? []), period),
    [candles, onchain.data?.lthMvrvRawPairs, period],
  );

  // bucket do volume profile correspondente ao preço apontado pelo LTH-MVRV
  // (custo médio dos LTH = livePrice / mvrv). É essa faixa que importa para o
  // painel de detalhe — "acumulação na faixa que o LTH-MVRV está apontando".
  const lthMvrv = onchain.data?.lthMvrv ?? null;
  const mvrvPrice = lthMvrv && lthMvrv > 0 ? livePrice / lthMvrv : null;
  const mvrvLow = mvrvPrice != null ? Math.floor(mvrvPrice / bucketSize) * bucketSize : null;
  const mvrvBucket = useMemo(
    () => (mvrvLow == null
      ? null
      : profile.buckets.find((b) => Math.abs(b.priceLow - mvrvLow) < bucketSize * 0.01) ?? null),
    [profile.buckets, mvrvLow, bucketSize],
  );

  // última data em que o BTC esteve no preço do LTH-MVRV (custo médio dos LTH).
  // Pula o platô atual (±15% do preço de hoje) e busca a última visita histórica
  // ao bucket do preço-custo no profile.
  const lastVisitDate = useMemo(() => {
    if (candles.length === 0 || mvrvLow == null || livePrice <= 0) return null;
    const high = mvrvLow + bucketSize;
    const inRange = (c: { close: number }) => c.close >= mvrvLow && c.close < high;
    const nearCurrent = (c: { close: number }) => Math.abs(c.close - livePrice) / livePrice < 0.15;

    let i = candles.length - 1;
    while (i >= 0 && nearCurrent(candles[i])) i--;
    while (i >= 0 && !inRange(candles[i])) i--;
    if (i < 0) return null;
    return new Date(candles[i].t).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
    });
  }, [candles, mvrvLow, bucketSize, livePrice]);

  return (
    <div className="min-h-full max-w-4xl mx-auto px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
            style={{ background: coin.color + '22', color: coin.color, border: `1.5px solid ${coin.color}55` }}
          >
            {coin.symbol.replace('USDT', '').slice(0, 3)}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold text-neutral-100">{coin.name}</h1>
              <CoinSelector coins={COINS} value={symbolKey} onChange={setSymbolKey} />
            </div>
            <p className="text-xs text-neutral-500">
              Ordens em aberto + volume histórico por nível de preço · Binance
            </p>
          </div>
        </div>
        <Controls onReload={reload} loading={loading} />
      </header>

      <nav className="flex gap-1 mb-4 border-b border-neutral-800">
        <Tab active={view === 'movement'} onClick={() => setView('movement')}>
          Movimentação <span className="text-[10px] text-emerald-400">● ao vivo</span>
        </Tab>
        <Tab active={view === 'chart'} onClick={() => setView('chart')}>
          Gráfico
        </Tab>
        <Tab active={view === 'orderbook'} onClick={() => setView('orderbook')}>
          Order Book <span className="text-[10px] text-emerald-400">● ao vivo</span>
        </Tab>
      </nav>

      {view === 'movement' && (
        <>
          {showChart && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 mb-3 text-xs text-neutral-400">
              <span>
                Preço agora:{' '}
                {orderBook.book ? (
                  <strong className="text-amber-300">{fmtUsd(livePrice)}</strong>
                ) : (
                  <span className="inline-flex items-center gap-1 text-neutral-500 animate-pulse">
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-400/60" />
                    atualizando preço…
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                <i className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500/80" /> /
                <i className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-500/80" /> Histórico
              </span>
              <span className="flex items-center gap-1.5">
                <i className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-400/40 ring-1 ring-emerald-400/50" /> /
                <i className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-400/40 ring-1 ring-rose-400/50" /> Book (ao vivo)
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-md bg-rose-500/10 ring-1 ring-rose-500/40 px-4 py-3 text-sm text-rose-300 mb-4">
              Erro ao carregar dados: {error}
            </div>
          )}

          {loading && !showChart && (
            <div className="text-sm text-neutral-400 py-12 text-center">
              Baixando histórico da Binance… {progress > 0 && `${progress.toLocaleString('pt-BR')} velas`}
            </div>
          )}

          {showChart && (
            <div className="space-y-3">
              <VolumeFilter
                threshold={threshold}
                max={profile.maxTotal}
                average={average}
                shown={shownCount}
                total={profile.buckets.length}
                asset={asset}
                onChange={setThreshold}
              />

              <div className="flex items-center justify-between gap-2 px-1">
                <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showDays}
                    onChange={(e) => setShowDays(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Mostrar dias de acúmulos
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-500">Faixa (USDT):</span>
                  <div className="flex rounded-md overflow-hidden ring-1 ring-neutral-700">
                    {coin.bucketOptions.map((b) => (
                      <button
                        key={b}
                        onClick={() => setBucketSize(b)}
                        className={`px-3 py-1 text-xs tabular-nums transition ${
                          b === bucketSize
                            ? 'bg-amber-500 text-black font-medium'
                            : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                        }`}
                      >
                        {b.toLocaleString('pt-BR')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-neutral-900/60 ring-1 ring-neutral-800 p-4">
                <CombinedChart
                  profile={profile}
                  book={orderBook.book}
                  livePrice={livePrice}
                  threshold={threshold}
                  showDays={showDays}
                  onSelect={setSelected}
                />
                <p className="text-[11px] text-neutral-600 mt-3">
                  Barras translúcidas (com borda) = ordens em aberto ao vivo; sólidas = volume histórico
                  desde 2017. Cada lado é normalizado pelo seu próprio máximo. Clique numa faixa para detalhes.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {view === 'chart' && (
        <div className="space-y-3">
          {loading && !showChart && (
            <div className="text-sm text-neutral-400 py-12 text-center">
              Baixando histórico da Binance… {progress > 0 && `${progress.toLocaleString('pt-BR')} velas`}
            </div>
          )}

          {showChart && (
            <KpiBar
              ma200={ma200}
              asset={asset}
              isBtc={isBtc}
              onchain={onchain}
              livePrice={livePrice}
              onMvrvClick={() => setShowMvrvDetail((v) => !v)}
            />
          )}

          {/* painel de detalhe LTH-MVRV — entre os cards e o gráfico */}
          {showMvrvDetail && isBtc && (
            <LthMvrvDetailPanel
              mvrv={lthMvrv}
              livePrice={livePrice}
              mvrvLow={mvrvLow}
              bucketSize={bucketSize}
              mvrvBucket={mvrvBucket}
              lastVisitDate={lastVisitDate}
              onClose={() => setShowMvrvDetail(false)}
            />
          )}

          {showChart && (
            <div className="rounded-lg bg-neutral-900/60 ring-1 ring-neutral-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wide text-neutral-500 flex items-center gap-2">
                  Período
                  {fundingRate.loading && <span className="text-neutral-600 animate-pulse normal-case">funding…</span>}
                </span>
                <PeriodTabs period={period} onChange={setPeriod} />
              </div>

              {fundingRate.error && <p className="text-xs text-rose-400">{fundingRate.error}</p>}

              <ChartPanel
                period={period}
                symbol={coin.symbol}
                asset={asset}
                fundingStartYear={fundingStartYear}
                price={priceCandleData}
                funding={fundingBarData}
                volume={volumeHistData}
                ema200Series={ema200ChartSeries}
                lthCostBasisSeries={lthCostBasisSeries}
              />

              <p className="text-[11px] text-neutral-600">
                Preço, funding rate e volume no mesmo eixo de tempo — sempre alinhados. O funding rate do
                perpétuo {coin.symbol} existe desde {fundingStartYear}; antes disso o painel fica vazio.
                Passe o mouse no funding para ver o acumulado, a maior e a menor taxa do período. Arraste
                para dar zoom — os três se movem juntos.
              </p>
            </div>
          )}
        </div>
      )}

      {view === 'orderbook' && (
        <div>
          {orderBook.error && (
            <div className="rounded-md bg-rose-500/10 ring-1 ring-rose-500/40 px-4 py-3 text-sm text-rose-300 mb-4">
              Erro ao carregar o livro: {orderBook.error}
            </div>
          )}
          {!orderBook.book && !orderBook.error && (
            <div className="flex flex-col items-center gap-3 py-16 text-sm text-neutral-400">
              <div className="flex items-center gap-2">
                <span className="inline-block w-3 h-3 rounded-full bg-amber-400 animate-pulse" />
                Carregando livro de ofertas de {coin.name}…
              </div>
              <span className="text-[11px] text-neutral-600">
                Buscando snapshot ao vivo de {coin.symbol} na Binance
              </span>
            </div>
          )}
          {orderBook.book && (
            <div className="rounded-lg bg-neutral-900/60 ring-1 ring-neutral-800 p-4">
              <OrderBookChart book={orderBook.book} asset={asset} onSelect={setSelectedBookBucket} />
              <p className="text-[11px] text-neutral-600 mt-3">
                Snapshot ao vivo da Binance (top 5.000 níveis, atualiza a cada 4s). A liquidez se concentra
                perto do preço — use uma faixa menor para mais detalhe.
              </p>
            </div>
          )}
        </div>
      )}

      {detail && <BucketDetailPanel detail={detail} asset={asset} onClose={() => setSelected(null)} />}
      {bookDetail && <OrderBookDetailPanel detail={bookDetail} asset={asset} onClose={() => setSelectedBookBucket(null)} />}

      <footer className="mt-6 text-[11px] text-neutral-600 leading-relaxed">
        Volume histórico aproximado via klines diárias (split compra/venda pelo <em>taker buy volume</em>).
        Ordens em aberto = snapshot do livro da Binance, atualizado a cada 4s.
      </footer>
    </div>
  );
}

// ─── Componentes de UI ────────────────────────────────────────────────────────

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm -mb-px border-b-2 transition ${
        active
          ? 'border-amber-500 text-neutral-100'
          : 'border-transparent text-neutral-500 hover:text-neutral-300'
      }`}
    >
      {children}
    </button>
  );
}

const NEUTRAL_BADGE = 'bg-neutral-800 text-neutral-400 ring-neutral-700';
const MUTED_BADGE = 'bg-neutral-800 text-neutral-500 ring-neutral-700';
const GREEN = 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30';
const SKY = 'bg-sky-500/15 text-sky-300 ring-sky-500/30';
const ROSE = 'bg-rose-500/15 text-rose-300 ring-rose-500/30';

function KpiBar({ ma200, asset, isBtc, onchain, livePrice, onMvrvClick }: {
  ma200: ReturnType<typeof compute200wEma>;
  asset: string;
  isBtc: boolean;
  onchain: ReturnType<typeof useOnchain>;
  livePrice: number;
  onMvrvClick: () => void;
}) {
  // ── 200 semanas (todas as moedas) ──
  let maBadge = `${ma200.weeks}/200 semanas`;
  let maCls = NEUTRAL_BADGE;
  let maZone = 'Histórico insuficiente para 200 semanas';
  if (ma200.ready) {
    const m = ma200.multiple;
    const pct = (m - 1) * 100;
    maBadge = `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}% ${pct >= 0 ? 'acima' : 'abaixo'}`;
    if (m < 1)        { maCls = GREEN; maZone = 'Abaixo da média (fundo histórico)'; }
    else if (m < 2.4) { maCls = SKY;   maZone = 'Zona normal'; }
    else              { maCls = ROSE;  maZone = 'Historicamente aquecido'; }
  }

  const d = onchain.data;
  const loading = onchain.loading;
  const naSub = loading ? 'Carregando on-chain…' : 'Indisponível';

  return (
    <div className={`grid grid-cols-1 gap-3 ${isBtc ? 'sm:grid-cols-2' : ''}`}>
      <KpiCard
        title={`Média 200 semanas (EMA) · ${asset}`}
        value={ma200.ready ? fmtUsd(ma200.value) : '—'}
        badge={maBadge} badgeCls={maCls}
        sub={maZone}
        tooltip="200-Week EMA (Exponential Moving Average) · Média Exponencial de 200 Semanas — linha verde no gráfico"
      />

      {/* On-chain: exclusivo de BTC */}
      {isBtc && (
        <LthMvrvCard
          mvrv={d?.lthMvrv ?? null}
          price={livePrice}
          naSub={naSub}
          loading={loading}
          onClick={onMvrvClick}
        />
      )}
    </div>
  );
}

function LthMvrvCard({ mvrv, price, naSub, loading, onClick }: {
  mvrv: number | null;
  price: number;
  naSub: string;
  loading: boolean;
  onClick?: () => void;
}) {
  const TT = 'LTH-MVRV (Long-Term Holder Market Value to Realized Value) · MVRV dos Holders de Longo Prazo — linha vermelha (LTH Cost Basis) no gráfico. Clique para detalhes.';
  if (mvrv == null) {
    return (
      <KpiCard
        title="LTH-MVRV · preço de prejuízo"
        value="—"
        badge="on-chain · BTC"
        badgeCls={MUTED_BADGE}
        sub={naSub}
        muted={!loading}
        tooltip={TT}
      />
    );
  }
  const lossPrice = mvrv > 0 ? price / mvrv : 0;
  const pct = (mvrv - 1) * 100;
  const cls = mvrv < 1 ? GREEN : mvrv < 3.5 ? SKY : ROSE;
  return (
    <KpiCard
      title="LTH-MVRV · preço de prejuízo"
      value={fmtUsd(lossPrice)}
      badge={`${pct >= 0 ? '+' : ''}${pct.toFixed(0)}% ${pct >= 0 ? 'acima' : 'abaixo'}`}
      badgeCls={cls}
      sub={`Abaixo disso os LTH ficam no prejuízo · MVRV ${mvrv.toFixed(2)}`}
      tooltip={TT}
      onClick={onClick}
    />
  );
}

function KpiCard({ title, value, badge, badgeCls, sub, muted, tooltip, onClick }: {
  title: string;
  value: string;
  badge: string;
  badgeCls: string;
  sub: string;
  muted?: boolean;
  tooltip?: string;
  onClick?: () => void;
}) {
  return (
    <div
      className={`rounded-lg ring-1 px-4 py-3 transition ${
        muted ? 'bg-neutral-900/30 ring-neutral-800/60' : 'bg-neutral-900/60 ring-neutral-800'
      } ${onClick ? 'cursor-pointer hover:ring-amber-500/40 hover:bg-neutral-900/80' : ''}`}
      title={tooltip}
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] uppercase tracking-wide text-neutral-500 truncate">{title}</span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ring-1 whitespace-nowrap ${badgeCls}`}>{badge}</span>
      </div>
      <div className={`text-xl font-semibold tabular-nums ${muted ? 'text-neutral-600' : 'text-neutral-100'}`}>{value}</div>
      <div className="text-[11px] text-neutral-500 mt-0.5 flex items-center gap-1">
        {sub}
        {onClick && <span className="text-amber-500/60 ml-auto shrink-0">↗ ver detalhes</span>}
      </div>
    </div>
  );
}

// ─── Painel de detalhe LTH-MVRV ───────────────────────────────────────────────

function LthMvrvDetailPanel({ mvrv, livePrice, mvrvLow, bucketSize, mvrvBucket, lastVisitDate, onClose }: {
  mvrv: number | null;
  livePrice: number;
  mvrvLow: number | null;
  bucketSize: number;
  mvrvBucket: import('./types').ProfileBucket | null;
  lastVisitDate: string | null;
  onClose: () => void;
}) {
  const mvrvHigh = mvrvLow != null ? mvrvLow + bucketSize : null;
  const rangeLabel = mvrvLow != null && mvrvHigh != null ? `${fmtUsd(mvrvLow)}–${fmtUsd(mvrvHigh)}` : '—';

  return (
    <div className="rounded-lg bg-neutral-900/80 ring-1 ring-amber-500/30 px-5 py-4 space-y-4">
      {/* cabeçalho */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-neutral-100">
            LTH-MVRV — Bitcoin Long Term Holder MVRV
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Long-Term Holder Market Value to Realized Value
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800 transition shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {/* explicação */}
      <p className="text-xs text-neutral-400 leading-relaxed">
        O <strong className="text-neutral-300">LTH-MVRV</strong> mede a relação entre o valor de mercado
        e o valor realizado dos <em>holders</em> de longo prazo — moedas paradas há mais de 155 dias.
        Quando o MVRV é alto, os LTH estão com grande lucro não realizado e historicamente distribuem
        (vendem); quando cai abaixo de 1, os LTH estão no prejuízo, sinalizando fundos de mercado.
        A <strong className="text-rose-400">linha vermelha</strong> no gráfico mostra o preço de custo
        médio dos LTH (<code className="bg-neutral-800 px-1 rounded text-[10px]">preço / MVRV</code>);
        abaixo dela o mercado entra em território de capitulação.
        {mvrv != null && (
          <> Valor atual: <strong className="text-neutral-200">MVRV {mvrv.toFixed(3)}</strong>
          {' · '}custo médio dos LTH:{' '}
          <strong className="text-rose-300">{fmtUsd(livePrice / mvrv)}</strong>.</>
        )}
      </p>

      {/* métricas da faixa apontada pelo LTH-MVRV */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <DetailMetric
          label="Última vez que Bitcoin esteve neste preço"
          value={lastVisitDate ?? '—'}
          sub={lastVisitDate
            ? `No preço do LTH-MVRV · faixa ${rangeLabel}`
            : 'Sem registro histórico anterior'}
        />
        <DetailMetric
          label="Acumulação de BTC nesta faixa"
          sub={`Entre ${rangeLabel}`}
          value={mvrvBucket ? `${fmtBtc(mvrvBucket.buy + mvrvBucket.sell)} BTC` : '—'}
        />
        <DetailMetric
          label="Dias acumulado nesta faixa"
          value={mvrvBucket ? `${mvrvBucket.days} dias` : '—'}
          sub={mvrvBucket ? `${fmtBtc(mvrvBucket.buy)} compra · ${fmtBtc(mvrvBucket.sell)} venda` : '—'}
        />
      </div>

      {/* links externos */}
      <div>
        <p className="text-[11px] uppercase tracking-wide text-neutral-500 mb-2">Outras Análises possíveis</p>
        <div className="flex flex-wrap gap-2">
          <ExtLink href="https://www.coinglass.com/pro/i/balanced-price"                   label="Balanced Price" />
          <ExtLink href="https://www.coinglass.com/pro/i/long-term-holder-supply-change"   label="Bitcoin Long Term Holder Supply Chg (LTH)" />
          <ExtLink href="https://www.coinglass.com/pt/pro/i/long-term-holder-supply"       label="Bitcoin Long Term Holder Supply" />
        </div>
      </div>
    </div>
  );
}

function DetailMetric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md bg-neutral-800/60 ring-1 ring-neutral-700/60 px-3 py-2.5">
      <div className="text-[11px] text-neutral-500 leading-snug mb-1">{label}</div>
      <div className="text-base font-semibold tabular-nums text-neutral-100">{value}</div>
      <div className="text-[10px] text-neutral-600 mt-0.5 leading-snug">{sub}</div>
    </div>
  );
}

function ExtLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs bg-neutral-800 text-neutral-300 ring-1 ring-neutral-700 hover:ring-amber-500/50 hover:text-amber-300 transition"
    >
      {label}
      <ExternalLink size={11} className="opacity-60" />
    </a>
  );
}

// ─── Outros utilitários ───────────────────────────────────────────────────────

function CoinSelector({ coins, value, onChange }: { coins: CoinConfig[]; value: string; onChange: (s: string) => void }) {
  return (
    <div className="relative flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-neutral-800/80 text-neutral-300 text-xs rounded pl-2 pr-6 py-0.5 border border-neutral-700 focus:outline-none focus:ring-1 focus:ring-amber-500/50 cursor-pointer hover:border-neutral-600 transition"
      >
        {coins.map((c) => (
          <option key={c.symbol} value={c.symbol}>
            {c.name} · {c.symbol}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="absolute right-1.5 text-neutral-500 pointer-events-none" />
    </div>
  );
}

function PeriodTabs({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  const opts: { label: string; value: Period }[] = [
    { label: 'Diário', value: 'D' },
    { label: 'Semanal', value: 'W' },
    { label: 'Mensal', value: 'M' },
    { label: 'Trimestral', value: 'Q' },
    { label: 'Semestral', value: 'S' },
    { label: 'Anual', value: 'Y' },
  ];
  return (
    <div className="flex flex-wrap gap-1 justify-end">
      {opts.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`px-3 py-1 text-xs rounded transition ${
            period === o.value
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
              : 'text-neutral-500 hover:text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
