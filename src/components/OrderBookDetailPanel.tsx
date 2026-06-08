import { X } from 'lucide-react';
import type { OrderBookDetail } from '../types';
import { fmtBtc, fmtPct, fmtRange, fmtUsd } from '../services/format';

interface Props {
  detail: OrderBookDetail;
  asset: string;
  onClose: () => void;
}

export default function OrderBookDetailPanel({ detail, asset, onClose }: Props) {
  const { bids, asks, imbalance } = detail;
  const bucketTotal = bids + asks;
  const bidPct = bucketTotal > 0 ? bids / bucketTotal : 0;
  const globalBidPct = detail.totalBids + detail.totalAsks > 0
    ? detail.totalBids / (detail.totalBids + detail.totalAsks)
    : 0.5;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <aside className="fixed right-0 top-0 h-full w-full max-w-md z-50 bg-neutral-950 ring-1 ring-neutral-800 shadow-2xl overflow-y-auto">
        {/* header */}
        <div className="sticky top-0 bg-neutral-950/95 backdrop-blur px-5 py-4 border-b border-neutral-800 flex items-start justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-neutral-500">Faixa do Order Book</div>
            <div className="text-lg font-semibold text-neutral-100 tabular-nums">
              {fmtRange(detail.priceLow, detail.priceHigh)}
            </div>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-100 p-1">
            <X size={20} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-5">
          {/* faixa selecionada */}
          <Section title="Faixa selecionada">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Compra (bids)" value={`${fmtBtc(bids)} ${asset}`} cls="text-emerald-400" />
              <Stat label="Venda (asks)" value={`${fmtBtc(asks)} ${asset}`} cls="text-rose-400" />
            </div>
            <ImbalanceBar
              label="Imbalance da faixa"
              ratio={bidPct}
              left={`Compra ${fmtPct(bidPct)}`}
              right={`${fmtPct(1 - bidPct)} Venda`}
              leftBtc={fmtBtc(bids)}
              rightBtc={fmtBtc(asks)}
              asset={asset}
            />
            <ImbalanceBadge value={imbalance} />
          </Section>

          {/* métricas globais */}
          <Section title="Book global">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Spread" value={fmtUsd(detail.spread)} sub={fmtPct(detail.spreadPct)} />
              <Stat label="Bid/Ask Ratio" value={detail.bidAskRatio.toFixed(2)} sub={detail.bidAskRatio >= 1 ? 'Pressão compradora' : 'Pressão vendedora'} />
              <Stat label="Total Compra" value={`${fmtBtc(detail.totalBids)} ${asset}`} cls="text-emerald-400" />
              <Stat label="Total Venda" value={`${fmtBtc(detail.totalAsks)} ${asset}`} cls="text-rose-400" />
            </div>
            <ImbalanceBar
              label="Pressão global"
              ratio={globalBidPct}
              left={`Compra ${fmtPct(globalBidPct)}`}
              right={`${fmtPct(1 - globalBidPct)} Venda`}
              leftBtc={fmtBtc(detail.totalBids)}
              rightBtc={fmtBtc(detail.totalAsks)}
              asset={asset}
            />
          </Section>

          {/* walls */}
          <Section title="Paredes (Walls)">
            <div className="grid grid-cols-2 gap-3">
              {detail.topBidWall && (
                <WallCard
                  label="Maior muro de compra"
                  wall={detail.topBidWall}
                  variant="buy"
                  asset={asset}
                />
              )}
              {detail.topAskWall && (
                <WallCard
                  label="Maior muro de venda"
                  wall={detail.topAskWall}
                  variant="sell"
                  asset={asset}
                />
              )}
            </div>
          </Section>

          {/* profundidade acumulada */}
          <Section title="Profundidade acumulada">
            <p className="text-[11px] text-neutral-500 mb-2">
              Quanto {asset} está disponível para absorver uma variação de preço em cada direção.
            </p>
            <div className="space-y-1.5">
              <div className="grid grid-cols-[40px_1fr_1fr] gap-2 text-[11px] text-neutral-500 uppercase tracking-wide pb-1 border-b border-neutral-800">
                <span>%</span>
                <span className="text-emerald-400 text-center">↓ Compra</span>
                <span className="text-rose-400 text-center">↑ Venda</span>
              </div>
              {detail.depth.map((d) => {
                const maxDepth = Math.max(...detail.depth.map((x) => Math.max(x.bids, x.asks)));
                const bidW = maxDepth > 0 ? (d.bids / maxDepth) * 100 : 0;
                const askW = maxDepth > 0 ? (d.asks / maxDepth) * 100 : 0;
                return (
                  <div key={d.pct} className="grid grid-cols-[40px_1fr_1fr] gap-2 items-center">
                    <span className="text-[11px] text-neutral-400 tabular-nums">{d.pct}%</span>
                    <div className="flex flex-col gap-0.5">
                      <div className="h-2 bg-emerald-500/30 rounded-sm overflow-hidden">
                        <div className="h-full bg-emerald-500/80" style={{ width: `${bidW}%` }} />
                      </div>
                      <span className="text-[10px] text-neutral-400 tabular-nums text-center">{fmtBtc(d.bids)} {asset}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="h-2 bg-rose-500/30 rounded-sm overflow-hidden">
                        <div className="h-full bg-rose-500/80" style={{ width: `${askW}%` }} />
                      </div>
                      <span className="text-[10px] text-neutral-400 tabular-nums text-center">{fmtBtc(d.asks)} {asset}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        </div>
      </aside>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-neutral-500 mb-2">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Stat({ label, value, sub, cls }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="rounded-lg bg-neutral-900 ring-1 ring-neutral-800 px-3 py-2">
      <div className="text-[11px] text-neutral-500">{label}</div>
      <div className={`text-sm font-semibold tabular-nums ${cls ?? 'text-neutral-100'}`}>{value}</div>
      {sub && <div className="text-[11px] text-neutral-500">{sub}</div>}
    </div>
  );
}

function ImbalanceBar({
  label, ratio, left, right, leftBtc, rightBtc, asset,
}: {
  label: string; ratio: number; left: string; right: string; leftBtc: string; rightBtc: string; asset: string;
}) {
  return (
    <div className="rounded-lg bg-neutral-900 ring-1 ring-neutral-800 px-3 py-2">
      <div className="text-[11px] text-neutral-500 mb-1">{label}</div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-emerald-400">{left}</span>
        <span className="text-rose-400">{right}</span>
      </div>
      <div className="flex h-3 rounded overflow-hidden">
        <div className="bg-emerald-500" style={{ width: `${ratio * 100}%` }} />
        <div className="bg-rose-500" style={{ width: `${(1 - ratio) * 100}%` }} />
      </div>
      <div className="flex justify-between text-[11px] text-neutral-500 mt-1 tabular-nums">
        <span>{leftBtc} {asset}</span>
        <span>{rightBtc} {asset}</span>
      </div>
    </div>
  );
}

function ImbalanceBadge({ value }: { value: number }) {
  const pct = Math.round(Math.abs(value) * 100);
  const isBuy = value >= 0;
  const cls = isBuy
    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
    : 'bg-rose-500/15 text-rose-300 ring-rose-500/30';
  const label = value === 0 ? 'Neutro' : `${isBuy ? 'Compra' : 'Venda'} dominante ${pct}%`;
  return <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full ring-1 ${cls}`}>{label}</span>;
}

function WallCard({ label, wall, variant, asset }: { label: string; wall: { priceLow: number; priceHigh: number; volume: number }; variant: 'buy' | 'sell'; asset: string }) {
  const cls = variant === 'buy'
    ? 'ring-emerald-500/30 bg-emerald-500/5'
    : 'ring-rose-500/30 bg-rose-500/5';
  const valueCls = variant === 'buy' ? 'text-emerald-400' : 'text-rose-400';
  return (
    <div className={`rounded-lg ring-1 px-3 py-2 ${cls}`}>
      <div className="text-[11px] text-neutral-500">{label}</div>
      <div className={`text-sm font-semibold tabular-nums ${valueCls}`}>{fmtBtc(wall.volume)} {asset}</div>
      <div className="text-[11px] text-neutral-400 tabular-nums">{fmtRange(wall.priceLow, wall.priceHigh)}</div>
    </div>
  );
}
