# Runbook de Dados — Observatório IBI

## Onde roda (desde a migração de out/2026)
- Produção: `https://dados.ibi-observatorio.org` — VPS Hostinger, `/srv/hidrovia` (Docker).
- `DATA_DIR` = `/srv/hidrovia/data` na VPS (montado em `/data`); backup diário em `/srv/backups/hidrovia/`.
- Deploy: `.github/workflows/deploy.yml` (merge na `main` + aprovação no ambiente `production`).
- Crons do GitHub chamam `vars.SITE_URL`. Detalhes: `deploy/vps/README.md`.

**A maior parte dos dados agora se atualiza sozinha na nuvem** (GitHub Actions →
VPS). O pipeline local da máquina do Bruno foi **aposentado** (a tarefa do
Windows `SACEPipelineSemanal` foi removida). Os scripts continuam no repo, mas só
para **metodologia/backfill manual** — o dia a dia roda automático.

> **Se um número está velho na tela:** primeiro veja o painel de saúde
> `GET /api/health` (mostra a idade real de cada cache) e a aba **Actions** do
> GitHub. O sistema imunológico (watchdog) abre uma _issue_ + manda e-mail quando
> algum cron falha — então cheque as **Issues** com label `healthcheck`.

> Última revisão: 31/05/2026 (migração "tudo na nuvem").

---

## ⏰ O que roda sozinho (crons na nuvem)

Todos são **GitHub Actions** que disparam uma rota na VPS ou commitam dados.
O schedule só vale a partir da branch `main`. Todos têm botão **Run workflow**
(disparo manual) na aba Actions.

| Job | Quando (UTC) | Workflow | O que faz |
|-----|--------------|----------|-----------|
| **Réguas / níveis** | diário 13:00 | `reguas-diario.yml` | `POST /api/cron/refresh-reguas` → busca ANA ao vivo, grava `ana-diario-cache.json` no volume. Atualiza os cards de cota do `/monitor` |
| **Série IDN** | terça 10:00 | `idn-semanal.yml` | Roda `atualiza-idn-series.mjs` (API ANA), **commita** `data/ana-idn-series.json` e dispara o deploy. Gráfico IDN histórico |
| **Série Itacoatiara** | terça 10:20 | `itacoatiara-semanal.yml` | Roda `atualiza-itacoatiara-series.mjs` (API ANA, estação 16030000), faz merge em `data/itacoatiara_hidroweb.csv`, regenera `lib/itacoatiara-historico-diario.ts`, **commita** e dispara o deploy. Alimenta o **ETA por análogos** do topo do `/monitor` (IRC) |
| **SACE/SGB** | **de hora em hora** terça 17–23h UTC + quarta 0–21h UTC | `sgb-semanal.yml` | `POST /api/cron/refresh-sgb` → a VPS raspa `sgb.gov.br`, baixa o PDF do Amazonas, parseia (`parseBoletimSGB`), grava `boletins_sgb_cache.json`. Previsão de cheia. SGB publica em horário irregular (já saiu só às 22h UTC) → tenta de hora em hora até quarta; passadas sem boletim novo saem verdes (dedup). **Quem avisa se a terça foi perdida é o watchdog** (via `/api/health`, não mais o próprio workflow) |
| **Insights AI** | terça 11:00 | `insights-semanal.yml` | `POST /api/cron/insights` → dados ao vivo + **DeepSeek** (`deepseek-chat`), grava `insights_ai_cache.json`. Painel de Insights do `/monitor` |
| **Notícias da home** | segunda 12:00 | `noticias-semanal.yml` | `POST /api/cron/refresh-noticias` → manchetes dos **RSS das fontes** + **DeepSeek** escolhe/redige (URL vem do RSS), grava `noticias_home_cache.json`. Deck "Últimas notícias" da home (`AnticipationRibbon`) |
| **ENSO** | quinta 17:00 | `enso-mensal.yml` | `POST /api/cron/refresh-enso` → a VPS raspa CPC/NOAA, grava `enso_cpc_cache.json`. (Roda toda quinta; idempotente — CPC publica na 2ª quinta) |
| **Briefing** | quarta 13:00 | `briefing-semanal.yml` | `POST /api/cron/briefing` → regenera o briefing editorial da semana, grava `briefings/YYYY-WW.json` no volume |
| **Portos / ANTAQ** | dia 16, 11:00 | `atualiza-portos.yml` | Roda `gera-portos-series.mjs` + `gera-series-tendencia.mjs` + `gera-cabotagem-offshore.mjs`, **commita** os JSONs |
| **Deploy** | push na `main` + manual | `deploy.yml` | Imagem no GHCR → VPS, com aprovação no ambiente `production`. Tem `workflow_dispatch` (crons que commitam dados disparam ele) |
| **Sistema imunológico** | diário 14:00 | `watchdog.yml` | Ver seção abaixo |

> **Por que rotas server-side e não scripts no CI para ENSO/SGB?** O **fetch dos
> sites externos sai da VPS** (que já acessa ANA/NOAA/SGB sem bloqueio), em vez
> dos runners do GitHub. O Actions só dispara. IDN e Portos são exceção: rodam o
> script no runner e **entregam por commit** (a série/JSON é versionada e o
> `lerSerieIDN`/páginas leem do repo no build).

### Persistência (`/srv/hidrovia/data` na VPS)
As rotas que gravam cache escrevem em **`DATA_DIR=/data`**, um **volume
persistente** montado no container (`/srv/hidrovia/data`). Sem ele, o
cache sumiria a cada deploy. Caches no volume: `ana-diario-cache.json`,
`boletins_sgb_cache.json`, `enso_cpc_cache.json`, `insights_ai_cache.json`,
`briefings/`. (A série IDN é exceção: vai versionada no git, lida de `cwd/data`.)

### Secrets / variáveis necessárias
- **GitHub (repo secrets):** `CRON_SECRET`, `VPS_SSH_KEY` (deploy),
  `HIDRO_IDENTIFICADOR`, `HIDRO_SENHA`.
