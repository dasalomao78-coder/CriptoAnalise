import { RefreshCw } from 'lucide-react';

interface Props {
  onReload: () => void;
  loading: boolean;
}

export default function Controls({ onReload, loading }: Props) {
  return (
    <button
      onClick={onReload}
      disabled={loading}
      className="flex items-center gap-1.5 px-3 py-1 text-xs rounded-md bg-neutral-800 text-neutral-300 ring-1 ring-neutral-700 hover:bg-neutral-700 disabled:opacity-50"
    >
      <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
      Atualizar
    </button>
  );
}
