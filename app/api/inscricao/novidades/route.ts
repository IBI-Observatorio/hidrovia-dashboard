// Quem já é inscrito liga ou desliga a newsletter e as dicas de uso.
// POST /api/inscricao/novidades  body: { aceita: boolean }
// Quem decide é a SESSÃO. Os demais dados são regravados como estão, inclusive a versão do termo
// que a pessoa aceitou: responder à newsletter não aceita termo novo.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, inscrever, situacao } from "@/lib/contas/api";
import { origemPermitida } from "@/lib/contas/origem";
import { respostaDeErro } from "@/lib/contas/respostas";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };
const falha = (status: number, erro: string) =>
  NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });

export async function POST(request: Request) {
  if (!origemPermitida(request.headers.get("origin"), request.headers.get("content-type"), true,
                       process.env.URL_PUBLICA_SITE)) return falha(403, "Origem não permitida.");
  const { user } = await withAuth();
  if (!user) return falha(401, "Sessão expirada. Entre de novo.");
  if (user.emailVerified !== true) return falha(403, "Entre com uma conta Google de e-mail verificado.");
  const corpo = await request.json().catch(() => null);
  if (typeof corpo?.aceita !== "boolean") return falha(400, "Resposta inválida.");
  try {
    const s = await situacao(user.id);
    if (!s.inscrito) return falha(404, "Não encontramos sua inscrição.");
    await inscrever({ nome: s.nome, instituicao: s.instituicao, cargo: s.cargo, finalidade: s.finalidade,
                      workos_user_id: user.id, email: user.email, termo_versao: s.termo_versao,
                      aceita_novidades: corpo.aceita });
    return NextResponse.json({ ok: true, aceita: corpo.aceita }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao/novidades]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return falha(status, erro);
  }
}
