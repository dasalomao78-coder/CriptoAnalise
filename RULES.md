# CLAUDE.md — Instruções Permanentes para Claude Code (CriptoAnalise)

> Este arquivo é lido automaticamente pelo Claude Code a cada sessão.
> As regras abaixo são obrigatórias e têm prioridade sobre qualquer instrução ad-hoc.

---

## Stack do Projeto

- **Frontend**: React 19 + TypeScript + Tailwind CSS 4 + Vite 6
- **Gráficos**: `lightweight-charts` v5 (multi-pane: candles, funding rate, volume)
- **Ícones**: `lucide-react`
- **APIs externas** (públicas, sem chave):
  - **Binance Spot** (`api.binance.com`) — klines diárias, snapshot do livro
  - **Binance Futures** (`fapi.binance.com`) — funding rate histórico; moedas `futuresOnly` usam só este endpoint
  - **BGeometrics** (`bitcoin-data.com` ou similar via `BG_FILES`) — `lth_mvrv.json` (única série on-chain usada hoje)
- **Sem backend próprio**: tudo client-side; cache em `localStorage`.
- **Sem auth, sem banco de dados.**

---

## 1. Segurança e Chaves de API

- Todas as APIs usadas hoje são **públicas e gratuitas** — não há chaves no projeto.
- Se uma nova funcionalidade exigir **API paga ou autenticada**, alertar o usuário antes de implementar.
- Nunca commitar `.env*` (já no `.gitignore`).
- Cuidado com **rate-limits**: a Binance limita ~1200 req/min por IP; BGeometrics responde lento — manter o cache de 6h do `useOnchain` (`btc-onchain:N`) e o backoff por símbolo do `useVolumeProfile`.

## 2. Cache no `localStorage`

- Toda mudança no formato do payload cacheado exige **bump na cache key** (`btc-onchain:4` → `:5`, etc.) — senão usuários verão dados quebrados até o TTL expirar.
- TTLs estabelecidos: on-chain 6h, volume profile por símbolo até reload manual.
- Nunca lançar exceção se `localStorage` falhar (`QuotaExceededError`, modo privado) — sempre `try/catch` silencioso.

## 3. Qualidade de Código

- **DRY**: reutilizar hooks (`useVolumeProfile`, `useOrderBook`, `useFundingRate`, `useOnchain`) e serviços de `src/services/` antes de criar novos.
- Não adicionar comentários que explicam o QUÊ — só comentar o POR QUÊ quando não for óbvio (especialmente para fórmulas on-chain ou bucketing).
- Não adicionar tratamento de erro para cenários impossíveis; não adicionar feature flags desnecessários.
- Preferir editar arquivos existentes a criar novos.
- TypeScript strict — rodar `npm run lint` (= `tsc --noEmit`) antes de declarar tarefa pronta.

## 4. Regras Críticas para este Projeto

- **Não alterar cálculos de volume profile** (`services/volumeProfile.ts`, `services/bucketDetail.ts`) sem autorização explícita — afetam o gráfico principal de Movimentação e o painel de detalhe.
- **Não alterar indicadores on-chain** (`services/indicators.ts` — `compute200wEma`, `compute200wEmaSeries`, `computeLthCostBasisSeries`) sem autorização — alteram as linhas verde e vermelha do `ChartPanel`.
- **Não alterar a agregação por período** (`services/aggregatePeriod.ts`) sem autorização — qualquer mudança em `aggregatePriceCandles` / `aggregateFundingBars` / `aggregateVolume` / `aggregateLinePoints` desalinha as linhas sobrepostas com os candles.
- **`lightweight-charts` v5**: `lineWidth` aceita apenas inteiros (`1`, `2`, `3`…) — `1.5` quebra build com erro de tipo.
- **Time keys** devem casar exatamente entre séries sobrepostas — `aggregateLinePoints()` resamostra séries diárias para o período do gráfico justamente para garantir alinhamento.
- **Bucket do volume profile**: `priceLow` é `Math.floor(price / bucketSize) * bucketSize` — qualquer comparação com `priceLow` deve usar tolerância (`Math.abs(b.priceLow - x) < bucketSize * 0.01`), pois floats.
- **Preço ao vivo** vem de `orderBook.book?.midPrice` com fallback para `profile.currentPrice` — manter essa cadeia, o book demora alguns segundos para chegar.
- **Reset ao trocar de moeda**: ao mudar `symbolKey`, resetar `selected`, `selectedBookBucket`, `threshold`, `bucketSize` (= `coin.defaultBucket`) e `showMvrvDetail`.
- **Moedas `futuresOnly`** (ex: HYPE): forçar `/fapi` para klines e book — spot não existe.
- Painéis on-chain (LTH-MVRV) são **exclusivos de BTC** — não renderizar para outras moedas, nem como card cinza.
- Erros de UI devem aparecer inline (caixa `bg-rose-500/10 ring-rose-500/40`) — **nunca `alert()`**.

## 5. Ambientes

- Servidor de dev: `npm run dev` (Vite na porta 3001; se ocupada, sobe em 3002, 3003, 3004…).
- Todas as alterações são testadas localmente antes de qualquer deploy.
- Deploy para **Produção** exige autorização explícita do usuário com a palavra-chave:
  > **`@Viraremprodução`**
- Sem essa palavra-chave, nunca fazer push para `main` nem acionar deploy.

## 6. Changelog Obrigatório

- A cada sessão com modificações, atualizar `CHANGELOG.md` na raiz do projeto com:
  - Data e hora
  - Objetivo das alterações
  - Modificações técnicas detalhadas (arquivos, funções, motivo)
- Se `CHANGELOG.md` ainda não existir, criar com formato compatível ao do projeto Pajé Astral.

## 7. Git

- Commits apenas quando o usuário solicitar explicitamente.
- Prefira commits atômicos e descritivos (feat / fix / refactor / chore).
- Nunca usar `--no-verify`, `--force` em `main`, ou `git reset --hard` sem confirmação do usuário.

---

*Espelho do `CLAUDE.md` deste projeto, mantido para consulta humana e compatibilidade com outras IDEs (Antigravity/Cline).*