- **VPS (`/srv/hidrovia/.env`):** `CRON_SECRET`, `DEEPSEEK_API_KEY` (IA: insights, notícias,
  supervisor, copiloto — `lib/llm.ts`; migrado da Anthropic em 29/09/2026),
  `HIDRO_IDENTIFICADOR`, `HIDRO_SENHA`, `ADMIN_PASSWORD`, `DATA_DIR=/data` (+ volume).
- `CRON_SECRET` precisa ser **o mesmo valor** no GitHub e na VPS (as rotas
  validam `Authorization: Bearer $CRON_SECRET`).
- Para empurrar mudanças em `.github/workflows/**` o token do `git`/`gh` precisa do
  escopo **`workflow`** (`gh auth refresh -s workflow`).

---

## 🛡️ Sistema imunológico (watchdog)

`watchdog.yml` roda **todo dia 14:00 UTC** e verifica dois níveis:
1. **"Rodou?"** — via API do GitHub, confere se cada workflow rodou no prazo e com
   sucesso (réguas ≤30h; insights/IDN/Itacoatiara/ENSO/SGB/briefing ≤8d; portos ≤40d — pega
   falha e parada silenciosa; deploy só falha-na-última, por ser gatilho de push).
2. **"Dado fresco?"** — bate em **`GET /api/health`**, que reporta a idade real dos
   caches no volume (pega a falha silenciosa: job verde, dado velho). **O check
   `sgb` é gated por idade** (`ok:false` se o último boletim tem > 8 dias): como o
   refresh roda de hora em hora e sai verde mesmo sem boletim novo, é por aqui (e
   não pelo job) que o watchdog detecta uma terça perdida.

Se algo falha: **abre/atualiza uma issue** (label `healthcheck`) **e falha o run**
(o GitHub manda e-mail). Quando normaliza, **fecha a issue sozinho**.

`GET /api/health` (público) é o jeito mais rápido de auditar tudo de uma vez —
retorna `ok` geral + `reguas`, `insights`, `enso`, `sgb`, `portos`.

> **Fora do alcance:** o watchdog cobre os crons de nuvem e o dado em produção.

---

## 📦 PORTOS / ANTAQ — automático dia 16 (+ manual)

`atualiza-portos.yml` (dia 16) já roda `gera-portos-series.mjs` +
`gera-series-tendencia.mjs` + `gera-cabotagem-offshore.mjs` e commita. Nenhuma página
chama a API em runtime (desde 28/09/2026) — ela só precisa estar no ar no dia 16. **Pré-requisito:** API ANTAQ no ar —
`curl https://antaq-api-production.up.railway.app/api/v1/saude`.

Ficam **fora** do workflow (rode à mão quando precisar):
```bash
python scripts/update-navegacao-series.py    # → navegacao-series.json (cabotagem/longo curso)
python scripts/forecast_conteiner.py --payload <antaq.json> --out lib/forecast-conteiner.json
```

| Página | Script | Saída |
|--------|--------|-------|
| `/portos/movimentacao` | `gera-portos-series.mjs` (auto) | `public/data/antaq/dashboard/portos-series.json` |
| `/portos/ineditas/tendencia-cargas` (séries) | `gera-series-tendencia.mjs` (auto) | `public/data/antaq/dashboard/series-tendencia.json` |
| `/portos/cabotagem-hidrovias/cabotagem-offshore` (indicador 32) | `gera-cabotagem-offshore.mjs` (auto) | `public/data/antaq/dashboard/cabotagem-offshore.json` |
| `/portos/ineditas/tendencia-cargas` (forecast) | `forecast_conteiner.py` (manual) | `lib/forecast-conteiner.json` |
| cabotagem / longo curso | `update-navegacao-series.py` (manual) | `public/data/antaq/dashboard/navegacao-series.json` |

- **`gera-portos-series.mjs`** demora ~3–5 min (~450 chamadas). API é instância
  única (DuckDB, 1 conexão) — concorrência alta dá HTTP 500. O script já usa
  concorrência 2 + retry/backoff. **Não suba a concorrência.** Vars: `TOP_N`
  (default 50), `ANTAQ_API_URL`, `DATA_INICIO`.
- **`forecast_conteiner.py`** NÃO regenera `horse-race-30.json` (estático). Ver
  `docs/TENDENCIA-CARGAS.md`.
- `public/data/antaq/home-cards.json` (cards da home): a seção **`porto`** tem gerador —
  `node scripts/gera-home-cards-porto.mjs [AAAA-MM] [--preliminar] [--insight "..."]`
  (recalcula os 5 cards do `portos-series.json`; sem mês usa `referencia`; preserva o
  `insight` se não passar `--insight`). A seção **`navegacao`** (cabotagem) e o texto
  editorial seguem **à mão**. Ex. mês manual: `node scripts/gera-home-cards-porto.mjs 2026-04 --preliminar`.

### ⭐ Carga manual de um mês — PIPELINE ÚNICO (recomendado)

Carregou dado novo? **Um comando** atualiza TODOS os painéis (tudo derivado do
mesmo canônico `portos-series.json`). Não atualize página por página.

```bash
node scripts/atualiza-portos.mjs \
  --merge ../../scrapers/data/portos_mar2026.csv=2026-03 \
  --merge ../../scrapers/data/portos_abr2026.csv=2026-04 \
  --teu   ../../scrapers/data/portos_teus_2026.csv
```

Ele faz, em ordem, derivando do canônico (detecta os meses preliminares sozinho):
1. **merge** dos CSVs → `portos-series.json` (canônico)
2. **TEU** (nacional + por porto) → mesmo JSON  *(só com `--teu`; ~1-2 min sequencial)*
3. **forecast** do contêiner → `lib/forecast-conteiner.json`
4. **cards de porto da home** → `home-cards.json`
5. **séries das 4 cargas** (rodapé do tendência) → `series-tendencia.json`

`/portos/movimentacao` lê o canônico **ao vivo** — atualiza sozinho, sem regerar nada.
Rodar `node scripts/atualiza-portos.mjs` **sem args** só re-deriva tudo do canônico atual.
**Fora do pipeline:** navegação/cabotagem (`navegacao-series.json`, fonte própria) e o
texto editorial `home.insight` (revise à mão). Os scripts abaixo são os passos avulsos
(o pipeline já os chama):

