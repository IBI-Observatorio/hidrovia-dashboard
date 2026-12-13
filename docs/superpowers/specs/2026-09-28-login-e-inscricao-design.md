# Login obrigatório e inscrição aberta — desenho

Data: 28/09/2026 · Autor: Bruno Pinheiro (com Claude) · Estado: **aprovado em conversa (28/09/2026); não implementado**

Dois repositórios:
- `brunopinheiro-creator/MCP_DadosPublicosANTAQ`: MCP, API REST, banco. Este arquivo e o plano
  `docs/superpowers/plans/2026-09-28-login-e-inscricao-mcp.md` ficam aqui.
- `IBI-Observatorio/hidrovia-dashboard`: site dados.ibi-observatorio.org. O plano dele é
  `docs/superpowers/plans/2026-09-28-inscricao-observatorio.md`, no próprio repositório.

## 1. Objetivo e escopo

Hoje a MCP (`https://mcp.ibi-observatorio.org/mcp`) e a API REST (`/v1/...`) são abertas e anônimas.
`api_service/protecao.py` abre com "Proteção de uma API pública SEM credencial". O Bruno decidiu
(27–28/09/2026):

1. **Ninguém usa sem estar identificado.** Isso vale para a MCP e para a API REST.
2. **A inscrição é aberta ao público e a liberação é automática.** Não é uma lista fechada da equipe.
3. **Login com conta Google.**
4. **Formulário com quatro campos obrigatórios:** nome, instituição, cargo e finalidade de uso.
   A pessoa também aceita o termo de uso.
5. **A inscrição mora no site do Observatório** (dados.ibi-observatorio.org/inscricao).
6. **O Bruno precisa saber quem se inscreveu e o perfil de uso de cada pessoa.** Isso chega por:
   - uma **página no ar** (relatório, só para ele);
   - um **resumo semanal por e-mail**, enviado pelo Resend no domínio do IBI.

Fora do escopo:
- aprovação manual de inscrições;
- planos pagos ou cotas diferentes por perfil;
- login por outro provedor que não o Google;
- mudar o que as tools e rotas respondem.

## 2. Fatos medidos (28/09/2026, código na `main` 72b11e5)

- **MCP.** `mcp_server/server.py` monta a aplicação assim:
  `ServeMarca(LimiteDeUso(RejeitaGetMcp(mcp.streamable_http_app())))`.
  - É FastMCP do SDK `mcp>=1.2.0,<2`, e a versão flutua no build.
  - Não existe ponto central que veja o nome da tool chamada.
  - O `LimiteDeUso` conta por faixa de IP.
- **SDK `mcp` 1.30.0** (cópia no cache do uv; a VPS não foi conferida):
  - `FastMCP(..., token_verifier=, auth=AuthSettings(...))` liga a validação do token.
  - Com isso, `streamable_http_app()` passa a responder 401 com `WWW-Authenticate` e a publicar
    `/.well-known/oauth-protected-resource/...`.
  - `AccessToken` tem os campos `subject` e `claims`.
  - Uma subclasse que sobrescreva `FastMCP.call_tool(name, arguments)` intercepta toda chamada,
    porque o método é registrado no `__init__`.
- **API REST.** É FastAPI embrulhada pelo `Guarda`, um ASGI puro em `protecao.py`. O `Guarda`:
  - recusa com 405 qualquer método que não seja GET/HEAD/OPTIONS;
  - trata `X-API-Key` (`CHAVES_API`) só como multiplicador de cota;
  - guarda respostas num cache compartilhado por caminho+query;
  - imprime uma linha de log por requisição no `finally`.
- **Banco.** Não há papel somente-leitura nem framework de migração. A regra é DDL idempotente em
  `ingest/*.sql`, aplicada à mão com `--ddl`, nunca no boot (CLAUDE.md).
- **E-mail.** Não existe envio no repositório MCP e a VPS não tem MTA. O site já chama o Resend com
  `fetch` em `scripts/envia-boletim-email.mjs`.
- **Site.** Next.js 16.2.6 (App Router). `proxy.ts` é um placeholder vazio. Não há autenticação
  real, e o site é testado com Vitest (só `.ts`). A CI roda `tsc --noEmit`, `npm test` e
  `npm run build`.

