# Inscrição e painel de uso (site do Observatório) — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr no ar em dados.ibi-observatorio.org:
- `/inscricao`: login Google, formulário com 4 campos obrigatórios e termo de uso, depois boas-vindas com o link da MCP e a chave da API;
- `/painel-uso`: só para admins, com inscritos e perfil de uso.

**Architecture:**
- **Login:** `@workos-inc/authkit-nextjs` (sessão em cookie, `proxy.ts` do Next 16).
- **Dados:** o site **não tem banco**. O servidor do Next chama as rotas `/interno/*` da API da MCP (`CONTAS_API_URL`), com o segredo `CONTAS_SEGREDO_INTERNO`. O navegador nunca fala com `/interno`.
- **Formulários:** componentes `"use client"` que fazem POST a route handlers, como `components/home/SubscribeForm.tsx` → `app/api/subscribe/route.ts`.

**Tech Stack:** Next.js 16.2.6 (App Router), React 19, TypeScript strict, Tailwind v4, Vitest (`__tests__/**/*.test.ts`, ambiente node), `@workos-inc/authkit-nextjs`.

**Spec:** `docs/superpowers/specs/2026-09-28-login-e-inscricao-design.md`. É uma cópia; a original está em `brunopinheiro-creator/MCP_DadosPublicosANTAQ`. As rotas `/interno/*` que este site consome estão na §5.1.

## Global Constraints

- **Leia `node_modules/next/dist/docs/` antes de escrever código** (AGENTS.md: "This is NOT the Next.js you know"). Confira em especial `proxy.ts`, `searchParams` como Promise e `notFound`.
- **Verificação obrigatória antes de qualquer commit de código:** `npx tsc --noEmit && npm test && npm run build`. É o que a CI roda, e erro de tipo bloqueia todos os deploys.
- **Idioma:** copy de interface, comentários e commits em pt-BR. Commits no estilo `feat(inscricao): ...` / `fix(...)`, com o trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Testes Vitest só em `.ts` puro,** em `__tests__/`. Toda regra testável vai para `lib/contas/*.ts` e é importada pelos componentes.
- **Visual:** reutilizar o que existe; não criar biblioteca de componentes.

  | Elemento | Classes |
  |---|---|
  | Página | `<main className="max-w-screen-lg mx-auto px-4 py-10 flex flex-col gap-10">` |
  | Eyebrow | `text-verde text-[11px] font-bold uppercase tracking-widest mb-2` |
  | h1 | `text-white text-4xl font-extrabold leading-tight mb-3 max-w-3xl` |
  | Card | `bg-azul-medio rounded-lg p-5 border border-white/10` |
  | Input | `rounded-full border bg-black/35 px-5 py-3.5 text-sm text-white border-white/15 focus:border-ibi-blue`, com `border-vermelho` em erro |
  | Textarea | igual ao input, com `rounded-2xl` |
  | Botão | `rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60` |
  | Erro | `text-vermelho` |

- **Limites dos campos:** todos obrigatórios; contagem de caracteres depois de `trim()`. São iguais aos da API; se divergirem, a API recusa.

  | Campo | Caracteres |
  |---|---|
  | nome | 2–200 |
  | instituição | 2–200 |
  | cargo | 2–200 |
  | finalidade | 10–1000 |

  O aceite do termo é obrigatório.
- **Chave da API:** aparece **uma única vez**, na tela logo após a inscrição ou a regeneração. Depois o site só mostra o prefixo (`chave_prefixo`).
- **Páginas com sessão nunca vão para o cache de borda do Railway:** `export const dynamic = "force-dynamic"` e `Cache-Control: private, no-store` no `next.config.ts`.
- **Nenhum push para `main` e nenhuma variável no Railway sem aprovação do Bruno.** O trabalho vai na branch `inscricao`, com PR.
- **Variáveis novas:**

  | Variável | Uso |
  |---|---|
  | `WORKOS_CLIENT_ID`, `WORKOS_API_KEY`, `WORKOS_COOKIE_PASSWORD` (32+) | WorkOS |
  | `NEXT_PUBLIC_WORKOS_REDIRECT_URI` | `https://dados.ibi-observatorio.org/callback` |
  | `URL_PUBLICA_SITE` | `https://dados.ibi-observatorio.org` |
  | `CONTAS_API_URL` | `https://mcp.ibi-observatorio.org` |
  | `CONTAS_SEGREDO_INTERNO` | segredo compartilhado com a API |
  | `PAINEL_USO_ADMINS` | e-mails separados por vírgula |
  | `URL_MCP_PUBLICA` | `https://mcp.ibi-observatorio.org/mcp` |
  | `TERMO_VERSAO` | versão do termo em vigor (ex.: `2026-09-28`) |
  | `CONTATO_PRIVACIDADE` | e-mail de contato do termo |

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `lib/contas/validacao.ts` | `LIMITES`, `validarInscricao()` |
| `lib/contas/api.ts` | cliente server-side de `/interno/*` e tipos |
| `lib/contas/admins.ts` | `ehAdmin()` |
| `lib/contas/periodo.ts` | `periodoDaBusca()` do painel |
| `lib/contas/config.ts` | leitura de `URL_MCP_PUBLICA`, `TERMO_VERSAO`, `CONTATO_PRIVACIDADE` com padrão |
| `proxy.ts` | AuthKit nas rotas com sessão |
| `app/callback/route.ts`, `app/entrar/route.ts`, `app/sair/route.ts` | fluxo de login |
| `app/api/inscricao/route.ts`, `app/api/inscricao/chave/route.ts` | inscrição e nova chave |
| `app/api/painel-uso/bloqueio/route.ts` | bloquear/desbloquear (admin) |
| `app/(site)/inscricao/page.tsx` | apresentação, formulário ou boas-vindas |
| `app/(site)/inscricao/termo/page.tsx` | termo de uso e privacidade |
| `app/(site)/painel-uso/page.tsx` | relatório (admin) |
| `components/inscricao/FormularioInscricao.tsx` | formulário (client) |
| `components/inscricao/BemVindo.tsx` | link da MCP, instruções, chave (client) |
| `components/inscricao/BotaoBloqueio.tsx` | botão do painel (client) |
| `lib/navigation-copy.ts`, `next.config.ts`, `docs/INSCRICAO.md` | menu, cabeçalhos, runbook do site |
| `__tests__/contas-*.test.ts` | testes |

---

### Task 1: Validação e cliente da API de contas

**Files:**
- Create: `lib/contas/validacao.ts`, `lib/contas/api.ts`
- Test: `__tests__/contas-validacao.test.ts`, `__tests__/contas-api.test.ts`

**Interfaces:**
- Produces:
  - `LIMITES: Record<"nome"|"instituicao"|"cargo"|"finalidade", readonly [number, number]>`
  - `type CamposInscricao = { nome: string; instituicao: string; cargo: string; finalidade: string }`
  - `validarInscricao(entrada: unknown): { ok: true; dados: CamposInscricao } | { ok: false; erros: Partial<Record<keyof CamposInscricao | "aceite", string>> }`
  - `class ErroContas extends Error { status: number }`
  - `type Situacao`, `type Relatorio`, `type InscritoRelatorio` (formato exato da spec §5.1 e da `relatorio()` do plano MCP)
  - `situacao(workosUserId: string): Promise<Situacao>`
  - `inscrever(d: CamposInscricao & { workos_user_id: string; email: string; termo_versao: string }): Promise<{ inscrito_id: number; novo: boolean; chave: string | null }>`
  - `novaChave(workosUserId: string): Promise<{ chave: string; chave_prefixo: string }>`
  - `relatorio(desde: string, ate: string): Promise<Relatorio>`
  - `definirBloqueio(inscritoId: number, bloquear: boolean, motivo: string): Promise<{ inscrito_id: number; bloqueado: boolean }>`