### Prévia por porto com o número do site (`scripts/merge-portos-previa.mjs`)

Quando a ANTAQ está sem o mês (sem dados publicados depois de fev/2026) e só **alguns**
portos publicam, a carga vai para o bloco **`previa_portos`** do canônico, sem
mexer em `referencia`, `meses_preliminares`, nacional nem `portos[].naturezas`.

**Regra (Bruno, 16/12/2026): 2025 é ANTAQ; mai–nov/2026 é o número publicado no site
da autoridade portuária.** Sem variação a/a.

```bash
# 1) raspadores em C:\Dev\Claude\Hidrovias\scrapers:
#    paranagua_appa.py, santos_mensario_pdf.py, codeba_bahia.py 2026, imbituba_scpar.py 2026
#    Santos/Paranaguá: totais por grupo em scrapers/data/santos_paranagua_grupos_2026.json
#    Pecém (relatório mensal PDF, p.9) e Rio Grande (PDFs 729/730/733) lidos à mão → fixos em gera_previa_nivel.py
# 2) monta os pontos
python ../scrapers/gera_previa_nivel.py public/data/antaq/dashboard/portos-series.json data/manual/portos_previa_2026.json
# 3) grava o bloco (idempotente)
node scripts/merge-portos-previa.mjs data/manual/portos_previa_2026.json
```

- Onde o site junta naturezas (Santos/Paranaguá: carga geral com contêiner; Rio Grande
  e Imbituba: só total), o valor é repartido pela participação de cada natureza na
  ANTAQ do mesmo mês de 2025. Codeba (maio) e Pecém trazem a natureza.
- Informados pelas autoridades portuárias e terminais, fixos em `gera_previa_nivel.py`: Porto Sudeste (terminal; o líquido
  veio "mil vezes maior" na tabela, dividido por 1.000), Vitória (Vports, por natureza), Itaqui (EMAP, por natureza, 17/12; o GS de Itaqui na série era cópia do GL desde a rodada de 16/09/2026; restaurado em 23/12/2026 da versão de 16/08, commit d856585),
  Vila do Conde (CDP, por natureza, 18/12; bauxita e fertilizantes que a CDP lança como carga geral foram passados para granel sólido; contêiner de nov/2026 = 437 mil t, ~3× o normal, carregado como veio),
  Portonave (terminal, contêiner, informado em 18/12),
  Rio Grande (Portos RS, mai–jun: diferença dos acumulados por local de atracação, PDFs 729/730/733; sem os TUPs Bianchini, Yara, Bunge e Braskem — o Bianchini entra no Terbian; Yara/Bunge/Braskem ficam fora),
  Salvador e Aratu jun–nov (Codeba, 23/12: só o total por porto, repartido pela ANTAQ 2025; jan–mai bate com o site; se o site publicar o mês, ele tem prioridade),
  São Francisco do Sul (APSFS, maio pelo site e jun–nov informado pelo porto; siderúrgicos + carga geral → carga geral, granel → GS).
- **Suape:** tabela mensal do site por berço e mercadoria (`/pt/operacoes/movimentacao-de-cargas?filter[mes]=MM&filter[ano]=2026`), somada por
  natureza em `scrapers/data/suape_jan_nov2026_site.json`. O XLS do site tem erro de escala: ler a página. Nov/2026 = total informado pelo porto (2.860.987 t),
  repartido pela proporção do acumulado jan–nov divulgado menos jan–out da tabela. Conferido: jan–nov/2025 = 22,13 Mt no site × 22,02 Mt na ANTAQ.
- **Itapoá:** o terminal informa contêineres (24/12), não toneladas, e sem restows e shiftings. Toneladas estimadas com 1,65 TEU por unidade,
  13,4 t por TEU cheio e 2,05 t por TEU vazio, a mesma conversão de mar/abr.
- **Rio de Janeiro e Itaguaí, mai–nov/2026:** tabela mensal por natureza da PortosRio (29/12/2026); substitui, no Rio, a divisão estimada do painel Power BI.
  Em jan–fev/2026 essa tabela fica acima da ANTAQ: Itaguaí +6%, Rio +11%.
- **Santarém, mai–nov/2026:** relatório mensal da CDP (29/12/2026), por natureza; o GLP listado em granel sólido foi passado para granel líquido.
- **Porto Chibatão, mai–nov/2026 (estimado):** o terminal informou só o total jan–nov/2026 (557.634 TEU). Desconta-se jan–abr (196.929 TEU cheios,
  mais vazios na proporção de 2025); toneladas pelo peso por TEU de 2025 e divisão mensal pelo ritmo da ANTAQ 2025. Só contêiner. Trocar quando vier o número por mês.
- **Ponta da Madeira e Açu (minério), mai–nov/2026 (estimado):** exportação de minério de ferro (SH4 2601) por via aquaviária no Comex Stat, pelas
  alfândegas de São Luís (0317903) e Campos dos Goytacazes (0710251). Peso líquido, só exportação, no mês do registro aduaneiro (pode cair no mês vizinho).
  Em mai–nov/2025 deu 1,7% abaixo (Ponta da Madeira) e 9% acima (Açu) da ANTAQ. Vitória e Itaguaí não servem: cada alfândega junta mais de um terminal.
  Trocar quando vier o número por mês dos terminais.
- **Rio Grande, jul–nov/2026:** só o contêiner, com o peso informado pelo Tecon Rio Grande (29/12/2026); granéis e carga geral desses meses faltam.
- **Itajaí (linha acrescentada à mão):** está fora do top N do gerador. A linha vem de `data/manual/porto_itajai_antaq.json` e entra com
  `node scripts/merge-porto-linha.mjs data/manual/porto_itajai_antaq.json`; **rodar de novo depois de `gera-portos-series.mjs`**, que regrava
  `portos[]`, e antes de `merge-portos-previa.mjs`. Histórico de 2021 a fev/2026: total anual oficial da ANTAQ por natureza, com a distribuição
  mensal de outra extração da ANTAQ (contêiner ajustado ao total anual; o mesmo método na Portonave erra até 4,1% num mês). Sem série em TEU.
  Mai–nov/2026: relatório mensal do site do porto (área arrendada + cais público); carga geral = total menos cheios menos vazios (1,83 t/TEU). O site fica acima da ANTAQ: jan–nov/2025 = 4,28 × 3,91 Mt (+9%).
