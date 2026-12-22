import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// As rotas importam o AuthKit; aqui ele e o cliente /interno são trocados por falsos.
// Nenhuma chamada real à WorkOS ou à API de contas.
vi.mock("@workos-inc/authkit-nextjs", () => ({ withAuth: vi.fn() }));
vi.mock("@/lib/contas/api", async (importar) => {
  const real = await importar<typeof import("@/lib/contas/api")>();
  return { ...real, inscrever: vi.fn(), situacao: vi.fn(), novaChave: vi.fn(), definirBloqueio: vi.fn() };
});

import { withAuth } from "@workos-inc/authkit-nextjs";
import { definirBloqueio, ErroContas, inscrever, novaChave, situacao } from "@/lib/contas/api";
import { POST as postInscricao } from "@/app/api/inscricao/route";
import { POST as postChave } from "@/app/api/inscricao/chave/route";
import { POST as postNovidades } from "@/app/api/inscricao/novidades/route";
import { POST as postTermo } from "@/app/api/inscricao/termo/route";
import { POST as postBloqueio } from "@/app/api/painel-uso/bloqueio/route";

const SITE = "https://dados.exemplo.org";
const mockWithAuth = vi.mocked(withAuth);
const mockInscrever = vi.mocked(inscrever);
const mockNovaChave = vi.mocked(novaChave);
const mockSituacao = vi.mocked(situacao);
const mockBloqueio = vi.mocked(definirBloqueio);

const usuario = (extra: Record<string, unknown> = {}) =>
  ({ user: { id: "user_sessao", email: "pessoa@exemplo.org", emailVerified: true, ...extra } }) as never;
const semUsuario = () => ({ user: null }) as never;

function req(corpo: unknown, h: Record<string, string> = {}, bruto = false) {
  return new Request(`${SITE}/api/x`, {
    method: "POST",
    headers: { origin: SITE, "content-type": "application/json", ...h },
    body: bruto ? (corpo as string) : JSON.stringify(corpo),
  });
}
const form = { nome: "Pessoa Teste", instituicao: "Instituto X", cargo: "Analista",
               finalidade: "Pesquisa sobre portos", aceite: true };

beforeEach(() => {
  vi.stubEnv("URL_PUBLICA_SITE", SITE);
  vi.stubEnv("TERMO_VERSAO", "2026-09-28");
  vi.stubEnv("PAINEL_USO_ADMINS", "admin@exemplo.org");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); vi.restoreAllMocks(); });

const semCache = (r: Response) => expect(r.headers.get("Cache-Control")).toBe("private, no-store");

