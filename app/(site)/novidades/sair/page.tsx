// /novidades/sair?t=<token> — destino do "Clique aqui" dos e-mails de novidades. Sem login.
// Fica fora de /inscricao de propósito: lá o proxy cuida da sessão, e aqui não há sessão.
import type { Metadata } from "next";
import SairNovidades from "@/components/novidades/SairNovidades";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Novidades por e-mail | Observatório IBI",
  robots: { index: false, follow: false },
  referrer: "no-referrer",        // o token do link não vai para outro site
};

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string | string[] }> }) {
  const { t } = await searchParams;
  return (
    <main className="max-w-screen-md mx-auto px-4 py-16">
      <h1 className="text-white text-3xl font-extrabold mb-6">Novidades por e-mail</h1>
      <SairNovidades token={typeof t === "string" ? t : ""} />
    </main>
  );
}
