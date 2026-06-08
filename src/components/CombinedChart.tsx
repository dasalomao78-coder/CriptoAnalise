import type { OrderBook, ProfileBucket, VolumeProfile } from '../types';
import { fmtKM, fmtUsd } from '../services/format';

interface Props {
  profile: VolumeProfile;
  book: OrderBook | null;
  /** preço ao vivo (mid do book) — usado para a linha atual e o filtro */
  livePrice: number;
  threshold: number;
  /** mostra a contagem de dias acumulados ao lado do preço */
  showDays: boolean;
  onSelect: (bucket: ProfileBucket) => void;
}

/**
 * Tela "Movimentação": ordens em aberto (Book) e volume histórico no mesmo eixo
 * de preço. Da borda para o centro:
 *   Compra Book | Venda Hist | PREÇO | Compra Hist | Venda Book
 * Cada lado (Book / Histórico) é normalizado pelo seu próprio máximo, pois as
 * escalas diferem em ordens de grandeza.
 */
export default function CombinedChart({ profile, book, livePrice, threshold, showDays, onSelect }: Props) {
  const { maxTotal, bucketSize } = profile;
  const currentLow = Math.floor(livePrice / bucketSize) * bucketSize;

  const obMap = new Map(book?.buckets.map((b) => [b.priceLow, b]) ?? []);
  const obMax = book?.maxVol ?? 0;

  // filtra pelo volume mínimo, mas sempre mantém a faixa do preço atual
  const visible = profile.buckets.filter((b) => b.total >= threshold || b.priceLow === currentLow);

  return (
    <div className="flex flex-col gap-px">
      <Header hasBook={!!book} />
      {visible.map((b) => {
        const ob = obMap.get(b.priceLow);
        const isCurrent = b.priceLow === currentLow;
        return (
          <div
            key={b.priceLow}
            onClick={() => onSelect(b)}
            className={`${COLS} h-7 group cursor-pointer hover:bg-neutral-800/40 rounded ${
              isCurrent ? 'bg-amber-400/10 ring-1 ring-amber-400/40' : ''
            }`}
          >
            {/* Compra Book (externa esquerda) */}
            <BarCell value={ob?.bids ?? 0} max={obMax} dir="left" variant="bookBuy" />
            {/* Venda Histórico (interna esquerda) */}
            <BarCell value={b.sell} max={maxTotal} dir="left" variant="histSell" />
            {/* Preço — ao vivo na linha atual */}
            <div className={`px-2 text-center text-xs tabular-nums whitespace-nowrap ${isCurrent ? 'text-amber-300 font-semibold' : 'text-neutral-300'}`}>
              {isCurrent ? fmtUsd(livePrice) : fmtUsd(b.priceLow)}
              {showDays && <span className="text-neutral-500 font-normal"> · {b.days}d</span>}
            </div>
            {/* Compra Histórico (interna direita) */}
            <BarCell value={b.buy} max={maxTotal} dir="right" variant="histBuy" />
            {/* Venda Book (externa direita) */}
            <BarCell value={ob?.asks ?? 0} max={obMax} dir="right" variant="bookSell" />
          </div>
        );
      })}
    </div>
  );
}

const COLS = 'grid grid-cols-[1fr_1.4fr_auto_1.4fr_1fr] items-center';

const VARIANT = {
  histSell: 'bg-rose-500/80 text-white',
  histBuy: 'bg-emerald-500/80 text-white',
  bookSell: 'bg-rose-400/40 ring-1 ring-rose-400/60 text-rose-100',
  bookBuy: 'bg-emerald-400/40 ring-1 ring-emerald-400/60 text-emerald-100',
} as const;

function BarCell({
  value,
  max,
  dir,
  variant,
}: {
  value: number;
  max: number;
  dir: 'left' | 'right';
  variant: keyof typeof VARIANT;
}) {
  if (value <= 0) return <div />;
  const pct = max > 0 ? (value / max) * 100 : 0;
  const left = dir === 'left';

  return (
    <div className={`flex ${left ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`h-5 flex items-center overflow-visible ${
          left ? 'justify-end pr-1 rounded-l-sm' : 'justify-start pl-1 rounded-r-sm'
        } ${VARIANT[variant]}`}
        style={{ width: `${pct}%` }}
      >
        <span className="text-[10px] leading-none whitespace-nowrap tabular-nums">{fmtKM(value)}</span>
      </div>
    </div>
  );
}

function Header({ hasBook }: { hasBook: boolean }) {
  return (
    <div className={`${COLS} text-[10px] uppercase tracking-wide text-neutral-500 pb-1`}>
      <div className="text-right pr-1">{hasBook ? 'Compra Book' : ''}</div>
      <div className="text-right pr-2">Venda Hist.</div>
      <div className="px-2 text-center">Preço</div>
      <div className="text-left pl-2">Compra Hist.</div>
      <div className="text-left pl-1">{hasBook ? 'Venda Book' : ''}</div>
    </div>
  );
}
