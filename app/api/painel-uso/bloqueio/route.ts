// Bloquear/desbloquear um inscrito — só admin (PAINEL_USO_ADMINS).
import { withAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { definirBloqueio } from "@/lib/contas/api";
import { ehAdmin } from "@/lib/contas/admins";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const { user } = await withAuth();
  if (!user || !ehAdmin(user, process.env.PAINEL_USO_ADMINS))
    return NextResponse.json({ ok: false }, { status: 404, headers: SEM_CACHE });
  const corpo = await request.json().catch(() => null);
  const id = Number(corpo?.inscrito_id);
  if (!Number.isInteger(id) || typeof corpo?.bloquear !== "boolean")
    return NextResponse.json({ ok: false, erro: "Corpo inválido." }, { status: 400, headers: SEM_CACHE });
  try {
    const r = await definirBloqueio(id, corpo.bloquear, String(corpo.motivo ?? ""));
    return NextResponse.json({ ok: true, ...r }, { headers: SEM_CACHE });
  } catch (e) {
    console.error("[painel-uso/bloqueio]", e);
    return NextResponse.json({ ok: false, erro: "Falhou; tente de novo." }, { status: 502, headers: SEM_CACHE });
  }
}