- [ ] **Step 1: Escrever os testes que falham**

`__tests__/contas-validacao.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { LIMITES, validarInscricao } from "@/lib/contas/validacao";

const completo = {
  nome: "Pessoa Teste", instituicao: "Instituto X", cargo: "Analista",
  finalidade: "Pesquisa sobre portos", aceite: true,
};

describe("validarInscricao", () => {
  it("aceita o completo e apara espaços", () => {
    const r = validarInscricao({ ...completo, nome: "  Pessoa Teste  " });
    expect(r).toEqual({ ok: true, dados: { nome: "Pessoa Teste", instituicao: "Instituto X",
      cargo: "Analista", finalidade: "Pesquisa sobre portos" } });
  });
  it("exige os quatro campos e o aceite", () => {
    const r = validarInscricao({ nome: "", instituicao: " ", cargo: "", finalidade: "", aceite: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.erros).sort()).toEqual(
      ["aceite", "cargo", "finalidade", "instituicao", "nome"]);
  });
  it("respeita os limites iguais aos da API", () => {
    const [, maxNome] = LIMITES.nome;
    const [minFin] = LIMITES.finalidade;
    const r = validarInscricao({ ...completo, nome: "x".repeat(maxNome + 1),
      finalidade: "x".repeat(minFin - 1) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.erros).sort()).toEqual(["finalidade", "nome"]);
  });
  it("recusa entrada que não é objeto", () => {
    expect(validarInscricao(null).ok).toBe(false);
  });
});
```

`__tests__/contas-api.test.ts`:
```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErroContas, inscrever, situacao } from "@/lib/contas/api";

describe("cliente /interno", () => {
  beforeEach(() => {
    vi.stubEnv("CONTAS_API_URL", "https://api.teste");
    vi.stubEnv("CONTAS_SEGREDO_INTERNO", "s".repeat(40));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("manda o segredo e codifica o id", async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify({ inscrito: false })));
    vi.stubGlobal("fetch", fetchFalso);
    expect(await situacao("user/1")).toEqual({ inscrito: false });
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe("https://api.teste/interno/inscritos/por-workos/user%2F1");
    expect(init.headers["X-Interno-Segredo"]).toBe("s".repeat(40));
    expect(init.cache).toBe("no-store");
  });
  it("POST de inscrição com corpo JSON", async () => {
    const fetchFalso = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ inscrito_id: 1, novo: true, chave: "ibi_x" })));
    vi.stubGlobal("fetch", fetchFalso);
    const r = await inscrever({ workos_user_id: "u", email: "a@b.org", termo_versao: "v",
      nome: "N N", instituicao: "I I", cargo: "C C", finalidade: "F".repeat(10) });
    expect(r.chave).toBe("ibi_x");
    expect(fetchFalso.mock.calls[0][1].method).toBe("POST");
  });
  it("erro HTTP vira ErroContas com status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status: 401 })));
    await expect(situacao("u")).rejects.toMatchObject({ name: "ErroContas", status: 401 });
  });
  it("sem configuração: ErroContas 503, sem chamar a rede", async () => {
    vi.stubEnv("CONTAS_SEGREDO_INTERNO", "");
    const fetchFalso = vi.fn();
    vi.stubGlobal("fetch", fetchFalso);
    await expect(situacao("u")).rejects.toBeInstanceOf(ErroContas);
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- contas`
Expected: FAIL, com o módulo `@/lib/contas/validacao` não encontrado.

- [ ] **Step 3: Implementar**

`lib/contas/validacao.ts`:
```ts
// Validação do formulário de inscrição. Os limites são OS MESMOS de core/contas.py na API:
// o site valida para dar a mensagem certa na hora; a API valida de novo porque é a porta.
export const LIMITES = {
  nome: [2, 200], instituicao: [2, 200], cargo: [2, 200], finalidade: [10, 1000],
} as const;

export type CamposInscricao = { nome: string; instituicao: string; cargo: string; finalidade: string };
type Erros = Partial<Record<keyof CamposInscricao | "aceite", string>>;

export function validarInscricao(
  entrada: unknown,
): { ok: true; dados: CamposInscricao } | { ok: false; erros: Erros } {
  const e = (entrada && typeof entrada === "object" ? entrada : {}) as Record<string, unknown>;
  const erros: Erros = {};
  const dados = {} as CamposInscricao;
  for (const campo of Object.keys(LIMITES) as (keyof CamposInscricao)[]) {
    const [min, max] = LIMITES[campo];
    const valor = String(e[campo] ?? "").trim();
    if (valor.length < min) erros[campo] = valor ? `Mínimo de ${min} caracteres.` : "Obrigatório.";
    else if (valor.length > max) erros[campo] = `Máximo de ${max} caracteres.`;
    dados[campo] = valor;
  }
  if (e.aceite !== true) erros.aceite = "É preciso aceitar o termo de uso.";
  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, dados };
}
```

`lib/contas/api.ts`:
```ts
// Cliente SERVER-SIDE das rotas /interno da API da MCP (spec §3.2 e §5.1).
// Só route handlers e server components importam isto: o segredo nunca vai ao navegador.
//   CONTAS_API_URL          ex.: https://mcp.ibi-observatorio.org
//   CONTAS_SEGREDO_INTERNO  o mesmo da API (32+ caracteres)
import type { CamposInscricao } from "./validacao";

export class ErroContas extends Error {
  status: number;
  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.name = "ErroContas";
    this.status = status;
  }
}

export type Situacao =
  | { inscrito: false }
  | { inscrito: true; inscrito_id: number; email: string; nome: string; instituicao: string;
      cargo: string; finalidade: string; termo_versao: string; bloqueado: boolean;
      chave_prefixo: string | null };

export type InscritoRelatorio = {
  inscrito_id: number; nome: string; email: string; instituicao: string; cargo: string;
  finalidade: string; inscrito_em: string; ultimo_acesso: string | null; bloqueado: boolean;
  chamadas: number; dias_ativos: number; recurso_principal: string | null;
};

export type Relatorio = {
  periodo: { desde: string; ate: string };
  totais: { inscritos: number; novos: number; pessoas_ativas: number; chamadas: number;
            chamadas_anonimas: number; chamadas_com_erro: number };
  novos: Pick<InscritoRelatorio, "inscrito_id" | "nome" | "email" | "instituicao" | "cargo"
                                  | "finalidade" | "inscrito_em">[];
  por_inscrito: InscritoRelatorio[];
  por_recurso: { canal: "mcp" | "rest"; recurso: string; chamadas: number; pessoas: number }[];
  por_instituicao: { instituicao: string; inscritos: number; chamadas: number }[];
  nunca_usaram: Pick<InscritoRelatorio, "inscrito_id" | "nome" | "email" | "instituicao"
                                         | "inscrito_em">[];
};

async function chamar<T>(caminho: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const base = process.env.CONTAS_API_URL;
  const segredo = process.env.CONTAS_SEGREDO_INTERNO;
  if (!base || !segredo) throw new ErroContas(503, "CONTAS_API_URL/CONTAS_SEGREDO_INTERNO ausentes.");
  const resp = await fetch(`${base.replace(/\/$/, "")}${caminho}`, {
    method: init.method ?? "GET",
    headers: { "X-Interno-Segredo": segredo, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!resp.ok) throw new ErroContas(resp.status, (await resp.text()).slice(0, 500));
  return (await resp.json()) as T;
}

export const situacao = (id: string) =>
  chamar<Situacao>(`/interno/inscritos/por-workos/${encodeURIComponent(id)}`);

export const inscrever = (d: CamposInscricao & { workos_user_id: string; email: string; termo_versao: string }) =>
  chamar<{ inscrito_id: number; novo: boolean; chave: string | null }>(
    "/interno/inscricao", { method: "POST", body: d });

export const novaChave = (id: string) =>
  chamar<{ chave: string; chave_prefixo: string }>(
    "/interno/chave", { method: "POST", body: { workos_user_id: id } });

export const relatorio = (desde: string, ate: string) =>
  chamar<Relatorio>(`/interno/relatorio?desde=${encodeURIComponent(desde)}&ate=${encodeURIComponent(ate)}`);

export const definirBloqueio = (inscritoId: number, bloquear: boolean, motivo: string) =>
  chamar<{ inscrito_id: number; bloqueado: boolean }>(
    `/interno/inscritos/${inscritoId}/bloqueio`, { method: "POST", body: { bloquear, motivo } });
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- contas && npx tsc --noEmit`
Expected: PASS, sem erro de tipo.