- O site pode somar terminais que a ANTAQ conta à parte — o aviso vai no bloco.
- **Santos:** o Mensário FL.24 é o complexo todo; o FL.22 traz os TUPs (Cutrale, Dow, Usiminas,
  TIPLAM, DP World) por natureza. Santos = FL.24 − FL.22; DP World e TIPLAM entram nas linhas
  próprias (`scrapers/data/santos_tups_fl22_2026.json`). Conferido: mai/26 = 12,93 Mt × ANTAQ mai/25 = 12,96 Mt.
- A página `/portos/movimentacao` tira os meses do nacional e **ainda não lê** `previa_portos`.
- ⚠️ A API já devolveu séries trocadas entre portos/naturezas em várias rodadas do `gera-portos-series.mjs`.
  Depois de rodar, conferir em cada porto se a soma das 4 naturezas nos últimos 12 meses bate com `vol12m_mt`.
  Em 23/12/2026 foram restaurados da versão de 16/08 (d856585): Itaqui (granel sólido) e o contêiner de TKCSA, Gregório Curvo e Hidrovias do Brasil Miritituba.
- O `gera-portos-series.mjs` reescreve o JSON e **apaga** o bloco — quando a ANTAQ
  publicar os meses, é o comportamento desejado.

### Passo avulso — merge de um mês (`scripts/merge-portos-manual.mjs`)

```bash
node scripts/merge-portos-manual.mjs <caminho-csv> <AAAA-MM>
# ex.: node scripts/merge-portos-manual.mjs ../scrapers/data/portos_mar2026.csv 2026-03
```

- **CSV de entrada:** `escopo,porto,uf,natureza_key,natureza_label,toneladas_<mes>,origem`
  — `escopo` ∈ {PORTO, NACIONAL}; `natureza_key` ∈ {granel_solido, granel_liquido,
  carga_geral, conteinerizada}; toneladas **cruas** (o script divide por 1e6);
  `origem` ∈ {primário, extrapolado}. Nomes de porto têm de bater **exatos** com os
  do JSON (o script avisa os não-mapeados). Gere o template com os nomes certos via
  o snippet em `data/manual/` ou peça ao Claude.
- O script **anexa/atualiza** o ponto `{data, mt}` em cada série porto×natureza e no
  `nacional_por_natureza`, marca os estimados com `est:true`, sobe `referencia` para
  o mês e adiciona o mês em **`meses_preliminares`**. É **idempotente** (rodar de
  novo substitui o ponto, não duplica).
- A página `/portos/movimentacao` lê `meses_preliminares` e mostra **banner +
  cabeçalho/rodapé "preliminar"** e KPIs marcados — não vende estimativa como dado
  oficial. O `est:true` fica disponível por ponto para tratamento visual futuro.
- ⚠️ **Não é permanente:** quando a `antaq-api` alcançar o mês, o cron do dia 16
  roda `gera-portos-series.mjs` e **regenera o JSON inteiro do zero**, sobrescrevendo
  o mês manual (incl. `meses_preliminares`) pelo oficial. É o comportamento desejado.
  Se precisar carregar de novo antes disso, é só rodar o merge outra vez.

### Contêiner em TEU (`gera-conteiner-teu.mjs`)

A página `/portos/movimentacao` mede contêiner em **TEU** por padrão (toggle p/
toneladas). As séries TEU ficam no mesmo `portos-series.json`:
`nacional_conteiner_teu` (KPIs + bloco acumulado) e `portos[].teu_conteiner` (ranking).

```bash
node scripts/gera-conteiner-teu.mjs ../../scrapers/data/portos_teus_2026.csv
```

- Puxa TEU da `antaq-api` (`metrica=teu`): nacional + por porto (só ~18 têm contêiner).
- **⚠️ Concorrência 1 obrigatória.** A API é DuckDB com 1 conexão; em paralelo as
  respostas se **cruzam** (porto A volta com dados do porto B) — foi o que poluiu
  portos de minério/petróleo com TEU de contêiner. O script já roda sequencial; **não
  paralelize.** Por isso demora ~1-2 min.
- Meses sem TEU oficial (carga manual): **nacional** vem da linha `NACIONAL` do CSV;
  **por porto** vem das linhas `PORTO` do CSV mapeadas ao nome canônico (tabela
  `ALIAS_TEU` no script — combos como "Rio + Itaguaí" vão ao porto principal;
  não-canônicos/residual são descartados). Onde o CSV não cobre um porto, cai no
  **fallback**: participação no TEU nacional dos últimos 3 meses oficiais × nacional
  do mês. ⚠️ Para maio: basta preencher a planilha de TEU (nacional + linhas por
  porto) — o pipeline puxa sozinho. Conferir nomes novos contra `ALIAS_TEU`.
- ⚠️ Também é **sobrescrito** pelo `gera-portos-series.mjs` do dia 16 — re-rode depois.

---

## 🌊 Réguas / níveis — automático diário

Os cards de cota do `/monitor` leem `data/ana-diario-cache.json` (volume), que
**vira à meia-noite de Manaus** e é repopulado pela ANA ao vivo. Antes dependia de
alguém abrir a página; agora o `reguas-diario.yml` (13:00 UTC) força o refresh
diário via `/api/cron/refresh-reguas` (`obterDadosDiariosANA` em `lib/cache-ana-diario.ts`).

> Fonte da cota das réguas é **sempre ANA** (`cota_m`); boletins SGB/SEMA são
> contexto e **nunca** sobrescrevem a cota.

---

## 🌊 HIDROLOGIA / IDN — duas coisas diferentes

