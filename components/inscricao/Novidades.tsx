"use client";
// Newsletter do Observatório e dicas de uso, para quem já é inscrito: aceitar ou parar de receber.
// É para cá que leva o "Sim, quero receber" do e-mail de agradecimento.
import { useState } from "react";

export default function Novidades({ aceitaInicial }: { aceitaInicial: boolean }) {
  const [aceita, setAceita] = useState(aceitaInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function responder(nova: boolean) {
    setEnviando(true);
    setErro("");
    try {
      const j = await (await fetch("/api/inscricao/novidades", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aceita: nova }) })).json();
      if (j.ok) setAceita(nova); else setErro(j.erro ?? "Não foi possível gravar sua resposta.");
    } catch { setErro("Falha de conexão."); } finally { setEnviando(false); }
  }

  return (
    <section className="bg-azul-medio rounded-lg p-5 border border-white/10">
      <h2 className="text-white text-xl font-bold mb-2">Novidades por e-mail</h2>
      <p role="status" className="text-gray-300 text-sm">{aceita
        ? "Você recebe por e-mail a newsletter do Observatório e dicas para uso do MCP."
        : "Quer receber por e-mail a newsletter do Observatório e dicas para uso do MCP? É opcional, e você pode parar quando quiser."}</p>
      {erro && <p role="alert" className="text-vermelho text-sm mt-2">{erro}</p>}
      {aceita ? (
        <button onClick={() => responder(false)} disabled={enviando} className="mt-3 text-gray-300 text-sm underline disabled:opacity-60">{enviando ? "Gravando…" : "Parar de receber"}</button>
      ) : (
        <button onClick={() => responder(true)} disabled={enviando} className="mt-4 rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60">{enviando ? "Gravando…" : "Sim, quero receber"}</button>
      )}
    </section>
  );
}
