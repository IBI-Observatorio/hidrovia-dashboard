// Inscrição na MCP/API do Observatório (spec 2026-09-28-login-e-inscricao).
// POST /api/inscricao  body: { nome, instituicao, cargo, finalidade, aceite, aceita_novidades }
// Quem inscreve é a SESSÃO (withAuth): workos_user_id e email nunca vêm do navegador.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, inscrever } from "@/lib/contas/api";
import { respostaDeErro } from "@/lib/contas/respostas";
import { termoVersao } from "@/lib/contas/config";
import { origemPermitida } from "@/lib/contas/origem";
import { validarInscricao } from "@/lib/contas/validacao";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!origemPermitida(request.headers.get("origin"), request.headers.get("content-type"), true,
                       process.env.URL_PUBLICA_SITE))
    return NextResponse.json({ ok: false, erro: "Origem não permitida." },
                             { status: 403, headers: SEM_CACHE });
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
                                termo_versao: termo,
                                // Consentimento: só true explícito vale (opcional, não bloqueia a inscrição).
                                aceita_novidades: corpo.aceita_novidades === true });
    return NextResponse.json({ ok: true, novo: r.novo, chave: r.chave }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
  }
}