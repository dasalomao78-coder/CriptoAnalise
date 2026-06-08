import type { OrderBook, OrderBookBucket } from '../types';
import { fmtBtc, fmtUsd } from '../services/format';

interface Props {
  book: OrderBook;
  asset: string;
  onSelect: (bucket: OrderBookBucket) => void;
}

/**
 * Livro de ofertas ao vivo, espelhando a tabela "Ordens em Aberto" da planilha:
 * ordens de VENDA (asks) crescem para a esquerda, ordens de COMPRA (bids) para a
 * direita, com a faixa de preço no centro. O spread atual fica destacado.
 */
export default function OrderBookChart({ book, asset, onSelect }: Props) {
  const { buckets, maxVol, midPrice } = book;
  const midLow = Math.floor(midPrice / book.bucketSize) * book.bucketSize;
  const imbalance = book.totalBids + book.totalAsks > 0
    ? book.totalBids / (book.totalBids + book.totalAsks)
    : 0.5;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
        <div className="flex gap-4 text-neutral-400">
          <span>Melhor compra: <strong className="text-emerald-400">{fmtUsd(book.bestBid)}</strong></span>
          <span>Melhor venda: <strong className="text-rose-400">{fmtUsd(book.bestAsk)}</strong></span>
          <span>Spread: <strong className="text-neutral-200">{fmtUsd(book.bestAsk - book.bestBid)}</strong></span>
        </div>
        <Imbalance ratio={imbalance} bids={book.totalBids} asks={book.totalAsks} asset={asset} />
      </div>

      <div className="flex flex-col gap-px">
        <Header asset={asset} />
        {buckets.map((b) => (
          <Row key={b.priceLow} bucket={b} maxVol={maxVol} isMid={b.priceLow === midLow} asset={asset} onClick={() => onSelect(b)} />
        ))}
      </div>
      <p className="text-[11px] text-neutral-600 mt-2">Clique numa faixa para ver análise detalhada.</p>
    </div>
  );
}

function Imbalance({ ratio, bids, asks, asset }: { ratio: number; bids: number; asks: number; asset: string }) {
  return (
    <div className="flex items-center gap-2" title={`Compra ${fmtBtc(bids)} ${asset} · Venda ${fmtBtc(asks)} ${asset}`}>
      <span className="text-neutral-500">Pressão:</span>
      <div className="flex h-2 w-28 rounded overflow-hidden ring-1 ring-neutral-700">
        <div className="bg-emerald-500" style={{ width: `${ratio * 100}%` }} />
        <div className="bg-rose-500" style={{ width: `${(1 - ratio) * 100}%` }} />
      </div>
      <span className={ratio >= 0.5 ? 'text-emerald-400' : 'text-rose-400'}>
        {Math.round(ratio * 100)}% compra
      </span>
    </div>
  );
}

function Header({ asset }: { asset: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center text-[11px] uppercase tracking-wide text-neutral-500 pb-1">
      <div className="text-right pr-2">Ordens de Venda ({asset})</div>
      <div className="px-3 text-center">Faixa de Preço</div>
      <div className="text-left pl-2">Ordens de Compra ({asset})</div>
    </div>
  );
}

function Row({ bucket, maxVol, isMid, asset, onClick }: { bucket: OrderBookBucket; maxVol: number; isMid: boolean; asset: string; onClick: () => void }) {
  const askPct = maxVol > 0 ? (bucket.asks / maxVol) * 100 : 0;
  const bidPct = maxVol > 0 ? (bucket.bids / maxVol) * 100 : 0;

  return (
    <div
      onClick={onClick}
      className={`grid grid-cols-[1fr_auto_1fr] items-center h-6 group cursor-pointer hover:bg-neutral-800/40 rounded ${
        isMid ? 'bg-amber-400/10 ring-1 ring-amber-400/40' : ''
      }`}
      title={`${fmtUsd(bucket.priceLow)} – ${fmtUsd(bucket.priceHigh)}\nCompra: ${fmtBtc(bucket.bids)} ${asset}\nVenda: ${fmtBtc(bucket.asks)} ${asset}`}
    >
      <div className="flex items-center justify-end gap-2 pr-2">
        <span className="text-[11px] text-neutral-400 tabular-nums opacity-0 group-hover:opacity-100 transition">
          {fmtBtc(bucket.asks)}
        </span>
        <div className="h-3.5 rounded-l-sm bg-rose-500/80" style={{ width: `${askPct}%` }} />
      </div>

      <div className={`px-3 text-center text-xs tabular-nums ${isMid ? 'text-amber-300 font-semibold' : 'text-neutral-300'}`}>
        {fmtUsd(bucket.priceLow)}
        {isMid && <span className="ml-1 text-[10px] text-amber-400">● spread</span>}
      </div>

      <div className="flex items-center justify-start gap-2 pl-2">
        <div className="h-3.5 rounded-r-sm bg-emerald-500/80" style={{ width: `${bidPct}%` }} />
        <span className="text-[11px] text-neutral-400 tabular-nums opacity-0 group-hover:opacity-100 transition">
          {fmtBtc(bucket.bids)}
        </span>
      </div>
    </div>
  );
}
