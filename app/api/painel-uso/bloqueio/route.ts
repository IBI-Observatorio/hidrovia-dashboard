// Bloquear/desbloquear um inscrito — só admin (PAINEL_USO_ADMINS).
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { definirBloqueio, ErroContas } from "@/lib/contas/api";
import { ehAdmin } from "@/lib/contas/admins";
import { origemPermitida } from "@/lib/contas/origem";
import { respostaDeErro } from "@/lib/contas/respostas";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };
const MOTIVO_MAX = 500;

export async function POST(request: Request) {
  if (!origemPermitida(request.headers.get("origin"), request.headers.get("content-type"), true,
                       process.env.URL_PUBLICA_SITE))
    return NextResponse.json({ ok: false, erro: "Origem não permitida." },
                             { status: 403, headers: SEM_CACHE });
  const { user } = await withAuth();
  if (!user || !ehAdmin(user, process.env.PAINEL_USO_ADMINS))
    return NextResponse.json({ ok: false }, { status: 404, headers: SEM_CACHE });
  const corpo = await request.json().catch(() => null);
  const id = Number(corpo?.inscrito_id);
  if (!Number.isInteger(id) || typeof corpo?.bloquear !== "boolean")
    return NextResponse.json({ ok: false, erro: "Corpo inválido." }, { status: 400, headers: SEM_CACHE });
  const motivo = String(corpo.motivo ?? "").slice(0, MOTIVO_MAX);
  try {
    const r = await definirBloqueio(id, corpo.bloquear, motivo);
    return NextResponse.json({ ok: true, ...r }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[painel-uso/bloqueio]", e instanceof ErroContas ? e.status : e);
    const { status, erro } = respostaDeErro(e);
    return NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
  }
}