- [ ] **Step 5: Commit**

```bash
git add lib/contas/validacao.ts lib/contas/api.ts __tests__/contas-validacao.test.ts __tests__/contas-api.test.ts
git commit -m "feat(inscricao): validação do formulário e cliente das rotas /interno"
```

---

### Task 2: Login com AuthKit — proxy, callback, entrar e sair

**Files:**
- Modify: `package.json` (`npm install @workos-inc/authkit-nextjs`)
- Modify: `proxy.ts` (substituir o placeholder)
- Create: `app/callback/route.ts`, `app/entrar/route.ts`, `app/sair/route.ts`, `lib/contas/config.ts`
- Test: `__tests__/contas-config.test.ts`

**Interfaces:**
- Produces:
  - rotas `/callback`, `/entrar`, `/sair`
  - `urlMcp(): string`, `termoVersao(): string | null`, `contatoPrivacidade(): string | null` (em `lib/contas/config.ts`)

- [ ] **Step 1: Ler a documentação**

Leia `node_modules/next/dist/docs/` sobre `proxy`. Depois de instalar, leia o README de `node_modules/@workos-inc/authkit-nextjs/`. Confirme três coisas:
1. `proxy.ts` aceita `export default authkitMiddleware(...)` no Next 16;
2. `handleAuth` aceita `baseURL`;
3. `withAuth`, `getSignInUrl` e `signOut` têm as assinaturas usadas abaixo.

**Se algo divergir, siga o README instalado e anote a diferença no commit.**

- [ ] **Step 2: Escrever o teste que falha**

`__tests__/contas-config.test.ts`:
```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { contatoPrivacidade, termoVersao, urlMcp } from "@/lib/contas/config";

describe("config de contas", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("urlMcp tem padrão público", () => {
    vi.stubEnv("URL_MCP_PUBLICA", "");
    expect(urlMcp()).toBe("https://mcp.ibi-observatorio.org/mcp");
  });
  it("termo e contato ausentes são null (a página avisa em vez de inventar)", () => {
    vi.stubEnv("TERMO_VERSAO", "");
    vi.stubEnv("CONTATO_PRIVACIDADE", "");
    expect(termoVersao()).toBeNull();
    expect(contatoPrivacidade()).toBeNull();
  });
});
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npm test -- contas-config`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 4: Implementar**

```bash
npm install @workos-inc/authkit-nextjs
```

`lib/contas/config.ts`:
```ts
// Configuração pública das páginas de inscrição. Ausência de TERMO_VERSAO ou de
// CONTATO_PRIVACIDADE NÃO ganha valor inventado: a inscrição recusa e o termo avisa.
const limpo = (v: string | undefined) => (v ?? "").trim() || null;

export const urlMcp = () => limpo(process.env.URL_MCP_PUBLICA) ?? "https://mcp.ibi-observatorio.org/mcp";
export const termoVersao = () => limpo(process.env.TERMO_VERSAO);
export const contatoPrivacidade = () => limpo(process.env.CONTATO_PRIVACIDADE);
export const urlDocsApi = () => `${new URL(urlMcp()).origin}/docs`;
```

`proxy.ts`:
```ts
// Sessão do AuthKit (WorkOS) só nas rotas que precisam dela: inscrição, painel de uso e o
// próprio fluxo de login. O resto do site segue sem proxy, como antes.
import { authkitMiddleware } from "@workos-inc/authkit-nextjs";

export default authkitMiddleware();

export const config = {
  matcher: ["/inscricao/:path*", "/painel-uso/:path*", "/api/inscricao/:path*",
            "/api/painel-uso/:path*", "/callback", "/entrar", "/sair"],
};
```

`app/callback/route.ts`:
```ts
// Volta do login da WorkOS. `baseURL` porque atrás do Railway request.url é localhost:8080
// (mesmo motivo de basePublica() em app/api/auth/route.ts).
import { handleAuth } from "@workos-inc/authkit-nextjs";

export const GET = handleAuth({ returnPathname: "/inscricao", baseURL: process.env.URL_PUBLICA_SITE });
```

`app/entrar/route.ts`:
```ts
// "Initiate login URI" configurada na WorkOS.
import { getSignInUrl } from "@workos-inc/authkit-nextjs";
import { redirect } from "next/navigation";

export async function GET() {
  redirect(await getSignInUrl());
}
```

`app/sair/route.ts`:
```ts
import { signOut } from "@workos-inc/authkit-nextjs";

export async function GET() {
  await signOut({ returnTo: `${process.env.URL_PUBLICA_SITE ?? ""}/inscricao` });
}
```

- [ ] **Step 5: Verificar e commitar**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tudo passa. Sem as variáveis da WorkOS o build pode acusar falta de env; nesse caso crie `.env.local` com valores de teste da WorkOS (ambiente *staging* do Bruno) e **nunca commite o `.env.local`**.

```bash
git add package.json package-lock.json proxy.ts app/callback app/entrar app/sair lib/contas/config.ts __tests__/contas-config.test.ts
git commit -m "feat(inscricao): login com WorkOS AuthKit (proxy, callback, entrar, sair)"
```

---

### Task 3: Rotas de inscrição e de nova chave

**Files:**
- Create: `app/api/inscricao/route.ts`, `app/api/inscricao/chave/route.ts`
- Test: `__tests__/contas-rotas.test.ts`

**Interfaces:**
- Consumes: `withAuth` (AuthKit), `validarInscricao`, `inscrever`, `novaChave`, `ErroContas`, `termoVersao`.
- Produces:
  - `POST /api/inscricao` com corpo `{nome, instituicao, cargo, finalidade, aceite}`
    - 200 `{ok: true, novo, chave}`
    - 400 `{ok: false, erros}`
    - 401 / 502 / 503 `{ok: false, erro}`
  - `POST /api/inscricao/chave` → 200 `{ok: true, chave, chave_prefixo}` | 401 | 404 | 502
  - `respostaDeErro(e: unknown): { status: number; erro: string }` (exportada e testada)

- [ ] **Step 1: Escrever o teste que falha**

`__tests__/contas-rotas.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { respostaDeErro } from "@/app/api/inscricao/route";
import { ErroContas } from "@/lib/contas/api";

describe("respostaDeErro", () => {
  it("API fora de configuração vira 503 com mensagem de indisponível", () => {
    expect(respostaDeErro(new ErroContas(503, "x"))).toEqual(
      { status: 503, erro: "Inscrição temporariamente indisponível." });
  });
  it("recusa da API por dado inválido vira 400", () => {
    expect(respostaDeErro(new ErroContas(400, "x")).status).toBe(400);
  });
  it("qualquer outra falha vira 502 sem vazar detalhe", () => {
    const r = respostaDeErro(new Error("segredo no texto"));
    expect(r.status).toBe(502);
    expect(r.erro).not.toContain("segredo");
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- contas-rotas`
Expected: FAIL.

- [ ] **Step 3: Implementar**