1. **Série IDN do gauge (semanal, AUTOMÁTICA)** — `idn-semanal.yml` roda
   `atualiza-idn-series.mjs`, busca os últimos 30 dias na ANA, recalcula o IDN e
   commita `data/ana-idn-series.json`. Não precisa fazer nada.

2. **Série Itacoatiara do ETA por análogos (semanal, AUTOMÁTICA)** —
   `itacoatiara-semanal.yml` roda `atualiza-itacoatiara-series.mjs`: busca os
   últimos 30 dias da estação 16030000 na ANA, faz merge em
   `data/itacoatiara_hidroweb.csv` e regenera `lib/itacoatiara-historico-diario.ts`.
   Essa série 2026 é a **janela de matching** do forecasting por análogos
   (`lib/recessao-analogos.ts`), que produz o ETA do topo da página IRC
   ("Itacoatiara projetada em X m em DD/mmm"). **Antes era gerada à mão** — se
   ficasse parada, o ETA ancorava num "hoje" defasado e a contagem de dias saía
   inflada (estava 25 dias congelada em mai/2026). Não precisa fazer nada; o cron
   mantém a cauda em dia. Para regenerar à mão: `node scripts/atualiza-itacoatiara-series.mjs`.

3. **Orquestrador de metodologia (MANUAL)** — recalibra percentis/GMM/HMM/limiares.
   Só rode ao **revisar metodologia** ou fazer backfill:
   ```bash
   npm run atualiza-dados            # baixa cotas/vazões → percentis → GMM → HMM → IDN histórico → severity
   npm run atualiza-dados:force      # apaga e rebaixa todos os CSVs
   node scripts/atualiza-dados.mjs --skip-download   # só recalcula derivados
   ```
   Depois: `git diff lib/` → `npm test` → `npm run build` → commit/push.

> ⚠️ A API ANA SOAP (vazão consolidada) **descontinua em 30/jun/2026**. A coleta de
> cota/vazão dos crons já usa a **REST v2** (ver `lib/ana-client.ts`); o
> `atualiza-dados.mjs` ainda pode depender da SOAP — migrar antes da data.

---

## 🌎 ENSO — automático (quinta)

`enso-mensal.yml` dispara `/api/cron/refresh-enso`: a VPS raspa a ENSO
Diagnostic Discussion da CPC/NOAA, parseia status/síntese e grava
`enso_cpc_cache.json` no volume. Idempotente (não regrava se `data_emissao` igual).
Consumido por `lerENSOAdvisory()` → `fetchPrevisao2026()`.

Script CLI equivalente (uso manual): `python scripts/scrape-enso-cpc.py`.

---

## 🌧️ SACE / SGB — automático (terça)

`sgb-semanal.yml` dispara `/api/cron/refresh-sgb`: a VPS raspa a listagem de
boletins do Amazonas em `sace.sgb.gov.br/amazonas_boletins.php` (PDFs em
`sace.sgb.gov.br/boletins/Amazonas/`; o antigo `www.sgb.gov.br/sace` dá 404 desde
~27/10/2026), baixa o PDF mais recente do mês, parseia com
`parseBoletimSGB` (`lib/sgb-parser.ts`) e grava `boletins_sgb_cache.json` no volume
(dedup por número+data, mantém 30). Consumido por `fetchPrevisao2026()` (previsão
de cheia da home/`/monitor`/briefing); fallback: `PREVISAO_2026` hardcoded.

> **Cadência (revisto jun/2026):** o SGB publica na terça, mas em horário
> irregular — em 16/jun/2026 só saiu às ~22h UTC, **depois** das 2 tentativas do
> cron antigo (17h+18h UTC), que então falhou e abriu issue à toa. Agora o refresh
> roda **de hora em hora** (terça 17–23h UTC + quarta 0–21h UTC). Passadas sem
> boletim novo retornam `mudou:false` e **saem verdes** (dedup). O workflow **não
> abre mais issue** quando não acha; quem avisa de uma terça perdida é o **watchdog**
> (o `/api/health` marca `checks.sgb.ok:false` quando o último boletim passa de 8
> dias → o watchdog abre issue `healthcheck` + e-mail, tipicamente na quinta).

Upload manual de um PDF avulso ainda funciona: `POST /api/sgb` (header
`x-admin-password`). Script CLI (raspa as 5 bacias + gera `public/data/sace/...`):
`python scripts/pipeline-sace.py`.

---

## 🤖 INSIGHTS AI — automático (terça)

`insights-semanal.yml` dispara `/api/cron/insights`: busca níveis + IDN ao vivo,
chama Claude **`claude-haiku-4-5`** e grava `insights_ai_cache.json` no volume (de
onde `lerInsightsAI()` lê no `/monitor`). Protegido por `CRON_SECRET`.

Script CLI (uso manual/dev, lê caches locais): `node scripts/gera-insights-ai.mjs`.

---

## 📰 NOTÍCIAS DA HOME — automático (segunda)

O deck **"Últimas notícias"** da home (`components/home/AnticipationRibbon.tsx`) lê
`noticias_home_cache.json` (volume) via `lerNoticiasHome()` (`lib/noticias-home.ts`).
`noticias-semanal.yml` (segunda 12:00 UTC) dispara `/api/cron/refresh-noticias`: a
VPS lê as manchetes dos últimos 14 dias nos **RSS públicos das fontes** (Portos e
Navios, Agência Brasil, Canal Rural, Brasil Mineral — lista `FEEDS` na rota) e a
**DeepSeek** escolhe 3 do setor (porto/navegação/hidrologia/agro/minério), devolvendo
índice + frase. (Até set/2026 era Claude Opus + web search; o Google News RSS foi
descartado porque os termos restringem a uso pessoal/não comercial.)

> **Anti-alucinação de link:** a IA só devolve o **índice** da manchete; `url`, `fonte`
> e `data` saem do RSS — a IA nunca escreve link. Índice inválido/repetido é descartado. Se
> sobrarem < 2 itens válidos, a rota **não sobrescreve** o cache (mantém o último
> bom) e retorna erro → o workflow falha e o watchdog avisa. Fallback quando não há
> cache: o seed hardcoded `antecipacoes` em `lib/home-content.ts` (com links inline).