## 3. Decisões de desenho

### 3.1 Identidade: WorkOS AuthKit, uma conta para o site e para a MCP

A WorkOS é o servidor de autorização. É grátis até 1 milhão de usuários ativos por mês, cotado em
27/09/2026. O login com Google usa um cliente OAuth próprio, criado no Google Cloud do IBI.

- **Site:** usa `@workos-inc/authkit-nextjs`. `user.id` é o identificador WorkOS (`user_...`).
- **MCP:** o conector do claude.ai faz o fluxo OAuth com a WorkOS, que suporta CIMD e DCR.
  - O `sub` do token de acesso é o mesmo `user.id` do site.
  - É por ele que a MCP liga o token à inscrição.
  - O token é validado localmente, pela JWKS `https://<dominio-authkit>/oauth2/jwks`.
  - A validação confere `iss` = `https://<dominio-authkit>`, `aud` = a URL do recurso
    `https://mcp.ibi-observatorio.org/mcp` e `exp`.
- **API REST:** usa uma **chave pessoal** (`X-API-Key: ibi_...`), entregue na inscrição e que
  pode ser regenerada no site.
  - O banco guarda só o sha256 da chave. A chave em claro aparece uma única vez.
  - Motivo: clientes REST (scripts, planilhas) não fazem fluxo OAuth.

### 3.2 A inscrição mora no site; o cadastro mora no Postgres da MCP

Há uma única lista de pessoas, na tabela `contas.inscrito` do banco `dados_antaq`.

O site não tem banco próprio para isso. O servidor do Next chama rotas internas da API REST:

| Rota | Uso |
|---|---|
| `GET /interno/inscritos/por-workos/{id}` | situação da inscrição |
| `POST /interno/inscricao` | cria ou atualiza a inscrição; na primeira vez devolve a chave |
| `POST /interno/chave` | regenera a chave |
| `GET /interno/relatorio?desde=&ate=` | dados do relatório |
| `POST /interno/inscritos/{inscrito_id}/bloqueio` | bloquear ou desbloquear |

Essas rotas:
- exigem o cabeçalho `X-Interno-Segredo` igual a `CONTAS_SEGREDO_INTERNO`, com 32 bytes ou mais,
  conferido com `hmac.compare_digest`;
- aceitam POST e não passam pelo cache;
- se o segredo não estiver configurado, respondem 503 `contas_nao_configuradas`, nunca abertas.

O site confia na própria sessão AuthKit: quem manda `workos_user_id` e `email` é o servidor do Next,
depois do `withAuth({ ensureSignedIn: true })`. O navegador nunca fala com `/interno`.

### 3.3 Registro de uso central, sem tocar em tool nenhuma

Uma linha por chamada vai para `contas.uso`, com:
- conta (ou marca de anônimo);
- canal (`mcp` ou `rest`);
- recurso (nome da tool ou caminho da rota);
- parâmetros (jsonb, cortados em 4 KB);
- instante, duração em ms e status (`ok`, `erro` ou o código HTTP).

A gravação é **em lote**: uma fila em memória, descarregada a cada 5 s por uma thread de fundo com
`execute_values`. Assim a chamada do usuário nunca espera o INSERT.
- Fila cheia (10.000 itens) descarta e conta o descarte no log. É uma falha visível que não derruba
  o serviço.
- A mesma descarga atualiza `inscrito.ultimo_acesso`.

Pontos de captura:
- **MCP:** subclasse `FastMCPComConta`, que sobrescreve `call_tool`. Ela também faz a porta de
  inscrição (3.4) e o limite por conta.
- **REST:** o `Guarda`, onde hoje já sai o log estruturado.

### 3.4 Quem tem token mas não se inscreveu

O OAuth da WorkOS aceita qualquer conta Google, então o token existe mesmo sem inscrição. Nesse
caso, `call_tool` responde erro de tool (`isError`) com a mensagem:

> Para usar estes dados, faça sua inscrição gratuita em https://dados.ibi-observatorio.org/inscricao
> com a mesma conta Google e tente de novo.

Conta bloqueada recebe mensagem própria. O cache de identidade dura 60 s, então uma inscrição recém-
feita vale em no máximo um minuto.

### 3.5 Três modos, por variável `CONTAS_MODO`

