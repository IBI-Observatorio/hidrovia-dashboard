# Inscrição e painel de uso (Dados via IA)

Spec: docs/superpowers/specs/2026-09-28-login-e-inscricao-design.md. Plano da API/MCP e runbook de
produção: repositório MCP_DadosPublicosANTAQ, docs/contas-implantacao.md.

## Rotas
- /inscricao — apresentação, login Google (WorkOS), formulário, boas-vindas com link da MCP e chave.
- /inscricao/termo — termo de uso e privacidade (versão em TERMO_VERSAO).
- /painel-uso — só PAINEL_USO_ADMINS; relatório e bloqueio.
- /entrar, /callback, /sair — fluxo de login.

## Variáveis (.env do site na VPS; ver deploy/vps/README.md)
WORKOS_CLIENT_ID, WORKOS_API_KEY, WORKOS_COOKIE_PASSWORD (32+), NEXT_PUBLIC_WORKOS_REDIRECT_URI
(https://dados.ibi-observatorio.org/callback), URL_PUBLICA_SITE (https://dados.ibi-observatorio.org),
CONTAS_API_URL (https://mcp.ibi-observatorio.org), CONTAS_SEGREDO_INTERNO (igual ao da API),
PAINEL_USO_ADMINS, URL_MCP_PUBLICA, TERMO_VERSAO, CONTATO_PRIVACIDADE.

Valores do termo aprovado pelo Bruno (23/10/2026; frase do texto das buscas em 21/12/2026):
`TERMO_VERSAO=2026-12-21`,
`CONTATO_PRIVACIDADE=observatorio@ibinfraestrutura.org.br`. Mudar o texto de
`app/(site)/inscricao/termo/page.tsx` exige nova aprovação e nova `TERMO_VERSAO`.

Quem se inscreveu com versão anterior vê em /inscricao o aviso do novo termo (POST
/api/inscricao/termo). A API só guarda o texto das buscas de quem aceitou 2026-12-21 ou posterior.

URL_PUBLICA_SITE é OBRIGATÓRIA em produção: as rotas POST (/api/inscricao, /api/inscricao/chave,
/api/painel-uso/bloqueio) só aceitam Origin igual à origem dela e Content-Type application/json
(defesa contra CSRF). Sem ela, só http://localhost:* passa, ou seja, em produção tudo dá 403.

## Dependência
O site NÃO guarda inscrição: tudo mora no Postgres da MCP (schema contas), via /interno/*.
Se a API estiver fora, /inscricao e /painel-uso falham fechadas (erro), nunca liberam acesso.
