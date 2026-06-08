# Changelog - CriptoAnalise

Este arquivo registra o histórico detalhado de todas as alterações, atualizações e correções executadas no projeto.

---

## [2026-06-08] - Sessão de Limpeza On-chain + Painel de Detalhe LTH-MVRV

### Objetivo:
*   **Remoção de indicadores ruidosos**: Os cards e gráficos de `Balanced Price`, `LTH Supply` e `LTH Net Position Change` estavam exibindo valores divergentes das fontes públicas de referência (BMPro, Coinglass) — após investigação não foi possível confiar nos dados da API gratuita. Decisão: remover por completo do app e oferecer apenas links externos para consulta.
*   **Painel de detalhe LTH-MVRV**: Tornar o card `LTH-MVRV` clicável, abrindo um painel com explicação do indicador e três métricas contextuais da faixa de preço apontada pelo custo médio dos LTH (`livePrice / mvrv`).
*   **Governança do projeto**: Criar `CLAUDE.md` (instruções permanentes para Claude Code), `RULES.md` (espelho humano) e este `CHANGELOG.md`.

### Modificações Técnicas Efetuadas:

##### Remoção de Indicadores On-chain Não-Confiáveis

*   **API on-chain simplificada** ([src/services/onchain.ts](src/services/onchain.ts)):
    *   `OnchainKpis` reduzido a `{ lthMvrv, lthMvrvRawPairs }` — eliminados `balancedPrice`, `balancedPriceSeries`, `lthSupply`, `lthSupplyPerc`, `lthSupplyPercSeries`, `lthNetPositionChange`, `lthNpcSeries`.
    *   `fetchOnchainKpis()` agora só baixa `lth_mvrv.json` do BGeometrics.

*   **Cache key bumped** ([src/hooks/useOnchain.ts](src/hooks/useOnchain.ts)):
    *   `CACHE_KEY = 'btc-onchain:4'` (de `:3`) — força re-fetch com o novo formato de payload nos clientes existentes.

*   **`ChartPanel` enxugado** ([src/components/ChartPanel.tsx](src/components/ChartPanel.tsx)):
    *   Removidos props `balancedPriceSeries`, `lthSupplyPercSeries`, `lthNpcSeries` e respectivos refs/maps/séries.
    *   Removidos panes 3 (LTH Supply %) e 4 (LTH NPC) — o gráfico volta a 3 panes (candles + funding + volume).
    *   Altura fixa em `560px` (antes variava entre `820px` para BTC e `560px` para o resto).
    *   Mantidos apenas `ema200Series` (linha verde sólida, EMA 200 semanas) e `lthCostBasisSeries` (linha vermelha tracejada, `preço / MVRV`).

*   **`App.tsx` — limpeza de memos e cards quebrados**:
    *   Removidos memos `balancedPriceChartSeries`, `lthSupplyPercChartSeries`, `lthNpcChartSeries` (referenciavam campos que não existem mais em `OnchainKpis`).
    *   Removidos componentes `BalancedPriceCard`, `LthSupplyCard`, `LthNpcCard`.
    *   `KpiBar` simplificado: agora exibe apenas 200W EMA (todas as moedas) + LTH-MVRV (somente BTC), em grid de 2 colunas.

##### Novo Painel de Detalhe LTH-MVRV (clique no card)

*   **Estado e reset por moeda** ([src/App.tsx](src/App.tsx)):
    *   `showMvrvDetail: boolean` adicionado; reset para `false` no `useEffect` que dispara ao trocar `symbolKey`.

*   **`KpiCard` clicável**:
    *   Prop opcional `onClick?: () => void` adicionada — quando presente, aplica hover amber, cursor pointer e mostra texto "↗ ver detalhes" no rodapé.
    *   `LthMvrvCard` recebe `onClick={onMvrvClick}` que toggla `showMvrvDetail`.