`GET /api/health` expõe `checks.noticias` (frescor ≤ 9 dias). Ausência do cache **não**
derruba o `ok` (janela antes do 1º run / uso do seed); só marca `ok:false` quando o
cache EXISTE mas está velho — o caso "deck congelado com notícia velha". Protegido por
`CRON_SECRET`. Precisa de `DEEPSEEK_API_KEY` na VPS.

---

## 📰 BRIEFING SEMANAL — automático (quarta)

`briefing-semanal.yml` (quarta 13:00 UTC) dispara `/api/cron/briefing`, que
regenera o briefing editorial da semana com dados ao vivo e grava o snapshot
`data/briefings/YYYY-WW.json` no volume (mantém 52 = 1 ano). Protegido por
`CRON_SECRET`. A página `/briefing-semanal` também tem `revalidate=86400` como
rede de segurança.

> Substituiu o "Cron Service no Railway" do `docs/RAILWAY-CRON.md`, que nunca
> chegou a ser criado — agora segue o mesmo padrão GitHub Actions dos demais.

---

## 📅 SEVERITY CALENDAR

Em produção é servido **on-demand** por `app/api/severity-calendar/route.ts`
(recalcula com o feed live). O script abaixo só regenera o **fallback estático** +
tipos pré-computados (já roda como último passo do `atualiza-dados.mjs`):
```bash
npm run update-calendar          # → public/data/severity-calendar.json + lib/severity-calendar-precomputed.ts
```

---

## 🚢 LINE-UPS (vertical Agro / pilar F do IEE) — automático diário

`agro-dados.yml` roda `scripts/lineup/*.ts` todos os dias e commita
`data/lineup/<porto>.json`. As fontes são APPA (Paranaguá), APS/DIOPE (Santos), EMAP (Itaqui) e
CDP/SCAP (Vila do Conde). Santarém é uma lacuna documentada. `arco-norte-agregador.ts` junta
Itaqui e Vila do Conde.

- **`snapshots`**: graneleiros de **grão**, 1 por dia, até 730. É o que o pilar F lê
  (`lib/agro-content.ts` → `calculaComponenteF`). Healthcheck de grão: 0 graneleiros ⇒
  `status: "indisponivel"`, preservando o histórico.
- **`snapshotsFertilizantes`** (desde 25/09/2026; Paranaguá, Santos, Itaqui): navios de
  **importação de fertilizante**, com `toneladas` = previsto (saldo, se atracado). O filtro está em
  `scripts/lineup/fertilizante.ts`.
  - Tem **healthcheck próprio** (`statusFertilizantes`) e é gravada mesmo quando o grão falha.
  - **Não alimenta o IEE.**
  - Existe para refazer, depois de 12 a 18 meses, o backtest "line-up de fertilizante → importação"
    (`docs/parceria-cna/backtest-ciot-pedagio.md`, adendo 2).
  - Vila do Conde fica de fora enquanto o scraper do SCAP estiver quebrado.
