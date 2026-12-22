"use client";
// Aviso a quem se inscreveu com uma versão anterior do termo. Aceitar é opcional: sem o aceite, o
// texto das buscas continua fora do registro de uso (a API decide pela versão gravada na conta).
import { useState } from "react";

export default function NovoTermo({ versao }: { versao: string }) {
  const [estado, setEstado] = useState<"aberto" | "enviando" | "aceito">("aberto");
  const [erro, setErro] = useState("");

  async function aceitar() {
    setEstado("enviando");
    setErro("");
    try {
      const j = await (await fetch("/api/inscricao/termo", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ versao }) })).json();
      if (j.ok) { setEstado("aceito"); return; }
      setErro(j.erro ?? "Não foi possível registrar o aceite.");
    } catch { setErro("Falha de conexão."); }
    setEstado("aberto");
  }

  if (estado === "aceito")
    return <p role="status" className="text-verde text-sm">Obrigado. Seu aceite da nova versão do termo foi registrado.</p>;
  return (
    <section className="bg-azul-medio rounded-lg p-5 border border-ibi-blue/60">
      <h2 className="text-white text-xl font-bold mb-2">O termo de uso mudou</h2>
      <p className="text-gray-300 text-sm">Com o seu aceite, passamos a guardar também o texto das suas buscas, para melhorar o serviço. CPF, e-mail, telefone, CEP e endereço continuam omitidos. Se você não aceitar, seu acesso continua igual e o texto não é guardado.</p>
      {erro && <p role="alert" className="text-vermelho text-sm mt-2">{erro}</p>}
      <div className="flex flex-wrap items-center gap-4 mt-4">
        <button onClick={aceitar} disabled={estado === "enviando"} className="rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60">{estado === "enviando" ? "Registrando…" : "Li e aceito o novo termo"}</button>
        <a href="/inscricao/termo" target="_blank" rel="noopener" className="text-ibi-blue underline text-sm">Ler o termo</a>
      </div>
    </section>
  );
}
