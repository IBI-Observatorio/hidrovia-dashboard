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