`app/api/inscricao/route.ts`:
```ts
// Inscrição na MCP/API do Observatório (spec 2026-09-28-login-e-inscricao).
// POST /api/inscricao  body: { nome, instituicao, cargo, finalidade, aceite }
// Quem inscreve é a SESSÃO (withAuth): workos_user_id e email nunca vêm do navegador.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, inscrever } from "@/lib/contas/api";
import { termoVersao } from "@/lib/contas/config";
import { validarInscricao } from "@/lib/contas/validacao";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };

export function respostaDeErro(e: unknown): { status: number; erro: string } {
  if (e instanceof ErroContas && e.status === 503)
    return { status: 503, erro: "Inscrição temporariamente indisponível." };
  if (e instanceof ErroContas && e.status === 400)
    return { status: 400, erro: "Algum campo foi recusado. Confira e envie de novo." };
  if (e instanceof ErroContas && e.status === 404)
    return { status: 404, erro: "Não encontramos sua inscrição." };
  return { status: 502, erro: "Não foi possível concluir agora. Tente de novo em instantes." };
}

export async function POST(request: Request) {
  const { user } = await withAuth();
  if (!user) return NextResponse.json({ ok: false, erro: "Sessão expirada. Entre de novo." },
                                      { status: 401, headers: SEM_CACHE });
  // O e-mail vai para o cadastro e o relatório: só o verificado pela WorkOS (auditoria A-05).
  if (user.emailVerified !== true)
    return NextResponse.json({ ok: false, erro: "Entre com uma conta Google de e-mail verificado." },
                             { status: 403, headers: SEM_CACHE });
  const corpo = await request.json().catch(() => null);
  const v = validarInscricao(corpo);
  if (!v.ok) return NextResponse.json({ ok: false, erros: v.erros }, { status: 400, headers: SEM_CACHE });
  const termo = termoVersao();
  if (!termo) return NextResponse.json({ ok: false, erro: "Inscrição temporariamente indisponível." },
                                       { status: 503, headers: SEM_CACHE });
  try {
    const r = await inscrever({ ...v.dados, workos_user_id: user.id, email: user.email,
                                termo_versao: termo });
    return NextResponse.json({ ok: true, novo: r.novo, chave: r.chave }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
  }
}
```

`app/api/inscricao/chave/route.ts`:
```ts
// Gera nova chave pessoal da API (a anterior deixa de valer). A chave volta UMA vez.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, novaChave } from "@/lib/contas/api";
import { respostaDeErro } from "../route";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };

export async function POST() {
  const { user } = await withAuth();
  if (!user) return NextResponse.json({ ok: false, erro: "Sessão expirada. Entre de novo." },
                                      { status: 401, headers: SEM_CACHE });
  try {
    const r = await novaChave(user.id);
    return NextResponse.json({ ok: true, ...r }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao/chave]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
  }
}
```

Se o Next 16 recusar exportar `respostaDeErro` de um arquivo `route.ts` (só handlers são permitidos), mova a função para `lib/contas/respostas.ts`, importe-a nos dois routes e ajuste o import do teste. O repositório já exporta `destinoSeguro` de `app/api/auth/route.ts`, então o esperado é funcionar.

- [ ] **Step 4: Verificar**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tudo passa.

- [ ] **Step 5: Commit**

```bash
git add app/api/inscricao __tests__/contas-rotas.test.ts
git commit -m "feat(inscricao): rotas de inscrição e de nova chave, pela sessão do AuthKit"
```

---

### Task 4: Página `/inscricao` — apresentação, formulário e boas-vindas

**Files:**
- Create: `app/(site)/inscricao/page.tsx`
- Create: `components/inscricao/FormularioInscricao.tsx`, `components/inscricao/BemVindo.tsx`
- Create: `lib/contas/instrucoes.ts`
- Test: `__tests__/contas-instrucoes.test.ts`

**Interfaces:**
- Consumes: `withAuth`, `getSignInUrl`, `situacao`, `urlMcp`, `urlDocsApi`, `LIMITES`.
- Produces:
  - `exemploCurl(chave: string, urlDocs: string): string`
  - `passosClaude(urlMcp: string): string[]`
  - `<FormularioInscricao nomeInicial: string; email: string; urlMcp: string; urlDocs: string />`
  - `<BemVindo nome: string; urlMcp: string; urlDocs: string; chaveNova?: string | null; chavePrefixo?: string | null />`

- [ ] **Step 1: Escrever o teste que falha**

`__tests__/contas-instrucoes.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { exemploCurl, passosClaude } from "@/lib/contas/instrucoes";

describe("instruções de uso", () => {
  it("curl usa X-API-Key e a origem da documentação", () => {
    const c = exemploCurl("ibi_abc", "https://mcp.exemplo.org/docs");
    expect(c).toContain('-H "X-API-Key: ibi_abc"');
    expect(c).toContain("https://mcp.exemplo.org/v1/status");
  });
  it("passos do claude.ai citam a URL da MCP e o login Google", () => {
    const p = passosClaude("https://mcp.exemplo.org/mcp");
    expect(p.join(" ")).toContain("https://mcp.exemplo.org/mcp");
    expect(p.join(" ").toLowerCase()).toContain("google");
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- contas-instrucoes`
Expected: FAIL.

- [ ] **Step 3: Implementar**

`lib/contas/instrucoes.ts`:
```ts
// Textos de instrução derivados das URLs configuradas: nada de endereço escrito à mão na página.
export function exemploCurl(chave: string, urlDocs: string): string {
  const origem = new URL(urlDocs).origin;
  return `curl -H "X-API-Key: ${chave}" ${origem}/v1/status`;
}

export function passosClaude(urlMcp: string): string[] {
  return [
    "No claude.ai (ou no Claude Desktop), abra Configurações → Conectores.",
    "Clique em “Adicionar conector personalizado”.",
    `Cole o endereço ${urlMcp} e confirme.`,
    "Clique em “Conectar” e entre com a MESMA conta Google usada nesta inscrição.",
    "Pronto: peça ao Claude dados de portos, hidrovias, comércio exterior ou aviação.",
  ];
}
```

`components/inscricao/FormularioInscricao.tsx`:
```tsx
"use client";
// Formulário de inscrição: quatro campos obrigatórios + aceite do termo.
// Envia a /api/inscricao; a chave da API volta UMA vez e é mostrada no BemVindo.
import { useState } from "react";
import { LIMITES, validarInscricao, type CamposInscricao } from "@/lib/contas/validacao";
import BemVindo from "./BemVindo";

type Erros = Partial<Record<keyof CamposInscricao | "aceite", string>>;
const ROTULOS: Record<keyof CamposInscricao, string> = {
  nome: "Nome completo", instituicao: "Instituição", cargo: "Cargo",
  finalidade: "Para que você vai usar os dados?",
};
const INPUT = "w-full rounded-full border bg-black/35 px-5 py-3.5 text-sm text-white outline-none";

export default function FormularioInscricao(props: {
  nomeInicial: string; email: string; urlMcp: string; urlDocs: string;
}) {
  const [campos, setCampos] = useState<CamposInscricao>(
    { nome: props.nomeInicial, instituicao: "", cargo: "", finalidade: "" });
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState<{ chave: string | null } | null>(null);

  if (pronto) return <BemVindo nome={campos.nome} urlMcp={props.urlMcp} urlDocs={props.urlDocs}
                               chaveNova={pronto.chave} />;

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    const v = validarInscricao({ ...campos, aceite });
    if (!v.ok) { setErros(v.erros); return; }
    setErros({});
    setEnviando(true);
    try {
      const r = await fetch("/api/inscricao", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v.dados, aceite }) });
      const j = await r.json();
      if (j.ok) setPronto({ chave: j.chave });
      else if (j.erros) setErros(j.erros);
      else setErroGeral(j.erro ?? "Não foi possível concluir.");
    } catch {
      setErroGeral("Falha de conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="bg-azul-medio rounded-lg p-5 border border-white/10 flex flex-col gap-4" noValidate>
      <p className="text-gray-300 text-sm">Inscrição com a conta <strong className="text-white">{props.email}</strong>.</p>
      {(Object.keys(ROTULOS) as (keyof CamposInscricao)[]).map((campo) => {
        const [, max] = LIMITES[campo];
        const borda = erros[campo] ? "border-vermelho" : "border-white/15 focus:border-ibi-blue";
        return (
          <label key={campo} className="flex flex-col gap-1.5 text-sm text-white">
            {ROTULOS[campo]}
            {campo === "finalidade" ? (
              <textarea className={`${INPUT} rounded-2xl min-h-28 ${borda}`} maxLength={max}
                value={campos[campo]} onChange={(e) => setCampos({ ...campos, [campo]: e.target.value })} />
            ) : (
              <input className={`${INPUT} ${borda}`} maxLength={max} value={campos[campo]}
                onChange={(e) => setCampos({ ...campos, [campo]: e.target.value })} />
            )}
            {erros[campo] && <span className="text-vermelho text-xs">{erros[campo]}</span>}
          </label>
        );
      })}
      <label className="flex items-start gap-2 text-sm text-gray-300">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" />
        <span>Li e aceito o <a href="/inscricao/termo" target="_blank" className="text-ibi-blue underline">termo de uso e aviso de privacidade</a>.</span>
      </label>
      {erros.aceite && <span className="text-vermelho text-xs">{erros.aceite}</span>}
      {erroGeral && <p className="text-vermelho text-sm">{erroGeral}</p>}
      <button type="submit" disabled={enviando}
        className="self-start rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60">
        {enviando ? "Enviando…" : "Concluir inscrição"}
      </button>
    </form>
  );
}
```

