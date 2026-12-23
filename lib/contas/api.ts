import "server-only";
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
      chave_prefixo: string | null; aceita_novidades: boolean };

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

const TEMPO_LIMITE_MS = 10_000;

async function chamar<T>(caminho: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const base = process.env.CONTAS_API_URL;
  const segredo = process.env.CONTAS_SEGREDO_INTERNO;
  if (!base || !segredo) throw new ErroContas(503, "CONTAS_API_URL/CONTAS_SEGREDO_INTERNO ausentes.");
  let resp: Response;
  try {
    resp = await fetch(`${base.replace(/\/$/, "")}${caminho}`, {
      method: init.method ?? "GET",
      headers: { "X-Interno-Segredo": segredo, "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
  } catch {
    // Rede fora, DNS, recusa de conexão ou estouro do prazo: nunca vaza como TypeError.
    throw new ErroContas(503, "API de contas inalcançável ou lenta demais.");
  }
  if (!resp.ok) {
    const texto = await resp.text().catch(() => "");
    throw new ErroContas(resp.status, texto.slice(0, 500));
  }
  try {
    return (await resp.json()) as T;
  } catch (e) {
    // SyntaxError = a API respondeu algo que não é JSON; o resto é o prazo estourando no corpo.
    if (e instanceof SyntaxError) throw new ErroContas(502, "Resposta inválida da API de contas.");
    throw new ErroContas(503, "API de contas inalcançável ou lenta demais.");
  }
}

export const situacao = (id: string) =>
  chamar<Situacao>(`/interno/inscritos/por-workos/${encodeURIComponent(id)}`);

export const inscrever = (d: CamposInscricao & { workos_user_id: string; email: string; termo_versao: string;
                                                aceita_novidades?: boolean }) =>
  chamar<{ inscrito_id: number; novo: boolean; chave: string | null }>(
    "/interno/inscricao", { method: "POST", body: d });

export const responderNovidades = (token: string, receber: boolean) =>
  chamar<{ recebe: boolean }>("/interno/novidades", { method: "POST", body: { token, receber } });

export const novaChave = (id: string) =>
  chamar<{ chave: string; chave_prefixo: string }>(
    "/interno/chave", { method: "POST", body: { workos_user_id: id } });

export const relatorio = (desde: string, ate: string) =>
  chamar<Relatorio>(`/interno/relatorio?desde=${encodeURIComponent(desde)}&ate=${encodeURIComponent(ate)}`);

export const definirBloqueio = (inscritoId: number, bloquear: boolean, motivo: string) =>
  chamar<{ inscrito_id: number; bloqueado: boolean }>(
    `/interno/inscritos/${inscritoId}/bloqueio`, { method: "POST", body: { bloquear, motivo } });