| Modo | MCP | REST |
|---|---|---|
| `aberto` (padrão, igual a hoje) | sem token, sem registro | sem chave, sem registro |
| `observar` | sem token; registra a chamada como `mcp-anonimo` (o IP não chega até `call_tool`) | chave pessoal opcional; registra com conta ou anônimo; conta bloqueada já recebe 403 |
| `exigir` | token obrigatório (401 + `WWW-Authenticate`); sem inscrição, erro de tool; registra com conta | `/v1/*` exige chave pessoal (401 `chave_obrigatoria`) ou chave de serviço; registra |

- Valor fora dos três **aborta o boot**, com o nome da variável. É a regra do repositório.
- `observar` existe para descobrir, antes de fechar, quem consome a REST anonimamente, sem quebrar
  ninguém.
- A **reversão** é trocar a variável e recriar o contêiner, cerca de 1 minuto.

**Continuam abertos:** `/`, `/docs`, `/redoc`, `/llms.txt`, `/robots.txt`, `/health`, `/v1/status`,
`/v1/limites`, as rotas da marca e `/.well-known/*`. A documentação precisa estar à vista de quem
ainda vai se inscrever.

**`CHAVES_API` continua valendo como "chave de serviço":** integrações do próprio IBI que não são
pessoas. O uso dessas chaves é registrado como `servico:<hash>`.

### 3.6 Limite de uso

O limite por IP continua como está, por baixo de tudo. Acima dele entra um balde por conta
(`conta:<id>`), com a mesma `BaldeDeFichas` e os mesmos tetos. Não se decodifica token sem
verificação para chavear o balde, porque isso permitiria trocar de `sub` à vontade.

### 3.7 Relatório e resumo semanal

- **`core/contas_relatorio.relatorio(desde, ate)`** é a única fonte dos dois. Devolve:
  - totais;
  - novos inscritos no período;
  - por inscrito: chamadas, dias ativos, último acesso e recurso mais usado;
  - por recurso: chamadas e pessoas;
  - por instituição;
  - inscritos que nunca usaram.
- **Página:** `dados.ibi-observatorio.org/painel-uso`. Exige login e só abre para os e-mails de
  `PAINEL_USO_ADMINS`; qualquer outro recebe 404. Tem filtro de período, tabela de inscritos e o
  botão bloquear/desbloquear.
- **Resumo semanal:** `ingest/contas_resumo.py --enviar --purgar` roda por cron na VPS às segundas,
  11:00 UTC (08:00 de Brasília), dentro do contêiner `api-service`.
  - Envia pelo Resend (`RESEND_API_KEY`, `RESEND_FROM` no domínio do IBI, `RESUMO_DESTINATARIOS`).
  - Mostra os últimos 7 dias: novos inscritos, os 10 que mais usaram e os recursos mais usados,
    com link para a página.
  - Sem `--enviar` só imprime.
- **Retenção:** `--purgar` apaga de `contas.uso` o que tiver mais de `CONTAS_RETENCAO_MESES`
  (padrão 12). É o que o termo de uso vai prometer.

### 3.8 LGPD e termo de uso

- O termo de uso e o aviso de privacidade ficam em `/inscricao/termo`, com versão datada
  (`TERMO_VERSAO`, ex.: `2026-09-28`). O aceite grava a versão em `inscrito.termo_versao`.
- **O texto sai como rascunho, e o Bruno aprova antes de entrar no ar.** É um portão.
- IP de anônimo só entra como hash salgado, como já é hoje. Nada de IP em claro em `contas.uso`.

## 4. Modelo de dados (`ingest/contas.sql`, schema novo `contas`)

É um schema separado de `mcp_antaq`. É o único lugar em que os serviços **escrevem** dado de
pessoa, e isso fica visível no nome.