`components/inscricao/BemVindo.tsx`:
```tsx
"use client";
// Depois da inscrição: como conectar no Claude e como usar a API REST.
// A chave completa só aparece quando acabou de ser gerada (chaveNova); depois, só o prefixo.
import { useState } from "react";
import { exemploCurl, passosClaude } from "@/lib/contas/instrucoes";

const CARD = "bg-azul-medio rounded-lg p-5 border border-white/10";
const BOTAO = "rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60";

export default function BemVindo(props: {
  nome: string; urlMcp: string; urlDocs: string;
  chaveNova?: string | null; chavePrefixo?: string | null;
}) {
  const [chave, setChave] = useState<string | null>(props.chaveNova ?? null);
  const [erro, setErro] = useState("");
  const [gerando, setGerando] = useState(false);

  async function gerar() {
    if (!confirm("Gerar uma nova chave? A chave atual deixa de funcionar na hora.")) return;
    setGerando(true);
    setErro("");
    try {
      const j = await (await fetch("/api/inscricao/chave", { method: "POST" })).json();
      if (j.ok) setChave(j.chave); else setErro(j.erro ?? "Não foi possível gerar.");
    } catch { setErro("Falha de conexão."); } finally { setGerando(false); }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-gray-300 text-lg">Inscrição concluída, {props.nome.split(" ")[0]}. Seu acesso já está liberado.</p>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">No Claude (conector MCP)</h2>
        <ol className="list-decimal pl-5 text-gray-300 flex flex-col gap-1.5">
          {passosClaude(props.urlMcp).map((p) => <li key={p}>{p}</li>)}
        </ol>
        <code className="block mt-3 rounded bg-black/35 px-3 py-2 text-sm text-white break-all">{props.urlMcp}</code>
      </section>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">Na API REST</h2>
        {chave ? (
          <>
            <p className="text-ouro text-sm mb-2">Copie sua chave agora: por segurança, ela não será mostrada de novo.</p>
            <code className="block rounded bg-black/35 px-3 py-2 text-sm text-white break-all">{chave}</code>
            <p className="text-gray-300 text-sm mt-3">Exemplo:</p>
            <code className="block rounded bg-black/35 px-3 py-2 text-xs text-white break-all">{exemploCurl(chave, props.urlDocs)}</code>
          </>
        ) : (
          <p className="text-gray-300 text-sm">Sua chave começa com <code className="text-white">{props.chavePrefixo ?? "ibi_"}…</code>. Se não a guardou, gere outra.</p>
        )}
        <p className="text-gray-300 text-sm mt-3">Documentação: <a className="text-ibi-blue underline" href={props.urlDocs}>{props.urlDocs}</a></p>
        {erro && <p className="text-vermelho text-sm mt-2">{erro}</p>}
        <button onClick={gerar} disabled={gerando} className={`${BOTAO} mt-4`}>{gerando ? "Gerando…" : "Gerar nova chave"}</button>
      </section>
      <a href="/sair" className="text-gray-400 text-sm underline self-start">Sair</a>
    </div>
  );
}
```

`app/(site)/inscricao/page.tsx`:
```tsx
// /inscricao — acesso gratuito aos dados do Observatório via IA (MCP) e API REST.
// Sem sessão: apresentação + "Entrar com Google". Com sessão: formulário ou boas-vindas.
import type { Metadata } from "next";
import { getSignInUrl, withAuth } from "@workos-inc/authkit-nextjs";
import BackLink from "@/components/BackLink";
import BemVindo from "@/components/inscricao/BemVindo";
import FormularioInscricao from "@/components/inscricao/FormularioInscricao";
import { situacao } from "@/lib/contas/api";
import { urlDocsApi, urlMcp } from "@/lib/contas/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Dados via IA — inscrição | Observatório IBI",
  description: "Acesso gratuito aos dados de portos, hidrovias, comércio exterior e aviação pelo Claude (MCP) e por API.",
};

export default async function Page() {
  const { user } = await withAuth();
  let corpo: React.ReactNode;
  if (!user) {
    corpo = (
      <div className="bg-azul-medio rounded-lg p-5 border border-white/10 flex flex-col gap-4">
        <p className="text-gray-300">Entre com sua conta Google para se inscrever. A inscrição é gratuita e o acesso é liberado na hora.</p>
        <a href={await getSignInUrl()} className="self-start rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5">Entrar com Google</a>
      </div>
    );
  } else {
    const s = await situacao(user.id);
    if (s.inscrito && s.bloqueado) {
      corpo = <p className="text-vermelho">Esta conta está bloqueada. Escreva para o contato indicado no termo de uso.</p>;
    } else if (s.inscrito) {
      corpo = <BemVindo nome={s.nome} urlMcp={urlMcp()} urlDocs={urlDocsApi()} chavePrefixo={s.chave_prefixo} />;
    } else {
      const nome = [user.firstName, user.lastName].filter(Boolean).join(" ");
      corpo = <FormularioInscricao nomeInicial={nome} email={user.email} urlMcp={urlMcp()} urlDocs={urlDocsApi()} />;
    }
  }
  return (
    <main className="max-w-screen-lg mx-auto px-4 py-10 flex flex-col gap-10">
      <header>
        <BackLink />
        <p className="text-verde text-[11px] font-bold uppercase tracking-widest mb-2">Dados via IA</p>
        <h1 className="text-white text-4xl font-extrabold leading-tight mb-3 max-w-3xl">Use os dados do Observatório direto no Claude</h1>
        <p className="text-gray-300 text-lg leading-relaxed">Portos, hidrovias, comércio exterior, fiscalização e aviação, com fonte citada, por conector MCP ou API REST.</p>
      </header>
      {corpo}
    </main>
  );
}
```

Confira a assinatura de `BackLink` (props obrigatórias?) em `components/BackLink.tsx` e ajuste a chamada.

Se `situacao()` lançar `ErroContas`, a página cai no erro padrão do Next. Aceitável na primeira versão: a porta continua fechada, e não aberta.

- [ ] **Step 4: Verificar**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tudo passa.