- **`data/lineup/santos-escalas-calado.json`** (desde 30/09/2026; gerado por `santos.ts`): uma linha
  por **escala (DUV)** de todos os navios esperados em Santos, qualquer carga, com **IMO, calado,
  comprimento**, seção, operações, mercadorias, peso e terminal.
  - Guarda `calado_primeiro_m` (1º visto) e `calado_m` (último visto), além de `visto_primeiro`/`visto_ultimo`.
  - Alimenta o estudo do calado perdido em Santos (IBI×NORA, `docs/parceria-nora/santos-calado/`).
    **Não alimenta o IEE.**
  - O significado da coluna "Cal/Draft" da APS não está documentado. Tratar como "calado informado na
    programação".
  - **TLS:** a APS não envia a CA intermediária (Sectigo OV R36). O scraper soma
    `scripts/lineup/certs/sectigo-ov-r36.pem` às raízes padrão; sem isso, o Linux do Actions dá
    `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, e foi o que causou o "fetch failed" de 01/07 a 30/09/2026.
    Se a APS trocar de certificado, atualizar esse PEM (a URL está no campo AIA do certificado).

## Resumo

| Frequência | Automático (nuvem) | Manual (metodologia/backfill) |
|-----------|---------------------|-------------------------------|
| **Diário** | réguas (13h), watchdog (14h) | — |
| **Semanal** | Notícias home (seg), IDN (ter), Itacoatiara (ter), SGB (ter), Insights (ter), ENSO (qui), Briefing (qua) | — |
| **Mensal** | portos (dia 16) | `update-navegacao-series.py` |
| **Eventual** | — | `atualiza-dados.mjs` (metodologia), `forecast_conteiner.py`, `panel_horserace.py`, `gera-aereo-cada-real.mjs` (aéreo) |

> **Tudo roda na nuvem** — a máquina local não tem mais nenhuma tarefa agendada, e
> não há pendências de automação. Só sobra trabalho manual para metodologia/backfill.
>
> Docs relacionadas: `docs/TENDENCIA-CARGAS.md` (forecast), `docs/RAILWAY-CRON.md`
> (briefing — histórico; o cron real é o `briefing-semanal.yml`), `docs/severity-calendar.md`.

---

## Radar de Maturação Ferroviária (`/radar`) — seeds de curadoria manual

Diferente dos JSONs hidrológicos/portuários, os dados do Radar **não têm gerador
automático** (Fase 1). São **seeds versionados, editados à mão**, com `source`/`date`
em cada campo:

| Arquivo | O que é | Fonte |
|---------|---------|-------|
| `data/assets/ef-170.json` | Piloto Ferrogrão — params + maturação (CAPEX/demanda/tarifa/**WACC 11,04%**/aporte/risco/funding) | **ANTT** (params, WACC, demanda, capacidade 58 Mt), **Frischtak/Amazônia 2030 06/nov/2024** (TIR realista 1,6%), **TCU** (furo funding), **STF** (ADI 6553) |
| `data/assets/fico-fiol.json` · `ef-118.json` · `ef-151-norte.json` | 3 ativos PARCIAIS (só maturação sourçada; sem DCF) | PPI / ANTT / imprensa setorial |
| `data/referenceClass/rail.json` | Classe de referência de sobrecusto ferroviário | Flyvbjerg 2002 (+44,7%) + Frischtak/Ferrogrão (+46%) |
| `content/notes/*.md` | Boletins datados (frontmatter + markdown), lidos por `lib/radar/notes.ts` | Curadoria editorial sobre fatos públicos |
| `lib/radar/alerts.ts` · `backtest.ts` | Alertas (eventos STF/TCU/Vale datados) e track record (previsões oficiais resolvidas + calls do Observatório) | STF/TCU/MPF/imprensa, com `fonte` em cada item |

> ⚠️ Lição (jun/2026): NÃO inventar número. O brief original trazia WACC 13,74% e
> "realista 11,04%" — AMBOS errados vs. fonte primária (WACC real 11,04% = TIR oficial;
> realista real 1,6%). Todo campo do seed carrega `source` com URL ou `modeled:true`.
> Lógica de maturação/P(leilão): `lib/radar/maturation.ts`. Motor DCF: `lib/dcf/*`.

O motor (`lib/dcf/*`) calibra em runtime: tarifa → TIR ≈ WACC (oficial) e uplift de
CAPEX implícito → TIR ≈ 11,04% (realista). Para editar um número, mexa no seed e
mantenha a tag de fonte. Próximas fases podem adicionar adaptadores
`lib/sources/{antt,ppi,tcu,ibama}.ts` — aí este runbook ganha as linhas de cron.

---

## ✈️ AÉREO — "Onde vai cada real da sua passagem" (`/aereo/cada-real`)

Estreia da vertical Setor Aéreo. A página decompõe o preço de uma passagem
doméstica em 6 camadas de custo. **Sem gerador automático (manual)** — é um JSON
versionado, no espírito dos seeds do Radar.

| Página | Script | Saída |
|--------|--------|-------|
| `/aereo/cada-real` | `gera-aereo-cada-real.mjs` (manual) | `public/data/aereo/cada-real.json` |

```bash
node scripts/gera-aereo-cada-real.mjs                              # seed ilustrativo
node scripts/gera-aereo-cada-real.mjs --baixar --ref 2026-04 --meses 3  # baixa da ANAC
node scripts/gera-aereo-cada-real.mjs --anac <csv>                 # CSV local (fallback)
```

O JSON tem **duas metades**, com naturezas diferentes:
1. **`decomposicao[]` — anatomia estrutural CURADA (com fonte).** Os percentuais
   (QAV 32%, tributos embutidos 10%, pessoal/vendas/operação 28%, leasing/manut./
   deprec. 20%, tarifas aeroportuárias e navegação 6%, resultado 4% — soma 100)
   **não vêm de feed**: são calibrados na **estrutura de custos oficial da ABEAR**
   (Panorama 2024, dados 2023: combustível ~36%, capital ~21%, pessoal/operação
   ~37%, tarifas ~6%) mais a **carga tributária ~10%** do bilhete (Maran Gehlen
   2026), que é quase toda ICMS embutido no QAV — por isso o QAV entra líquido do
   ICMS e o imposto vira fatia à parte. Para revisar, edite as constantes **no
   script** e re-rode. O script valida que a soma é 100.
2. **`rotas[]` — tarifa média por rota (REAL, ANAC).** Com `--baixar`, o script
   baixa sozinho os Microdados de Tarifas Aéreas Domésticas da ANAC e agrega a
   média **ponderada por assentos** por par OD (`--meses N` agrupa N meses até
   `--ref` para estabilizar rotas finas; janela real gravada em `tarifas.periodo`).
   Sem dado, cai em âncoras **ILUSTRATIVAS** (`tarifas.dadosIlustrativos:true` → a
   página mostra o aviso). Estado atual: **real, mar–abr/2026** (2026-05 ainda não
   publicado — lag da ANAC).

> ⚠️ Ressalvas de leitura embutidas na copy (não são bug): a "tarifa média" da
> ANAC **exclui** taxas aeroportuárias (por isso entram como camada à parte); e o
> passageiro doméstico **não paga ICMS sobre o bilhete** (STF, ADI 1600) **nem
> PIS/Cofins sobre a venda** (zerado até 2026) — o tributo (~10%) está **embutido
> no QAV** (ICMS regional 3%/7%/10%), então o QAV aparece líquido do ICMS e o
> imposto é fatia própria, sem dupla contagem.

**Download ANAC (`--baixar`):** portal SAS, formulário ASP.NET, tema=14
(`sas.anac.gov.br/sas/downloads/view/frmDownload.aspx?tema=14`). O gerador faz os
2 postbacks ("Buscar Arquivos" + "Baixar Marcados") numa sessão com cookie, aceita
resposta CSV ou ZIP (unzip nativo) e cacheia em **`.cache/anac/YYYYMM.CSV`**
(gitignored; ~25 MB/mês; compartilhado com `scripts/tarifa_antecipada_eda.py`).
Colunas reais: `nr_ano_referencia;nr_mes_referencia;sg_empresa_icao;sg_icao_origem;
sg_icao_destino;nr_tarifa;nr_assentos` — **códigos ICAO** (GRU=SBGR, SDU=SBRJ,
MAO=SBEG…; mapa em `OD_POR_ROTA` no script). Fallback offline: `--anac <csv>`.

A página (`app/(site)/aereo/cada-real/page.tsx`, **server**) lê o JSON via
`fs.readFile` e passa por props ao client `CadaRealClient`. Copy/tipos ficam em
`lib/aereo-cada-real.ts` (sem números).

---

## Boletim "Cabotagem conteinerizada na Amazônia" (PDF)

Boletim de antecipação que projeta o **calado disponível (CMR oficial da Capitania)**
em Itacoatiara e o traduz em **cabotagem conteinerizada (ANTAQ)**. Roda em um comando
(ponto de entrada do agente semanal):

```
node scripts/gera-boletim-cabotagem.mjs   ->  out/relatorio-cabotagem.pdf
```

Cadeia (cada etapa também roda sozinha):

| Etapa | Script | Saída | Fonte / método |
|---|---|---|---|
| 1. Projeção do calado | `scripts/modelo-multidriver-itacoatiara.mts` | `data/projecao-multidriver-itacoatiara.json` | **AO VIVO**: cota dos formadores (Manaus/Negro, Manacapuru/Solimões, Humaitá+PV/Madeira, Itacoatiara) via `GET /api/ana` de produção → ensemble de análogos (10 anos, `4estacoes_2016_2025.csv`) ponderado por z-score → curva oficial cota→CMR (`lib/cmr-itacoatiara.ts`). Fallback: snapshot 8/jun/2026. |
| 2. Calado → carga | `scripts/calibra-cmr-cabotagem.mts` | `data/calibracao-cmr-cabotagem.json` | Função de transferência CMR mínimo × cabotagem conteinerizada do AM (antaq-api), 2018–2025; base = recorde real 2025 (544.871 TEU). Lê o passo 1. |
| (aux) Transferência base | `scripts/calibra-transferencia-teu.mjs` | `data/calibracao-transferencia-teu.json` | Série ANTAQ + mínimas reais de Manaus; consumida pelo passo 2 para os resíduos/regime. |
| 3. HTML | `scripts/gera-relatorio-cabotagem.mjs` | `out/relatorio-cabotagem.html` | Identidade IBI; cota de Manaus ao vivo (`/api/ana`); lê o passo 2. |
| 4. Snapshot semanal | `scripts/atualiza-boletim-series.mjs` | `data/boletim-cabotagem-series.json` | **Memória do supervisor**: 1 entrada compacta/semana (z, análogos, CMR projetado, restrição, ENSO/SGB). Merge idempotente por `data_referencia` (não reescreve se a série não mudou → `git diff --quiet`). Lê passos 1 e 2. |
| 5. PDF | (Chrome headless, no orquestrador) | `out/relatorio-cabotagem.pdf` | `--print-to-pdf`. `CHROME_BIN` se o autodetect falhar. |
| 6. E-mail | `scripts/envia-boletim-email.mjs` | (envio) | Resend. SKIP se `RESEND_API_KEY`/`BOLETIM_RECIPIENTS` ausentes. |

### Automático (agente semanal) — QUARTA, depois do SGB

| Cron (UTC) | Workflow | O que faz |
|---|---|---|
| **qua 12:00** | `boletim-cabotagem-semanal.yml` | Roda o orquestrador (passos 1→5) com Chrome via `browser-actions/setup-chrome` (`CHROME_BIN`); confere o PDF; commita o snapshot (passo 4) + dispara deploy; envia o e-mail (passo 6); sobe o PDF como artefato. **Roda depois do refresh SGB de quarta 11:00** → boletim com a notícia do SGB da terça fresca. |
| **qua 12:30** | `supervisor-boletim-semanal.yml` | Lê as 2 últimas semanas da série, manda no corpo para `POST /api/cron/supervisor-boletim` (diff determinístico + veredito; **só chama a IA se algum threshold disparar** → custo ~zero). Se `guinada`/`diverges`, abre/atualiza uma **Issue** (label `supervisor-boletim`) PROPONDO a revisão. A rota **nunca** altera o modelo — o Bruno aprova. |

**Supervisor** (`app/api/cron/supervisor-boletim/route.ts`): mesma proteção do insights
(`Bearer CRON_SECRET`), reusa `DEEPSEEK_API_KEY` da VPS. Thresholds de guinada
(rascunho): |Δcalado central| ≥ 0,75 m · |Δdata de restrição| ≥ 10 dias · ≥ 2 trocas
de ano-análogo (top-3) · |Δprob| ≥ 0,25 · troca de fase ENSO. Cache de auditoria:
`data/supervisor-boletim-cache.json`.

**Secrets/vars (GitHub):** `RESEND_API_KEY` (secret), `RESEND_FROM`+`BOLETIM_RECIPIENTS`
(vars), `CRON_SECRET` (já existe). VPS: `DEEPSEEK_API_KEY`+`CRON_SECRET`.

> Madeira: se Borba/Manicoré estiverem offline na telemetria, o z usa Humaitá+PV.
> `DASH_API` aponta a API; `BOLETIM_OUT` redireciona o PDF.

---

## ⚓ Calado oficial da Capitania (`/monitor#calado-oficial`) — manual, a cada boletim

| Painel | Script | Entrada | Saídas |
|--------|--------|---------|--------|
| Card "Calado oficial — Itacoatiara / Tabocal" | `scripts/gera-calado-capitania.py` (manual) | planilha colada do boletim CFAOC (padrão `../data/CMR2026.xlsx`) | `data/calado_capitania.csv` (acumulado) + `public/data/calado-capitania.json` |

- **Fonte:** Calado Máximo Recomendado da Capitania Fluvial da Amazônia Ocidental — https://www.marinha.mil.br/cfaoc/node/119. O site fica atrás do Cloudflare e **bloqueia coleta automática**: o Bruno cola a tabela na planilha.
- **Formato da planilha:** `DATA | CMR Petróleo e Gás | CMR Demais cargas | FAQ Petróleo e Gás | FAQ Demais cargas`; blocos de meses diferentes podem ficar empilhados na mesma aba.
- **Rodar:** `python scripts/gera-calado-capitania.py [xlsx] [--publicacao AAAA-MM-DD]` (publicação padrão = hoje). Datas depois da publicação ficam marcadas como **previsão da Capitania**; o boletim seguinte as substitui (merge por data, boletim mais novo vence). Rodar duas vezes é idempotente.
- **Número oficial, sem modelo.** Não converter cota→calado aqui. As séries 2024/2025 do gráfico vêm de `data/cmr_itacoatiara.csv` (sem categoria de carga).
- O card mostra aviso em ouro quando o boletim tem mais de 3 dias.
- O mesmo JSON alimenta o **card de Hidrologia da home** (`lib/compute-hidrologia.ts`) e o painel calado-alvo do **topo do /monitor** (`components/IRCInterativo.tsx`). Desde 30/09/2026 esses dois não mostram mais data projetada por análogos; só o oficial e a previsão curta da Capitania.
