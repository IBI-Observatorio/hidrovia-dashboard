// /inscricao — acesso gratuito aos dados do Observatório via IA (MCP) e API REST.
// Sem sessão: apresentação + "Entrar com Google". Com sessão: formulário ou boas-vindas.
import type { Metadata } from "next";
import { withAuth } from "@workos-inc/authkit-nextjs";
import BackLink from "@/components/BackLink";
import BemVindo from "@/components/inscricao/BemVindo";
import ComoFunciona from "@/components/inscricao/ComoFunciona";
import FormularioInscricao from "@/components/inscricao/FormularioInscricao";
import Novidades from "@/components/inscricao/Novidades";
import NovoTermo from "@/components/inscricao/NovoTermo";
import { situacao } from "@/lib/contas/api";
import { termoVersao, urlDocsApi, urlMcp } from "@/lib/contas/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Dados via IA — inscrição | Observatório IBI",
  description: "Acesso gratuito aos dados de portos, hidrovias, comércio exterior e aviação pelo Claude (MCP) e por API.",
};

export default async function Page() {
  const { user } = await withAuth();
  let corpo: React.ReactNode;
  if (!user) {
    // /entrar (route handler) chama getSignInUrl(): ele grava o cookie PKCE, o que o
    // AuthKit 4.5 não permite durante a renderização de um Server Component.
    corpo = (
      <ComoFunciona urlMcp={urlMcp()} acao={
        <a href="/entrar" className="inline-block rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5">Entrar com Google</a>
      } />
    );
  } else if (user.emailVerified !== true) {
    // A rota /api/inscricao recusa e-mail não verificado (auditoria A-05); avisa antes do formulário.
    corpo = <p className="text-vermelho">Entre com uma conta Google de e-mail verificado para se inscrever. <a href="/sair" className="underline">Sair</a></p>;
  } else {
    const s = await situacao(user.id);
    if (s.inscrito && s.bloqueado) {
      corpo = <p className="text-vermelho">Esta conta está bloqueada. Escreva para o contato indicado no termo de uso.</p>;
    } else if (s.inscrito) {
      const termo = termoVersao();
      corpo = (
        <>
          <Novidades aceitaInicial={s.aceita_novidades === true} />
          {termo && s.termo_versao !== termo && <NovoTermo versao={termo} />}
          <BemVindo nome={s.nome} urlMcp={urlMcp()} urlDocs={urlDocsApi()} chavePrefixo={s.chave_prefixo} />
        </>
      );
    } else {
      const nome = [user.firstName, user.lastName].filter(Boolean).join(" ");
      corpo = <FormularioInscricao nomeInicial={nome} email={user.email} urlMcp={urlMcp()} urlDocs={urlDocsApi()} />;
    }
  }
  return (
    <main className="max-w-screen-lg mx-auto px-4 py-10 flex flex-col gap-10">
      <header>
        <BackLink />
        <p className="text-verde text-[11px] font-bold uppercase tracking-widest mb-2">Dados via IA</p>
        <h1 className="text-white text-4xl font-extrabold leading-tight mb-3 max-w-3xl">Use os dados do Observatório direto no Claude</h1>
        <p className="text-gray-300 text-lg leading-relaxed">Portos, hidrovias, comércio exterior, fiscalização e aviação, com fonte citada, por conector MCP ou API REST.</p>
      </header>
      {corpo}
    </main>
  );
}