describe("POST /api/inscricao", () => {
  it("401 sem sessão, sem chamar a API, com no-store", async () => {
    mockWithAuth.mockResolvedValue(semUsuario());
    const r = await postInscricao(req(form));
    expect(r.status).toBe(401);
    semCache(r);
    expect(mockInscrever).not.toHaveBeenCalled();
  });
  it("403 se o e-mail não foi verificado pela WorkOS", async () => {
    mockWithAuth.mockResolvedValue(usuario({ emailVerified: false }));
    const r = await postInscricao(req(form));
    expect(r.status).toBe(403);
    semCache(r);
    expect(mockInscrever).not.toHaveBeenCalled();
  });
  it("identidade vem da sessão, mesmo que o corpo traga workos_user_id e email", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    mockInscrever.mockResolvedValue({ inscrito_id: 1, novo: true, chave: "ibi_k" });
    const r = await postInscricao(req({ ...form, workos_user_id: "user_invasor", email: "invasor@mal.org" }));
    expect(r.status).toBe(200);
    semCache(r);
    expect(await r.json()).toEqual({ ok: true, novo: true, chave: "ibi_k" });
    const enviado = mockInscrever.mock.calls[0][0];
    expect(enviado.workos_user_id).toBe("user_sessao");
    expect(enviado.email).toBe("pessoa@exemplo.org");
    expect(enviado.termo_versao).toBe("2026-09-28");
    expect(JSON.stringify(enviado)).not.toContain("invasor");
  });
  it("newsletter é opcional: só true explícito vai como aceite", async () => {
    for (const [marcado, esperado] of [[undefined, false], [false, false], ["true", false], [true, true]]) {
      mockWithAuth.mockResolvedValue(usuario());
      mockInscrever.mockResolvedValue({ inscrito_id: 1, novo: true, chave: "ibi_k" });
      const r = await postInscricao(req({ ...form, aceita_novidades: marcado }));
      expect(r.status).toBe(200);
      expect(mockInscrever.mock.lastCall?.[0].aceita_novidades).toBe(esperado);
    }
  });
  it("400 com corpo inválido ou que não é JSON, com no-store", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    const a = await postInscricao(req({ ...form, nome: "" }));
    expect(a.status).toBe(400);
    semCache(a);
    const b = await postInscricao(req("{quebrado", {}, true));
    expect(b.status).toBe(400);
    expect(mockInscrever).not.toHaveBeenCalled();
  });
  it("503 se TERMO_VERSAO não está configurado (não inventa versão)", async () => {
    vi.stubEnv("TERMO_VERSAO", "");
    mockWithAuth.mockResolvedValue(usuario());
    const r = await postInscricao(req(form));
    expect(r.status).toBe(503);
    expect(mockInscrever).not.toHaveBeenCalled();
  });
  it("falha da API de contas vira erro genérico, sem vazar detalhe", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    mockInscrever.mockRejectedValue(new ErroContas(500, "stack secreto"));
    const r = await postInscricao(req(form));
    expect(r.status).toBe(502);
    semCache(r);
    expect(JSON.stringify(await r.json())).not.toContain("secreto");
  });
  it("CSRF: 403 com Origin de outro site, sem Origin ou sem JSON, antes de olhar a sessão", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    const casos: Request[] = [
      req(form, { origin: "https://evil.example" }),
      new Request(`${SITE}/api/x`, { method: "POST", headers: { "content-type": "application/json" },
                                      body: JSON.stringify(form) }),
      req(JSON.stringify(form), { "content-type": "text/plain" }, true),
    ];
    for (const c of casos) {
      const r = await postInscricao(c);
      expect(r.status).toBe(403);
      semCache(r);
    }
    expect(mockWithAuth).not.toHaveBeenCalled();
    expect(mockInscrever).not.toHaveBeenCalled();
  });
});

describe("POST /api/inscricao/termo", () => {
  const corpo = { versao: "2026-09-28" };
  const inscrito = { inscrito: true as const, inscrito_id: 1, email: "antigo@exemplo.org", nome: "Pessoa Teste",
                     instituicao: "Instituto X", cargo: "Analista", finalidade: "Pesquisa sobre portos",
                     termo_versao: "2026-01-01", bloqueado: false, chave_prefixo: "ibi_abc",
                     aceita_novidades: false };
  it("regrava a inscrição da sessão com a versão atual, sem tocar na opção da newsletter", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    mockSituacao.mockResolvedValue(inscrito);
    mockInscrever.mockResolvedValue({ inscrito_id: 1, novo: false, chave: null });
    const r = await postTermo(req({ ...corpo, workos_user_id: "user_invasor" }));
    expect(r.status).toBe(200);
    semCache(r);
    expect(mockSituacao).toHaveBeenCalledWith("user_sessao");
    expect(mockInscrever.mock.calls[0][0]).toEqual({ nome: "Pessoa Teste", instituicao: "Instituto X",
      cargo: "Analista", finalidade: "Pesquisa sobre portos", workos_user_id: "user_sessao",
      email: "pessoa@exemplo.org", termo_versao: "2026-09-28" });
  });
  it("não grava sem sessão, com e-mail não verificado, versão velha, origem errada ou sem inscrição", async () => {
    const casos = [
      { s: semUsuario(), r: req(corpo), status: 401 },
      { s: usuario({ emailVerified: false }), r: req(corpo), status: 403 },
      { s: usuario(), r: req({ versao: "2026-01-01" }), status: 409 },
      { s: usuario(), r: req("{quebrado", {}, true), status: 409 },
      { s: usuario(), r: req(corpo, { origin: "https://evil.example" }), status: 403 },
      { s: usuario(), r: req(corpo), status: 404 },
    ];
    mockSituacao.mockResolvedValue({ inscrito: false });
    for (const c of casos) {
      mockWithAuth.mockResolvedValue(c.s);
      const r = await postTermo(c.r);
      expect(r.status).toBe(c.status);
      semCache(r);
    }
    expect(mockInscrever).not.toHaveBeenCalled();
  });
});

