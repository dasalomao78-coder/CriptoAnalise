# Análise de Mercado Bitcoin — Volume Profile

Levantamento e documentação do projeto.

## Objetivo

Mostrar o **volume de Bitcoin negociado por nível de preço** (volume profile),
inspirado na planilha *"Exemplo de Book aberto e histórico de volume do bitcoin"*.
A planilha original tinha duas visões lado a lado por faixa de preço:

1. **Ordens em Aberto** — profundidade do order book ao vivo (compra/venda).
2. **Volume Histórico desde 2015** — quanto BTC já foi negociado em cada faixa.

## Escopo do MVP (decidido com o usuário)

| Decisão | Escolha |
|---|---|
| Funcionalidade | **Volume Profile histórico** (a tabela da direita) |
| Fonte de dados | **Binance** (par de maior volume: **BTCUSDT**) |
| Período | **2017+** (listagem do BTCUSDT na Binance) |
| Método | **Aproximado via klines** (candles diários) |
| Stack | **React + Vite + TypeScript + Tailwind 4** |
| Custo | **R$ 0** — API pública e gratuita da Binance |

Fora do MVP (fases futuras): Order Book ao vivo, Funding Rates (CSV já disponível),
Opções Deribit (melhores strikes), agregação multi-exchange desde 2015.

## Arquitetura

100% client-side no MVP. A API REST de klines da Binance permite CORS direto do
browser, então não há backend. As velas são cacheadas em `localStorage` e
atualizadas de forma incremental (busca só a partir da última vela em cache).

```
App.tsx
 └─ useVolumeProfile(symbol, bucketSize)
     ├─ services/binance.ts    → fetch paginado de klines diários
     ├─ services/cache.ts      → localStorage (formato compacto)
     └─ services/volumeProfile.ts → distribui volume nas faixas de preço
 └─ components/
     ├─ VolumeProfileChart.tsx → perfil divergente (venda←preço→compra)
     └─ Controls.tsx           → tamanho da faixa + atualizar
```

## Cálculo do Volume Profile

1. Baixar velas diárias (`interval=1d`) de 2017-08-17 até hoje (~4 requisições).
2. Para cada vela, distribuir seu volume nas faixas de preço entre `low` e `high`,
   proporcional à sobreposição (distribuição uniforme).
3. Split compra/venda via `takerBuyBaseVolume` da Binance:
   - **compra** = taker buy volume (agressores comprando)
   - **venda** = volume total − taker buy volume
4. Faixa (bucket) configurável: 500 / 1.000 / 2.000 / 5.000 USDT.
5. Destacar a faixa do preço atual.

### Limitações conhecidas
- Volume profile via klines é **aproximado** (não tick-a-tick). Mostra bem as zonas
  de liquidez, mas não a microestrutura exata dentro de cada vela.
- Cobertura começa em **ago/2017** (não 2015) — limite do BTCUSDT na Binance.

## Como rodar

```bash
cd app
npm install
npm run dev      # http://localhost:3001
npm run build    # build de produção
```

## Roadmap

- [x] **Tela "Movimentação"** (principal) — Book ao vivo + volume histórico no mesmo
      eixo de preço (espelha a planilha original). Compra Book à esquerda, Venda Book à
      direita; rótulos de volume dentro das barras (K/M); preço da linha atual ao vivo
      (mid do book); filtro de volume mínimo que sempre mantém a faixa do preço atual.
      Faixas clicáveis abrem painel de detalhes (construção por ano, HVN/LVN, suporte/resistência).
- [x] **Order Book ao vivo** (aba) — snapshot `/depth` da Binance (top 5.000 níveis,
      polling 4s), com pressão compra/venda e spread.
- [ ] **Funding Rates** (painel de sentimento long/short — CSV/API já disponível).
- [ ] **Agregação multi-exchange** para estender histórico até 2015.
- [ ] **Opções Deribit** — melhores strikes por data (2ª ideia do projeto).
- [ ] Deploy na Vercel.
