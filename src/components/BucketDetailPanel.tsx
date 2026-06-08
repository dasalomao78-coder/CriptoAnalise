import { X } from 'lucide-react';
import type { BucketDetail } from '../types';
import { fmtBtc, fmtDate, fmtPct, fmtRange, fmtUsd, fmtUsdCompact } from '../services/format';

interface Props {
  detail: BucketDetail;
  asset: string;
  onClose: () => void;
}

const SIDE_LABEL = {
  support: { text: 'Suporte', cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' },
  resistance: { text: 'Resistência', cls: 'bg-rose-500/15 text-rose-300 ring-rose-500/30' },
  current: { text: 'Preço atual', cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
} as const;

const ZONE_LABEL = {
  HVN: { text: 'Alto volume (HVN)', cls: 'bg-sky-500/15 text-sky-300 ring-sky-500/30' },
  LVN: { text: 'Baixo volume (LVN)', cls: 'bg-neutral-600/20 text-neutral-300 ring-neutral-500/30' },
  normal: null,
} as const;

export default function BucketDetailPanel({ detail, asset, onClose }: Props) {
  const buyPct = detail.total > 0 ? detail.buy / detail.total : 0;
  const sellPct = 1 - buyPct;
  const zone = ZONE_LABEL[detail.zone];

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <aside className="fixed right-0 top-0 h-full w-full max-w-md z-50 bg-neutral-950 ring-1 ring-neutral-800 shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-neutral-950/95 backdrop-blur px-5 py-4 border-b border-neutral-800 flex items-start justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-neutral-500">Faixa de preço</div>
            <div className="text-lg font-semibold text-neutral-100 tabular-nums">
              {fmtRange(detail.priceLow, detail.priceHigh)}
            </div>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-100 p-1">
            <X size={20} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-5">
          {/* badges */}
          <div className="flex flex-wrap gap-2">
            <Badge {...SIDE_LABEL[detail.side]} />
            {zone && <Badge {...zone} />}
            <Badge
              text={`${detail.distanceFromPrice >= 0 ? '+' : ''}${fmtUsd(detail.distanceFromPrice)} do preço`}
              cls="bg-neutral-800 text-neutral-300 ring-neutral-700"
            />
          </div>

          {/* totais */}
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Volume total" value={`${fmtBtc(detail.total)} ${asset}`} sub={fmtUsdCompact(detail.totalQuote)} />
            <Stat label="% do histórico" value={fmtPct(detail.shareOfTotal)} sub={`${detail.rank}º maior`} />
          </div>

          {/* split compra/venda */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-emerald-400">Compra {fmtPct(buyPct)}</span>
              <span className="text-rose-400">{fmtPct(sellPct)} Venda</span>
            </div>
            <div className="flex h-3 rounded overflow-hidden">
              <div className="bg-emerald-500" style={{ width: `${buyPct * 100}%` }} />
              <div className="bg-rose-500" style={{ width: `${sellPct * 100}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-neutral-500 mt-1 tabular-nums">
              <span>{fmtBtc(detail.buy)} {asset}</span>
              <span>{fmtBtc(detail.sell)} {asset}</span>
            </div>
          </div>

          {/* histórico */}
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Velas na faixa" value={detail.candleCount.toLocaleString('pt-BR')} />
            <Stat label="Média por vela" value={`${fmtBtc(detail.avgPerCandle)} ${asset}`} />
            <Stat label="Primeira vez" value={detail.firstTime ? fmtDate(detail.firstTime) : '—'} />
            <Stat label="Última vez" value={detail.lastTime ? fmtDate(detail.lastTime) : '—'} />
          </div>

          {/* construção por ano */}
          <YearChart detail={detail} />
        </div>
      </aside>
    </>
  );
}

function Badge({ text, cls }: { text: string; cls: string }) {
  return <span className={`text-[11px] px-2 py-0.5 rounded-full ring-1 ${cls}`}>{text}</span>;
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-neutral-900 ring-1 ring-neutral-800 px-3 py-2">
      <div className="text-[11px] text-neutral-500">{label}</div>
      <div className="text-sm font-semibold text-neutral-100 tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-neutral-500 tabular-nums">{sub}</div>}
    </div>
  );
}

/** Linha do tempo: em quais anos o volume desta faixa foi construído. */
function YearChart({ detail }: { detail: BucketDetail }) {
  const max = detail.byYear.reduce((m, y) => Math.max(m, y.total), 0);
  if (detail.byYear.length === 0) return null;

  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-neutral-500 mb-2">
        Construção do volume por ano
      </div>
      <div className="space-y-1">
        {detail.byYear.map((y) => {
          const buyW = max > 0 ? (y.buy / max) * 100 : 0;
          const sellW = max > 0 ? (y.sell / max) * 100 : 0;
          return (
            <div key={y.year} className="flex items-center gap-2 text-[11px]">
              <span className="w-9 text-neutral-500 tabular-nums">{y.year}</span>
              <div className="flex-1 flex h-3 bg-neutral-900 rounded-sm overflow-hidden">
                <div className="bg-emerald-500/80" style={{ width: `${buyW}%` }} />
                <div className="bg-rose-500/80" style={{ width: `${sellW}%` }} />
              </div>
              <span className="w-14 text-right text-neutral-400 tabular-nums">{fmtBtc(y.total)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