describe("POST /api/inscricao/novidades", () => {
  const inscrito = { inscrito: true as const, inscrito_id: 1, email: "antigo@exemplo.org", nome: "Pessoa Teste",
                     instituicao: "Instituto X", cargo: "Analista", finalidade: "Pesquisa sobre portos",
                     termo_versao: "2026-01-01", bloqueado: false, chave_prefixo: "ibi_abc",
                     aceita_novidades: false };
  it("grava a resposta da sessão e mantém a versão do termo já aceita", async () => {
    for (const aceita of [true, false]) {
      mockWithAuth.mockResolvedValue(usuario());
      mockSituacao.mockResolvedValue(inscrito);
      mockInscrever.mockResolvedValue({ inscrito_id: 1, novo: false, chave: null });
      const r = await postNovidades(req({ aceita, workos_user_id: "user_invasor" }));
      expect(r.status).toBe(200);
      semCache(r);
      expect(mockInscrever.mock.lastCall?.[0]).toEqual({ nome: "Pessoa Teste", instituicao: "Instituto X",
        cargo: "Analista", finalidade: "Pesquisa sobre portos", workos_user_id: "user_sessao",
        email: "pessoa@exemplo.org", termo_versao: "2026-01-01", aceita_novidades: aceita });
    }
  });
  it("não grava sem sessão, e-mail não verificado, resposta inválida, origem errada ou sem inscrição", async () => {
    const casos = [
      { s: semUsuario(), r: req({ aceita: true }), status: 401 },
      { s: usuario({ emailVerified: false }), r: req({ aceita: true }), status: 403 },
      { s: usuario(), r: req({ aceita: "true" }), status: 400 },
      { s: usuario(), r: req("{quebrado", {}, true), status: 400 },
      { s: usuario(), r: req({ aceita: true }, { origin: "https://evil.example" }), status: 403 },
      { s: usuario(), r: req({ aceita: true }), status: 404 },
    ];
    mockSituacao.mockResolvedValue({ inscrito: false });
    for (const c of casos) {
      mockWithAuth.mockResolvedValue(c.s);
      const r = await postNovidades(c.r);
      expect(r.status).toBe(c.status);
      semCache(r);
    }
    expect(mockInscrever).not.toHaveBeenCalled();
  });
});

describe("POST /api/inscricao/chave", () => {
  it("401 sem sessão, com no-store", async () => {
    mockWithAuth.mockResolvedValue(semUsuario());
    const r = await postChave(req({}));
    expect(r.status).toBe(401);
    semCache(r);
    expect(mockNovaChave).not.toHaveBeenCalled();
  });
  it("gera a chave do usuário da sessão e responde com no-store", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    mockNovaChave.mockResolvedValue({ chave: "ibi_nova", chave_prefixo: "ibi_nov" });
    const r = await postChave(req({ workos_user_id: "user_invasor" }));
    expect(r.status).toBe(200);
    semCache(r);
    expect(await r.json()).toEqual({ ok: true, chave: "ibi_nova", chave_prefixo: "ibi_nov" });
    expect(mockNovaChave).toHaveBeenCalledWith("user_sessao");
  });
  it("404 da API vira 'Não encontramos sua inscrição.'", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    mockNovaChave.mockRejectedValue(new ErroContas(404, "x"));
    const r = await postChave(req({}));
    expect(r.status).toBe(404);
    expect((await r.json()).erro).toMatch(/^Não encontramos/);
  });
  it("CSRF: 403 com Origin errada ou Content-Type que não é JSON", async () => {
    mockWithAuth.mockResolvedValue(usuario());
    for (const c of [req({}, { origin: "https://evil.example" }),
                     req("", { "content-type": "application/x-www-form-urlencoded" }, true)]) {
      const r = await postChave(c);
      expect(r.status).toBe(403);
      semCache(r);
    }
    expect(mockNovaChave).not.toHaveBeenCalled();
  });
});