Com `.env.local` de teste e a API local do repositório MCP em `observar`, rode `npm run dev`. Use o browser do Claude Code para abrir `http://localhost:3001/inscricao` e percorrer os passos:
1. entrar;
2. enviar o formulário vazio: erros por campo;
3. enviar o formulário completo: boas-vindas com a chave;
4. recarregar: só o prefixo;
5. gerar nova chave.

- [ ] **Step 5: Commit**

```bash
git add "app/(site)/inscricao/page.tsx" components/inscricao lib/contas/instrucoes.ts __tests__/contas-instrucoes.test.ts
git commit -m "feat(inscricao): página de inscrição com formulário, boas-vindas e nova chave"
```

---

### Task 5: Termo de uso e aviso de privacidade (RASCUNHO — portão do Bruno)

**Files:**
- Create: `app/(site)/inscricao/termo/page.tsx`

**Interfaces:**
- Consumes: `termoVersao()`, `contatoPrivacidade()`.

- [ ] **Step 1: Implementar a página com o rascunho**

```tsx
// Termo de uso e aviso de privacidade da inscrição. RASCUNHO até aprovação expressa do Bruno;
// a versão em vigor vem de TERMO_VERSAO e é gravada em cada inscrição (contas.inscrito.termo_versao).
import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import { contatoPrivacidade, termoVersao } from "@/lib/contas/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Termo de uso e privacidade | Observatório IBI" };

export default function Termo() {
  const versao = termoVersao();
  const contato = contatoPrivacidade();
  const S = "text-gray-300 leading-relaxed";
  const H = "text-white text-xl font-bold mt-6 mb-2";
  return (
    <main className="max-w-screen-md mx-auto px-4 py-10">
      <BackLink />
      <h1 className="text-white text-3xl font-extrabold mb-2">Termo de uso e aviso de privacidade</h1>
      <p className="text-gray-400 text-sm mb-6">Versão {versao ?? "não publicada"} · Dados via IA do Observatório de Infraestrutura de Transportes (IBI)</p>

      <h2 className={H}>1. O serviço</h2>
      <p className={S}>O Observatório oferece gratuitamente acesso a dados públicos de transporte (ANTAQ, ONTL, Comex Stat, ANAC e outros) por um conector MCP e por uma API REST. Os dados vêm de fontes oficiais; cite a fonte original ao usá-los. O serviço é oferecido como está, sem garantia de disponibilidade ou de ausência de erros.</p>

      <h2 className={H}>2. Inscrição e acesso</h2>
      <p className={S}>O acesso exige inscrição com conta Google e o preenchimento de nome, instituição, cargo e finalidade de uso. A chave da API é pessoal e intransferível. É proibido revender ou repassar o acesso, contornar os limites de uso ou usar o serviço de forma que prejudique outros usuários. O IBI pode bloquear contas que descumpram este termo.</p>

      <h2 className={H}>3. Dados pessoais tratados</h2>
      <ul className={`${S} list-disc pl-5`}>
        <li>Da inscrição: nome, e-mail da conta Google, instituição, cargo, finalidade de uso, data da inscrição e versão do termo aceita.</li>
        <li>Do uso: a cada consulta, a ferramenta ou rota chamada, os parâmetros enviados, data e hora, tempo de resposta e resultado.</li>
      </ul>

      <h2 className={H}>4. Para que usamos</h2>
      <p className={S}>Para controlar o acesso, prevenir abuso, produzir estatísticas de uso, melhorar o serviço e, eventualmente, contatar você sobre ele. Bases legais (LGPD, art. 7º): execução deste termo (inciso V) e legítimo interesse do IBI na operação e segurança do serviço (inciso IX). Não vendemos nem cedemos seus dados.</p>

      <h2 className={H}>5. Com quem compartilhamos</h2>
      <p className={S}>Com os operadores estritamente necessários: o provedor de autenticação (WorkOS), o de envio de e-mail (Resend) e o de hospedagem. Todos atuam em nome do IBI.</p>

      <h2 className={H}>6. Por quanto tempo guardamos</h2>
      <p className={S}>O registro de uso é guardado por 12 meses e depois apagado. Os dados da inscrição ficam enquanto a inscrição estiver ativa.</p>

      <h2 className={H}>7. Seus direitos</h2>
      <p className={S}>Você pode pedir acesso, correção ou exclusão dos seus dados e o cancelamento da inscrição (LGPD, art. 18) pelo contato {contato ? <a className="text-ibi-blue underline" href={`mailto:${contato}`}>{contato}</a> : <strong className="text-vermelho">[contato a definir]</strong>}.</p>

      <h2 className={H}>8. Mudanças</h2>
      <p className={S}>Mudanças relevantes neste termo geram nova versão, e poderemos pedir um novo aceite.</p>
    </main>
  );
}
```

- [ ] **Step 2: Verificar**

Run: `npx tsc --noEmit && npm run build`
Expected: passa.

- [ ] **Step 3: PORTÃO**

**Parar e pedir ao Bruno** que aprove o texto e defina `CONTATO_PRIVACIDADE` e `TERMO_VERSAO`. Pergunte também se quer revisão jurídica. Nada deste texto entra no ar sem esse "ok".

- [ ] **Step 4: Commit**

```bash
git add "app/(site)/inscricao/termo/page.tsx"
git commit -m "feat(inscricao): termo de uso e aviso de privacidade (rascunho para aprovação)"
```

---

### Task 6: Painel `/painel-uso` (só admins)

**Files:**
- Create: `lib/contas/admins.ts`, `lib/contas/periodo.ts`
- Create: `app/(site)/painel-uso/page.tsx`, `components/inscricao/BotaoBloqueio.tsx`, `app/api/painel-uso/bloqueio/route.ts`
- Test: `__tests__/contas-painel.test.ts`

**Interfaces:**
- Consumes: `withAuth`, `relatorio`, `definirBloqueio`, `Relatorio`.
- Produces:
  - `ehAdmin(user: { email?: string | null; emailVerified?: boolean } | null | undefined, lista: string | undefined): boolean`
  - `periodoDaBusca(busca: { desde?: string; ate?: string }, hoje: Date): { desde: string; ate: string }` (padrão: últimos 30 dias; datas inválidas caem no padrão)
  - `POST /api/painel-uso/bloqueio` com corpo `{inscrito_id, bloquear, motivo}`

- [ ] **Step 1: Escrever o teste que falha**

`__tests__/contas-painel.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { ehAdmin } from "@/lib/contas/admins";
import { periodoDaBusca } from "@/lib/contas/periodo";

describe("ehAdmin", () => {
  const ok = (email: string) => ({ email, emailVerified: true });
  it("compara sem caixa e sem espaços", () => {
    expect(ehAdmin(ok("Bruno@Exemplo.org"), " bruno@exemplo.org , outro@x.org")).toBe(true);
  });
  it("lista vazia ou e-mail ausente nega", () => {
    expect(ehAdmin(ok("a@b.org"), "")).toBe(false);
    expect(ehAdmin(undefined, "a@b.org")).toBe(false);
  });
  it("e-mail NÃO verificado nega, mesmo na lista (auditoria A-05)", () => {
    expect(ehAdmin({ email: "a@b.org", emailVerified: false }, "a@b.org")).toBe(false);
    expect(ehAdmin({ email: "a@b.org" }, "a@b.org")).toBe(false);
  });
});

describe("periodoDaBusca", () => {
  const hoje = new Date("2026-09-28T12:00:00-03:00");
  it("padrão: últimos 30 dias até hoje", () => {
    expect(periodoDaBusca({}, hoje)).toEqual({ desde: "2026-08-30", ate: "2026-09-28" });
  });
  it("aceita datas válidas", () => {
    expect(periodoDaBusca({ desde: "2026-09-01", ate: "2026-09-10" }, hoje))
      .toEqual({ desde: "2026-09-01", ate: "2026-09-10" });
  });
  it("data inválida ou invertida cai no padrão", () => {
    expect(periodoDaBusca({ desde: "2026-13-01", ate: "x" }, hoje).ate).toBe("2026-09-28");
    expect(periodoDaBusca({ desde: "2026-09-10", ate: "2026-09-01" }, hoje).desde).toBe("2026-08-30");
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- contas-painel`
Expected: FAIL.