*   **Memos de contexto da faixa apontada pelo LTH-MVRV**:
    *   `lthMvrv = onchain.data?.lthMvrv` → valor atual do MVRV.
    *   `mvrvPrice = livePrice / lthMvrv` → custo médio dos LTH.
    *   `mvrvLow = Math.floor(mvrvPrice / bucketSize) * bucketSize` → limite inferior do bucket no volume profile.
    *   `mvrvBucket` → busca o `ProfileBucket` correspondente (com tolerância `bucketSize * 0.01`).
    *   `lastVisitDate` → walk-backwards nos candles que pula o "platô atual" (banda de ±15% em torno do preço de hoje) e encontra a última data em que `close` caiu dentro do bucket do `mvrvLow`. Motivo do ±15%: pular flutuações curtas fora do bucket exato sem perder a noção de "stay atual" do preço.

*   **Componente `LthMvrvDetailPanel`** (novo, em `App.tsx`):
    *   Cabeçalho: título "LTH-MVRV — Bitcoin Long Term Holder MVRV" + subtítulo em inglês + botão X de fechar.
    *   Parágrafo explicativo: significado do MVRV, comportamento dos LTH em valores altos/baixos, papel da linha vermelha no gráfico, valor atual do MVRV e do custo médio.
    *   Grid de 3 métricas (`DetailMetric` interno):
        *   "Última vez que Bitcoin esteve neste preço" → `lastVisitDate`.
        *   "Acumulação de BTC nesta faixa" → `mvrvBucket.buy + mvrvBucket.sell` formatado em BTC, com sub-label `Entre {mvrvLow} e {mvrvHigh}`.
        *   "Dias acumulado nesta faixa" → `mvrvBucket.days`, com sub-label de split compra/venda.
    *   Seção "Outras Análises possíveis" com 3 links externos (`ExtLink` interno, ícone `lucide-react` ExternalLink, `target="_blank"`, `rel="noopener noreferrer"`):
        *   Balanced Price → `https://www.coinglass.com/pro/i/balanced-price`
        *   Bitcoin Long Term Holder Supply Chg (LTH) → `https://www.coinglass.com/pro/i/long-term-holder-supply-change`
        *   Bitcoin Long Term Holder Supply → `https://www.coinglass.com/pt/pro/i/long-term-holder-supply`

##### Iterações de Correção do Painel de Detalhe

*   **Iter 1**: `lastVisitDate` original pulava apenas candles consecutivos dentro do bucket exato — qualquer "saída e volta" rápida do bucket retornava data recente (ex.: 4 dias atrás). **Fix**: introduzido o conceito de "platô atual" com banda de ±15% do `livePrice`.
*   **Iter 2**: As métricas estavam referenciando o `currentBucket` (bucket do preço de hoje). **Fix**: trocado para `mvrvBucket` (bucket apontado pelo LTH-MVRV) em todas as 3 métricas e na `lastVisitDate` — o painel inteiro agora gira em torno do preço-custo dos LTH, não do preço atual.

##### Governança do Projeto (novos arquivos)

*   **[CLAUDE.md](CLAUDE.md)** (novo): instruções permanentes para Claude Code — stack, regras de segurança, política de cache no `localStorage`, regras críticas (não alterar volume profile / indicators / aggregatePeriod sem autorização, quirks do `lightweight-charts` v5, tolerância em comparação de `priceLow`, cadeia de fallback do `livePrice`, reset ao trocar moeda, isolamento de painéis BTC-only), palavra-chave de deploy `@Viraremprodução`.
*   **[RULES.md](RULES.md)** (substituído): conteúdo do CriptoAnalise — era cópia colada do `RULES.md` do projeto Pajé Astral, agora reflete a stack e regras reais do app.
*   **[CHANGELOG.md](CHANGELOG.md)** (novo): este arquivo, seguindo o formato do projeto Pajé Astral.

### Verificação

*   `npx tsc --noEmit` → **zero erros** após todas as alterações.
*   Servidor de dev confirmado rodando em `http://localhost:3004` (3001–3003 ocupadas por outras sessões do Vite).
*   Nenhuma alteração em `services/volumeProfile.ts`, `services/bucketDetail.ts`, `services/indicators.ts` ou `services/aggregatePeriod.ts` — cálculos centrais intactos.