```sql
CREATE SCHEMA IF NOT EXISTS contas;

CREATE TABLE IF NOT EXISTS contas.inscrito (
    inscrito_id     bigserial PRIMARY KEY,
    workos_user_id  text NOT NULL UNIQUE,
    email           text NOT NULL,
    nome            text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 2 AND 200),
    instituicao     text NOT NULL CHECK (char_length(btrim(instituicao)) BETWEEN 2 AND 200),
    cargo           text NOT NULL CHECK (char_length(btrim(cargo)) BETWEEN 2 AND 200),
    finalidade      text NOT NULL CHECK (char_length(btrim(finalidade)) BETWEEN 10 AND 1000),
    termo_versao    text NOT NULL,
    inscrito_em     timestamptz NOT NULL DEFAULT now(),
    atualizado_em   timestamptz NOT NULL DEFAULT now(),
    ultimo_acesso   timestamptz,
    bloqueado_em    timestamptz,
    bloqueio_motivo text,
    chave_hash      text UNIQUE,
    chave_prefixo   text,
    chave_criada_em timestamptz
);
CREATE INDEX IF NOT EXISTS inscrito_email_idx ON contas.inscrito (lower(email));

CREATE TABLE IF NOT EXISTS contas.uso (
    uso_id      bigserial PRIMARY KEY,
    inscrito_id bigint REFERENCES contas.inscrito (inscrito_id) ON DELETE CASCADE,
    anonimo     text,
    canal       text NOT NULL CHECK (canal IN ('mcp', 'rest')),
    recurso     text NOT NULL,
    parametros  jsonb,
    em          timestamptz NOT NULL,
    duracao_ms  integer NOT NULL,
    status      text NOT NULL,
    CHECK (inscrito_id IS NOT NULL OR anonimo IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS uso_em_idx ON contas.uso (em);
CREATE INDEX IF NOT EXISTS uso_inscrito_em_idx ON contas.uso (inscrito_id, em);
```

## 5. Interfaces

### 5.1 Rotas internas (JSON; todas com `X-Interno-Segredo`)

**`GET /interno/inscritos/por-workos/{workos_user_id}`**
- `200 {"inscrito": false}`, ou
- `200 {"inscrito": true, "inscrito_id", "email", "nome", "instituicao", "cargo", "finalidade", "termo_versao", "bloqueado": bool, "chave_prefixo"}`

**`POST /interno/inscricao`**
- Corpo: `{workos_user_id, email, nome, instituicao, cargo, finalidade, termo_versao}`
- `200 {"inscrito_id", "novo": bool, "chave": "ibi_..." | null}`. A chave só vem quando `novo`.
- `400 {"erro": {"codigo": "inscricao_invalida", "campos": {campo: motivo}}}`

**`POST /interno/chave`**
- Corpo: `{workos_user_id}`
- `200 {"chave", "chave_prefixo"}`
- `404 nao_inscrito`

**`GET /interno/relatorio?desde=AAAA-MM-DD&ate=AAAA-MM-DD`**
- `200` com o dicionário de `relatorio()`

**`POST /interno/inscritos/{inscrito_id}/bloqueio`**
- Corpo: `{bloquear: bool, motivo: str}`
- `200 {"inscrito_id", "bloqueado": bool}`

### 5.2 Variáveis de ambiente novas (MCP / API)

| Variável | Onde | Obrigatória |
|---|---|---|
| `CONTAS_MODO` | api, mcp | não; padrão `aberto` |
| `CONTAS_SEGREDO_INTERNO` | api | sim, fora do modo `aberto` |
| `WORKOS_AUTHKIT_DOMINIO` (ex.: `https://xxx.authkit.app`) | mcp | sim, em `exigir` |
| `URL_RECURSO_MCP` (`https://mcp.ibi-observatorio.org/mcp`) | mcp | sim, em `exigir` |
| `URL_INSCRICAO` (`https://dados.ibi-observatorio.org/inscricao`) | api, mcp | não; tem padrão |
| `CONTAS_RETENCAO_MESES` | api | não; padrão 12 |
| `RESEND_API_KEY`, `RESEND_FROM`, `RESUMO_DESTINATARIOS`, `URL_PAINEL_USO` | api (cron) | sim, para `--enviar` |

### 5.3 Variáveis novas (site, Railway)