- [ ] **Step 3: Implementar**

`lib/contas/admins.ts`:
```ts
// Quem vê /painel-uso: e-mails em PAINEL_USO_ADMINS (vírgula). Lista vazia = ninguém.
// Só e-mail VERIFICADO pela WorkOS conta: se algum dia um método de login que aceita e-mail
// sem verificação for ligado no AuthKit, alguém se cadastraria com o e-mail de um admin e
// leria o relatório com o dado pessoal de todos (auditoria de segurança do login, A-05).
type UsuarioSessao = { email?: string | null; emailVerified?: boolean } | null | undefined;
export function ehAdmin(user: UsuarioSessao, lista: string | undefined): boolean {
  if (!user?.email || user.emailVerified !== true) return false;
  const admins = (lista ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(user.email.trim().toLowerCase());
}
```

`lib/contas/periodo.ts`:
```ts
// Período do painel a partir da URL. Dias de Brasília, como no relatório da API.
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PADRAO_DIAS = 30;

function diaBrasilia(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

function valida(s: string | undefined): s is string {
  if (!s || !ISO.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function periodoDaBusca(busca: { desde?: string; ate?: string }, hoje: Date) {
  const ate = diaBrasilia(hoje);
  const desde = diaBrasilia(new Date(hoje.getTime() - (PADRAO_DIAS - 1) * 86_400_000));
  if (valida(busca.desde) && valida(busca.ate) && busca.desde <= busca.ate)
    return { desde: busca.desde, ate: busca.ate };
  return { desde, ate };
}
```

`app/api/painel-uso/bloqueio/route.ts`:
```ts
// Bloquear/desbloquear um inscrito — só admin (PAINEL_USO_ADMINS).
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { definirBloqueio } from "@/lib/contas/api";
import { ehAdmin } from "@/lib/contas/admins";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { user } = await withAuth();
  if (!user || !ehAdmin(user, process.env.PAINEL_USO_ADMINS))
    return NextResponse.json({ ok: false }, { status: 404 });
  const corpo = await request.json().catch(() => null);
  const id = Number(corpo?.inscrito_id);
  if (!Number.isInteger(id) || typeof corpo?.bloquear !== "boolean")
    return NextResponse.json({ ok: false, erro: "Corpo inválido." }, { status: 400 });
  try {
    const r = await definirBloqueio(id, corpo.bloquear, String(corpo.motivo ?? ""));
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[painel-uso/bloqueio]", e);
    return NextResponse.json({ ok: false, erro: "Falhou; tente de novo." }, { status: 502 });
  }
}
```

`components/inscricao/BotaoBloqueio.tsx`:
```tsx
"use client";
import { useState } from "react";

export default function BotaoBloqueio(props: { inscritoId: number; bloqueado: boolean }) {
  const [bloqueado, setBloqueado] = useState(props.bloqueado);
  const [ocupado, setOcupado] = useState(false);
  async function alternar() {
    const motivo = bloqueado ? "" : prompt("Motivo do bloqueio:") ?? "";
    if (!bloqueado && !motivo) return;
    setOcupado(true);
    const j = await (await fetch("/api/painel-uso/bloqueio", { method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inscrito_id: props.inscritoId, bloquear: !bloqueado, motivo }) })).json();
    if (j.ok) setBloqueado(j.bloqueado); else alert(j.erro ?? "Falhou.");
    setOcupado(false);
  }
  return (
    <button onClick={alternar} disabled={ocupado}
      className={`rounded-full px-3 py-1 text-xs border ${bloqueado ? "border-verde text-verde" : "border-vermelho text-vermelho"} disabled:opacity-60`}>
      {bloqueado ? "Desbloquear" : "Bloquear"}
    </button>
  );
}
```

`app/(site)/painel-uso/page.tsx`:
```tsx
// /painel-uso — inscritos e perfil de uso da MCP/API. Só PAINEL_USO_ADMINS; os demais, 404.
// Os números vêm de /interno/relatorio, a MESMA fonte do resumo semanal por e-mail.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { withAuth } from "@workos-inc/authkit-nextjs";
import BotaoBloqueio from "@/components/inscricao/BotaoBloqueio";
import { relatorio } from "@/lib/contas/api";
import { ehAdmin } from "@/lib/contas/admins";
import { periodoDaBusca } from "@/lib/contas/periodo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel de uso | Observatório IBI", robots: { index: false, follow: false } };

const CARD = "bg-azul-medio rounded-lg p-5 border border-white/10";
const TH = "text-left text-gray-400 font-semibold py-2 pr-4";
const TD = "py-2 pr-4 text-gray-200 align-top";
const data = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";

export default async function PainelUso(props: { searchParams: Promise<{ desde?: string; ate?: string }> }) {
  const { user } = await withAuth({ ensureSignedIn: true });
  if (!ehAdmin(user, process.env.PAINEL_USO_ADMINS)) notFound();
  const { desde, ate } = periodoDaBusca(await props.searchParams, new Date());
  const r = await relatorio(desde, ate);
  const t = r.totais;
  const cartoes: [string, number][] = [
    ["Inscritos", t.inscritos], ["Novos no período", t.novos], ["Pessoas ativas", t.pessoas_ativas],
    ["Chamadas", t.chamadas], ["Chamadas com erro", t.chamadas_com_erro], ["Chamadas anônimas", t.chamadas_anonimas],
  ];
  return (
    <main className="max-w-screen-xl mx-auto px-4 py-10 flex flex-col gap-8">
      <header>
        <p className="text-verde text-[11px] font-bold uppercase tracking-widest mb-2">Dados via IA</p>
        <h1 className="text-white text-4xl font-extrabold leading-tight mb-3">Painel de uso</h1>
        <form className="flex flex-wrap items-end gap-3 text-sm text-gray-300">
          <label className="flex flex-col">Desde<input type="date" name="desde" defaultValue={desde} className="rounded bg-black/35 px-3 py-2 text-white" /></label>
          <label className="flex flex-col">Até<input type="date" name="ate" defaultValue={ate} className="rounded bg-black/35 px-3 py-2 text-white" /></label>
          <button className="rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-5 py-2 font-semibold text-white">Filtrar</button>
        </form>
      </header>
      <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cartoes.map(([rotulo, valor]) => (
          <div key={rotulo} className={CARD}><p className="text-gray-400 text-xs uppercase">{rotulo}</p><p className="text-white text-3xl font-extrabold">{valor.toLocaleString("pt-BR")}</p></div>
        ))}
      </section>
      <section className={`${CARD} overflow-x-auto`}>
        <h2 className="text-white text-xl font-bold mb-3">Inscritos e uso no período</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={TH}>Pessoa</th><th className={TH}>Instituição / cargo</th><th className={TH}>Finalidade</th><th className={TH}>Chamadas</th><th className={TH}>Dias ativos</th><th className={TH}>Mais usa</th><th className={TH}>Inscrição</th><th className={TH}>Último acesso</th><th className={TH}></th></tr></thead>
          <tbody>
            {r.por_inscrito.map((p) => (
              <tr key={p.inscrito_id} className="border-t border-white/10">
                <td className={TD}>{p.nome}<br /><span className="text-gray-400">{p.email}</span></td>
                <td className={TD}>{p.instituicao}<br /><span className="text-gray-400">{p.cargo}</span></td>
                <td className={`${TD} max-w-xs`}>{p.finalidade}</td>
                <td className={TD}>{p.chamadas.toLocaleString("pt-BR")}</td>
                <td className={TD}>{p.dias_ativos}</td>
                <td className={TD}>{p.recurso_principal ?? "—"}</td>
                <td className={TD}>{data(p.inscrito_em)}</td>
                <td className={TD}>{data(p.ultimo_acesso)}</td>
                <td className={TD}><BotaoBloqueio inscritoId={p.inscrito_id} bloqueado={p.bloqueado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid md:grid-cols-2 gap-6">
        <section className={CARD}>
          <h2 className="text-white text-xl font-bold mb-3">Recursos mais usados</h2>
          <table className="w-full text-sm"><tbody>
            {r.por_recurso.map((x) => (<tr key={`${x.canal}:${x.recurso}`} className="border-t border-white/10"><td className={TD}>{x.recurso} <span className="text-gray-400">({x.canal})</span></td><td className={TD}>{x.chamadas.toLocaleString("pt-BR")} chamadas</td><td className={TD}>{x.pessoas} pessoas</td></tr>))}
          </tbody></table>
        </section>
        <section className={CARD}>
          <h2 className="text-white text-xl font-bold mb-3">Por instituição</h2>
          <table className="w-full text-sm"><tbody>
            {r.por_instituicao.map((x) => (<tr key={x.instituicao} className="border-t border-white/10"><td className={TD}>{x.instituicao}</td><td className={TD}>{x.inscritos} inscritos</td><td className={TD}>{x.chamadas.toLocaleString("pt-BR")} chamadas</td></tr>))}
          </tbody></table>
        </section>
      </div>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">Inscritos que nunca usaram ({r.nunca_usaram.length})</h2>
        <ul className="text-sm text-gray-300 flex flex-col gap-1">
          {r.nunca_usaram.map((p) => <li key={p.inscrito_id}>{p.nome} — {p.instituicao} — {p.email} — inscrito em {data(p.inscrito_em)}</li>)}
        </ul>
      </section>
    </main>
  );
}
```

