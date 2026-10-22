import "server-only";
// Mapeia falhas da API de contas para a resposta ao navegador, sem vazar detalhe.
import { ErroContas } from "./api";

export function respostaDeErro(e: unknown): { status: number; erro: string } {
  if (e instanceof ErroContas && e.status === 503)
    return { status: 503, erro: "Inscrição temporariamente indisponível." };
  if (e instanceof ErroContas && e.status === 400)
    return { status: 400, erro: "Algum campo foi recusado. Confira e envie de novo." };
  if (e instanceof ErroContas && e.status === 404)
    return { status: 404, erro: "Não encontramos sua inscrição." };
  return { status: 502, erro: "Não foi possível concluir agora. Tente de novo em instantes." };
}