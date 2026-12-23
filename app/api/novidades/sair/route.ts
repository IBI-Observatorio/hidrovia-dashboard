// Link de saída dos e-mails de novidades, sem login: quem identifica a pessoa é o token do link.
// POST /api/novidades/sair  body: { token: string, receber: boolean }
import { NextResponse } from "next/server";
import { ErroContas, responderNovidades } from "@/lib/contas/api";
import { tokenValido } from "@/lib/contas/link-novidades";
import { origemPermitida } from "@/lib/contas/origem";

export const dynamic = "force-dynamic";
const SEM_CACHE = { "Cache-Control": "private, no-store" };
const falha = (status: number, erro: string) =>
  NextResponse.json({ ok: false, erro }, { status, headers: SEM_CACHE });
const LINK_INVALIDO = "Este link não é válido. Abra de novo o link do e-mail que você recebeu.";

export async function POST(request: Request) {
  if (!origemPermitida(request.headers.get("origin"), request.headers.get("content-type"), true,
                       process.env.URL_PUBLICA_SITE)) return falha(403, "Origem não permitida.");
  const corpo = await request.json().catch(() => null);
  if (typeof corpo?.receber !== "boolean") return falha(400, "Resposta inválida.");
  if (!tokenValido(corpo.token)) return falha(404, LINK_INVALIDO);
  try {
    const { recebe } = await responderNovidades(corpo.token, corpo.receber);
    return NextResponse.json({ ok: true, recebe }, { headers: SEM_CACHE });
  } catch (e) {
    if (e instanceof ErroContas && e.status === 404) return falha(404, LINK_INVALIDO);
    console.error("[novidades/sair]", e instanceof ErroContas ? e.status : e);
    return falha(503, "Não foi possível gravar agora. Tente de novo em instantes.");
  }
}