- [ ] **Step 4: Verificar**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tudo passa.

No `npm run dev`, com a API local em `observar`, faça duas verificações:
- com o seu e-mail em `PAINEL_USO_ADMINS`, a página mostra os números;
- com outro e-mail, 404.

- [ ] **Step 5: Commit**

```bash
git add lib/contas/admins.ts lib/contas/periodo.ts "app/(site)/painel-uso" app/api/painel-uso components/inscricao/BotaoBloqueio.tsx __tests__/contas-painel.test.ts
git commit -m "feat(painel-uso): relatório de inscritos e uso, só para admins, com bloqueio"
```

---

### Task 7: Menu, cabeçalhos de cache, runbook do site e PR

**Files:**
- Modify: `lib/navigation-copy.ts` (links do header, ~linha 30; coluna "Navegar" do footer, ~linhas 88–97)
- Modify: `next.config.ts` (array de `headers()`)
- Create: `docs/INSCRICAO.md`

- [ ] **Step 1: Menu**

Em `lib/navigation-copy.ts`, logo depois de `{ label: "Receber dados", href: "/#receber" },`, acrescentar:
```ts
      { label: "Dados via IA", href: "/inscricao" },
```
Na coluna "Navegar" do footer, acrescentar o mesmo item `{ label: "Dados via IA", href: "/inscricao" }`. Siga o formato dos itens vizinhos e confira as chaves do objeto.

- [ ] **Step 2: Cabeçalhos**

Em `next.config.ts`, no fim do array retornado por `headers()`, antes do `];`:
```ts
      // Páginas com sessão (inscrição e painel de uso) e o fluxo de login: nunca no cache
      // de borda do Railway — a resposta depende de QUEM está logado.
      {
        source: "/(inscricao|painel-uso|callback|entrar|sair)(.*)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
```

- [ ] **Step 3: `docs/INSCRICAO.md`**

```markdown
# Inscrição e painel de uso (Dados via IA)

Spec: docs/superpowers/specs/2026-09-28-login-e-inscricao-design.md. Plano da API/MCP e runbook de
produção: repositório MCP_DadosPublicosANTAQ, docs/contas-implantacao.md.

## Rotas
- /inscricao — apresentação, login Google (WorkOS), formulário, boas-vindas com link da MCP e chave.
- /inscricao/termo — termo de uso e privacidade (versão em TERMO_VERSAO).
- /painel-uso — só PAINEL_USO_ADMINS; relatório e bloqueio.
- /entrar, /callback, /sair — fluxo de login.

## Variáveis (Railway → hidrovia-dashboard → Variables)
WORKOS_CLIENT_ID, WORKOS_API_KEY, WORKOS_COOKIE_PASSWORD (32+), NEXT_PUBLIC_WORKOS_REDIRECT_URI
(https://dados.ibi-observatorio.org/callback), URL_PUBLICA_SITE (https://dados.ibi-observatorio.org),
CONTAS_API_URL (https://mcp.ibi-observatorio.org), CONTAS_SEGREDO_INTERNO (igual ao da API),
PAINEL_USO_ADMINS, URL_MCP_PUBLICA, TERMO_VERSAO, CONTATO_PRIVACIDADE.

## Dependência
O site NÃO guarda inscrição: tudo mora no Postgres da MCP (schema contas), via /interno/*.
Se a API estiver fora, /inscricao e /painel-uso falham fechadas (erro), nunca liberam acesso.
```

- [ ] **Step 4: Verificação final**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tudo passa.

- [ ] **Step 5: Commit, push e PR (sem merge)**

```bash
git add lib/navigation-copy.ts next.config.ts docs/INSCRICAO.md
git commit -m "feat(inscricao): link no menu, no-store nas páginas com sessão e runbook"
git push -u origin inscricao
```

Abrir PR para `main` com `gh pr create`, corpo em pt-BR, terminando com a linha de atribuição do Claude Code. **Não mergear**: o merge publica no Railway (deploy.yml) e depende de as variáveis estarem configuradas. A decisão é do Bruno, depois do passo 3 do runbook da MCP (modo `observar` no ar).

---

### Task 8: Botão na vitrine ibi-observatorio.org (outro repositório)

**Repositório:** `IBI-Observatorio/IBI-Observatorio` (Vite/React, app em `ibi-observatorio/`). Auto-deploy da `main`.

- [ ] **Step 1: Clone limpo fora do OneDrive**

A cópia do OneDrive está incompleta: faltam `src/main.jsx` e `src/App.jsx`.
```bash
gh repo clone IBI-Observatorio/IBI-Observatorio C:/Users/bruno/ibi-observatorio-work
cd C:/Users/bruno/ibi-observatorio-work && git checkout -b dados-via-ia
```

- [ ] **Step 2: Achar o lugar do botão**

Rode `grep -rn "dados.ibi-observatorio.org\|Receber dados\|href=" ibi-observatorio/src | head -40` para localizar os botões de chamada do topo da página (hero) e o menu.

- [ ] **Step 3: Acrescentar o link**

Ao lado do principal botão de chamada existente, e com a mesma classe dele, acrescentar um botão "Dados via IA" com `href="https://dados.ibi-observatorio.org/inscricao"`. Se o menu tiver lista de links, incluir lá também.

- [ ] **Step 4: Verificar**

Run: `cd ibi-observatorio && npm ci && npm run build`
Expected: build sem erro. Confira visualmente com `npx vite preview` no browser do Claude Code.

- [ ] **Step 5: Commit e PR (sem merge)**

```bash
git add -A ibi-observatorio/src
git commit -m "feat: botão Dados via IA apontando para a inscrição"
git push -u origin dados-via-ia
```

Abrir PR com `gh pr create`. **Não mergear**: o merge publica a vitrine. Só depois de o modo `exigir` estar no ar, com aprovação do Bruno.
