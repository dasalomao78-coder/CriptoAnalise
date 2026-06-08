import { Filter } from 'lucide-react';
import { fmtBtc } from '../services/format';

interface Props {
  threshold: number;
  max: number;
  average: number;
  shown: number;
  total: number;
  asset: string;
  onChange: (v: number) => void;
}

export default function VolumeFilter({ threshold, max, average, shown, total, asset, onChange }: Props) {
  return (
    <div className="rounded-lg bg-neutral-900/60 ring-1 ring-neutral-800 px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs text-neutral-300">
          <Filter size={13} className="text-amber-400" />
          Volume mínimo da faixa
        </div>
        <div className="text-xs text-neutral-400 tabular-nums">
          <strong className="text-amber-300">{fmtBtc(threshold)} {asset}</strong>
          <span className="text-neutral-600"> · {shown}/{total} faixas</span>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={Math.ceil(max)}
        step={Math.max(1, Math.round(max / 200))}
        value={threshold}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-amber-500"
      />

      <div className="flex items-center justify-between mt-1.5 text-[11px] text-neutral-500">
        <button onClick={() => onChange(0)} className="hover:text-neutral-300">Tudo</button>
        <button
          onClick={() => onChange(Math.round(average))}
          className="hover:text-amber-300"
        >
          Média ({fmtBtc(average)})
        </button>
        <button onClick={() => onChange(Math.ceil(max))} className="hover:text-neutral-300">Máx</button>
      </div>
    </div>
  );
}