| Variável | Conteúdo |
|---|---|
| `WORKOS_CLIENT_ID` | da WorkOS |
| `WORKOS_API_KEY` | da WorkOS |
| `WORKOS_COOKIE_PASSWORD` | 32+ caracteres |
| `NEXT_PUBLIC_WORKOS_REDIRECT_URI` | `https://dados.ibi-observatorio.org/callback` |
| `CONTAS_API_URL` | `https://mcp.ibi-observatorio.org` |
| `CONTAS_SEGREDO_INTERNO` | o mesmo da API |
| `PAINEL_USO_ADMINS` | e-mails separados por vírgula |
| `URL_MCP_PUBLICA` | `https://mcp.ibi-observatorio.org/mcp` |
| `TERMO_VERSAO` | versão do termo em vigor |
| `URL_PUBLICA_SITE` | `https://dados.ibi-observatorio.org` (base do retorno do login atrás do Railway) |
| `CONTATO_PRIVACIDADE` | e-mail de contato do termo (LGPD, art. 18) |

## 6. Testes

- **Repositório MCP:** scripts em `testes/` no estilo da casa (`t()`/`pular()`, código de saída ≠ 0
  em falha, sem pytest).
  - `testes/contas.py`: `core`, contra um banco de teste.
  - `testes/contas_api.py`: HTTP contra a API local.
  - `testes/contas_mcp.py`: verificador de token com chave RSA gerada no teste, mais HTTP contra
    uma MCP local em `exigir` com JWKS falsa.
- **Site:** Vitest para funções puras (validação, cliente de `/interno`, lista de admins).
  `tsc --noEmit` e `npm run build` antes de qualquer push.
- **Ponta a ponta,** com a conta Google do Bruno, depois do deploy: inscrição → chave REST
  funcionando → conector no claude.ai → linha em `contas.uso` → página `/painel-uso` → resumo
  semanal sem `--enviar`.

## 7. Implantação (cada passo em produção só com aprovação do Bruno)

1. **O Bruno cria a conta WorkOS.** Na conta:
   - ambiente de produção;
   - Google OAuth com cliente próprio do Google Cloud;
   - em *Connect → Configuration*: CIMD e DCR ligados, *Resource Indicator*
     `https://mcp.ibi-observatorio.org/mcp`;
   - *Redirect URI* `https://dados.ibi-observatorio.org/callback` e *Initiate login URI*
     `https://dados.ibi-observatorio.org/entrar`.
2. **O Bruno cria o cliente OAuth no Google Cloud** e confirma o domínio do IBI no Resend.
3. DDL `python ingest/contas_ddl.py --ddl` em `dados_antaq`.
4. **Caddy** (fora do repositório; conferir o arquivo real na VPS antes):
   - `/interno/*` → api-service (8101);
   - `/.well-known/oauth-protected-resource*` → mcp-server (8102).
5. Deploy do repositório MCP com `CONTAS_MODO=observar`.
6. Deploy do site com as variáveis da 5.3. Teste de inscrição com a conta do Bruno.
7. **Período de observação** (sugestão: 7 dias). Levantar no `contas.uso` quem consome a REST
   anonimamente e avisar.
8. **`CONTAS_MODO=exigir`** fora do horário comercial (`deploy.sh` já recusa deploy das 08h às 19h
   em dia útil). Teste ponta a ponta. Se falhar, voltar a `observar`.
9. Cron do resumo semanal no host.
10. Atualizar as páginas públicas: landing da API, `llms.txt` e o botão na vitrine ibi-observatorio.org.

## 8. Riscos

- **O conector do claude.ai pode falhar no fluxo OAuth por detalhe de metadado:** caminho do
  `.well-known`, `resource` diferente do `aud`. Mitigação:
  - teste no passo 8 com reversão em 1 minuto;
  - teste automatizado de que `/.well-known/oauth-protected-resource/mcp` devolve `resource` igual
    a `URL_RECURSO_MCP`.
- **Consumidores anônimos da REST quebram no passo 8.** Mitigação: o modo `observar` e o
  levantamento do passo 7.
- **A versão do SDK `mcp` flutua no build.** O plano sobe o piso para `mcp>=1.30,<2`, a primeira
  versão conferida com `AccessToken.subject`.
- **Registro de uso é dado pessoal.** Mitigação: retenção de 12 meses, termo aprovado e relatório
  restrito aos admins.
- **Os serviços passam a escrever no banco.** A escrita fica confinada ao schema `contas`, e os
  testes conferem que nada é escrito em `mcp_antaq`.
- **Segredo interno vazado dá acesso a criar inscrições e ler o relatório.** Mitigação: segredo
  longo, só em variáveis de ambiente e troca documentada no runbook.
