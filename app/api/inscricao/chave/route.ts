// Gera nova chave pessoal da API (a anterior deixa de valer). A chave volta UMA vez.
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { ErroContas, novaChave } from "@/lib/contas/api";
import { origemPermitida } from "@/lib/contas/origem";
import { respostaDeErro } from "@/lib/contas/respostas";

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
  try {
    const r = await novaChave(user.id);
    return NextResponse.json({ ok: true, ...r }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[inscricao/chave]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
  }
}