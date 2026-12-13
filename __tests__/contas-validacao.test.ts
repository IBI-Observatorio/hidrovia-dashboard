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