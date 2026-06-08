const usd0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd3 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const usd4 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const usd5 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 5, maximumFractionDigits: 5 });
const usdShort = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' });
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

/**
 * Preço em USDT com casas decimais adaptativas ao valor:
 *  >=100 sem decimais, >=1 com 2 decimais, >=0.1 com 3, >=0.01 com 4, senão 5.
 */
export function fmtUsd(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 100) return usd0.format(n);
  if (abs >= 1)   return usd2.format(n);
  if (abs >= 0.1) return usd3.format(n);
  if (abs >= 0.01) return usd4.format(n);
  return usd5.format(n);
}
export const fmtBtc = (n: number) => usdShort.format(n);
/** USDT compacto com cifrão: "US$ 1,2 bi" */
export const fmtUsdCompact = (n: number) => `US$ ${usdShort.format(n)}`;

/** Valor compacto estilo K/M para rótulos dentro de barras: "471k", "2,5 M", "0,10 k". */
export function fmtKM(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} M`;
  if (n >= 1e4) return `${Math.round(n / 1e3).toLocaleString('pt-BR')}k`;
  if (n >= 1e3) return `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`;
  if (n > 0) return `${(n / 1e3).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} k`;
  return '0';
}
export const fmtDate = (ms: number) => date.format(ms);
export const fmtMonthYear = (ms: number) => monthYear.format(ms);
export const fmtPct = (n: number) => pct.format(n);

/** "54.000 – 55.000" (usa a mesma escala adaptativa de fmtUsd). */
export const fmtRange = (low: number, high: number) => `${fmtUsd(low)} – ${fmtUsd(high)}`;
