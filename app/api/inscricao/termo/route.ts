// Aceite de nova versão do termo por quem já está inscrito.
// POST /api/inscricao/termo  body: { versao }: a versão que a pessoa viu na tela.
// Quem aceita é a SESSÃO. Os dados da inscrição são regravados como estão; muda só termo_versao.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, inscrever, situacao } from "@/lib/contas/api";
import { termoVersao } from "@/lib/contas/config";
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
  const termo = termoVersao();
  if (!termo) return falha(503, "Aceite temporariamente indisponível.");
  const corpo = await request.json().catch(() => null);
  if (corpo?.versao !== termo) return falha(409, "O termo mudou de novo. Recarregue a página e leia a versão atual.");
  try {
    const s = await situacao(user.id);
    if (!s.inscrito) return falha(404, "Não encontramos sua inscrição.");
    await inscrever({ nome: s.nome, instituicao: s.instituicao, cargo: s.cargo, finalidade: s.finalidade,
                      workos_user_id: user.id, email: user.email, termo_versao: termo });
    return NextResponse.json({ ok: true }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao/termo]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return falha(status, erro);
  }
}
