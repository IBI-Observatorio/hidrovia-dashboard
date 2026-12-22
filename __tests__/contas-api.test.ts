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
      nome: "N N", instituicao: "I I", cargo: "C C", finalidade: "F".repeat(10),
      aceita_novidades: true });
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body).aceita_novidades).toBe(true);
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
    await expect(situacao("u")).rejects.toMatchObject({ status: 503 });
    expect(fetchFalso).not.toHaveBeenCalled();
  });
  it("manda um sinal de prazo (AbortSignal) na chamada", async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify({ inscrito: false })));
    vi.stubGlobal("fetch", fetchFalso);
    await situacao("u");
    expect(fetchFalso.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
  it("rede fora ou prazo estourado (fetch rejeita): ErroContas 503, nunca TypeError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const e = await situacao("u").catch((x) => x);
    expect(e).toBeInstanceOf(ErroContas);
    expect(e.status).toBe(503);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("tempo", "TimeoutError")));
    await expect(situacao("u")).rejects.toMatchObject({ name: "ErroContas", status: 503 });
  });
  it("corpo que não é JSON: ErroContas 502, nunca SyntaxError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>oops</html>", { status: 200 })));
    const e = await situacao("u").catch((x) => x);
    expect(e).toBeInstanceOf(ErroContas);
    expect(e.status).toBe(502);
  });
});