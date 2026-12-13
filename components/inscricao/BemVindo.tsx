"use client";
// Depois da inscrição: como conectar no Claude e como usar a API REST.
// A chave completa só aparece quando acabou de ser gerada (chaveNova); depois, só o prefixo.
import { useState } from "react";
import { exemploCurl, passosClaude } from "@/lib/contas/instrucoes";

const CARD = "bg-azul-medio rounded-lg p-5 border border-white/10";
const BOTAO = "rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60";

export default function BemVindo(props: {
  nome: string; urlMcp: string; urlDocs: string;
  chaveNova?: string | null; chavePrefixo?: string | null;
}) {
  const [chave, setChave] = useState<string | null>(props.chaveNova ?? null);
  const [erro, setErro] = useState("");
  const [gerando, setGerando] = useState(false);

  async function gerar() {
    if (!confirm("Gerar uma nova chave? A chave atual deixa de funcionar na hora.")) return;
    setGerando(true);
    setErro("");
    try {
      const j = await (await fetch("/api/inscricao/chave", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: "{}" })).json();
      if (j.ok) setChave(j.chave); else setErro(j.erro ?? "Não foi possível gerar.");
    } catch { setErro("Falha de conexão."); } finally { setGerando(false); }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-gray-300 text-lg">Inscrição concluída, {props.nome.split(" ")[0]}. Seu acesso já está liberado.</p>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">No Claude (conector MCP)</h2>
        <ol className="list-decimal pl-5 text-gray-300 flex flex-col gap-1.5">
          {passosClaude(props.urlMcp).map((p) => <li key={p}>{p}</li>)}
        </ol>
        <code className="block mt-3 rounded bg-black/35 px-3 py-2 text-sm text-white break-all">{props.urlMcp}</code>
      </section>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">Na API REST</h2>
        {chave ? (
          <>
            <p className="text-ouro text-sm mb-2">Copie sua chave agora: por segurança, ela não será mostrada de novo.</p>
            <code className="block rounded bg-black/35 px-3 py-2 text-sm text-white break-all">{chave}</code>
            <p className="text-gray-300 text-sm mt-3">Exemplo:</p>
            <code className="block rounded bg-black/35 px-3 py-2 text-xs text-white break-all">{exemploCurl(chave, props.urlDocs)}</code>
          </>
        ) : (
          <p className="text-gray-300 text-sm">Sua chave começa com <code className="text-white">{props.chavePrefixo ?? "ibi_"}…</code>. Se não a guardou, gere outra.</p>
        )}
        <p className="text-gray-300 text-sm mt-3">Documentação: <a className="text-ibi-blue underline" href={props.urlDocs}>{props.urlDocs}</a></p>
        {erro && <p className="text-vermelho text-sm mt-2">{erro}</p>}
        <button onClick={gerar} disabled={gerando} className={`${BOTAO} mt-4`}>{gerando ? "Gerando…" : "Gerar nova chave"}</button>
      </section>
      <a href="/sair" className="text-gray-400 text-sm underline self-start">Sair</a>
    </div>
  );
}