describe("POST /api/painel-uso/bloqueio", () => {
  const corpoOk = { inscrito_id: 7, bloquear: true, motivo: "abuso" };
  it("404 (sem revelar a rota) para quem não é admin, sem sessão ou com e-mail não verificado", async () => {
    for (const s of [semUsuario(), usuario({ email: "outro@exemplo.org" }),
                     usuario({ email: "admin@exemplo.org", emailVerified: false })]) {
      mockWithAuth.mockResolvedValue(s);
      const r = await postBloqueio(req(corpoOk));
      expect(r.status).toBe(404);
      semCache(r);
    }
    expect(mockBloqueio).not.toHaveBeenCalled();
  });
  it("400 com corpo inválido", async () => {
    mockWithAuth.mockResolvedValue(usuario({ email: "admin@exemplo.org" }));
    for (const c of [{ inscrito_id: "x", bloquear: true }, { inscrito_id: 1, bloquear: "sim" }, {}]) {
      const r = await postBloqueio(req(c));
      expect(r.status).toBe(400);
      semCache(r);
    }
    expect((await postBloqueio(req("nao-json", {}, true))).status).toBe(400);
    expect(mockBloqueio).not.toHaveBeenCalled();
  });
  it("admin bloqueia; motivo é cortado em 500 caracteres; resposta com no-store", async () => {
    mockWithAuth.mockResolvedValue(usuario({ email: "Admin@Exemplo.org" }));
    mockBloqueio.mockResolvedValue({ inscrito_id: 7, bloqueado: true });
    const r = await postBloqueio(req({ ...corpoOk, motivo: "m".repeat(900) }));
    expect(r.status).toBe(200);
    semCache(r);
    expect(await r.json()).toEqual({ ok: true, inscrito_id: 7, bloqueado: true });
    const [id, bloquear, motivo] = mockBloqueio.mock.calls[0];
    expect([id, bloquear, motivo.length]).toEqual([7, true, 500]);
  });
  it("erros da API passam por respostaDeErro (404 → 'Não encontramos…')", async () => {
    mockWithAuth.mockResolvedValue(usuario({ email: "admin@exemplo.org" }));
    mockBloqueio.mockRejectedValue(new ErroContas(404, "x"));
    const a = await postBloqueio(req(corpoOk));
    expect(a.status).toBe(404);
    expect((await a.json()).erro).toMatch(/^Não encontramos/);
    semCache(a);
    mockBloqueio.mockRejectedValue(new Error("detalhe interno"));
    const b = await postBloqueio(req(corpoOk));
    expect(b.status).toBe(502);
    expect(JSON.stringify(await b.json())).not.toContain("interno");
  });
  it("CSRF: 403 com Origin errada ou sem JSON, mesmo para admin", async () => {
    mockWithAuth.mockResolvedValue(usuario({ email: "admin@exemplo.org" }));
    for (const c of [req(corpoOk, { origin: "https://evil.example" }),
                     req(JSON.stringify(corpoOk), { "content-type": "text/plain" }, true)]) {
      const r = await postBloqueio(c);
      expect(r.status).toBe(403);
      semCache(r);
    }
    expect(mockBloqueio).not.toHaveBeenCalled();
  });
});
