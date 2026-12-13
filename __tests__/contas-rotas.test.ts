import { describe, expect, it } from "vitest";
import { respostaDeErro } from "@/lib/contas/respostas";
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