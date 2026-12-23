"use client";
// Descadastra assim que a página abre: o clique no e-mail já é o pedido. A gravação vai por POST, e
// não no GET da página, para que uma prévia de link (que só faz GET) não descadastre ninguém.
import { useCallback, useEffect, useRef, useState } from "react";

type Estado = "gravando" | "saiu" | "voltou" | "erro";

export default function SairNovidades({ token }: { token: string }) {
  const [estado, setEstado] = useState<Estado>("gravando");
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState(false);
  const jaPediu = useRef(false);

  const responder = useCallback(async (receber: boolean) => {
    setPedido(receber);
    setEstado("gravando");
    try {
      const j = await (await fetch("/api/novidades/sair", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, receber }) })).json();
      if (j.ok) setEstado(j.recebe ? "voltou" : "saiu");
      else { setErro(j.erro ?? "Não foi possível gravar agora."); setEstado("erro"); }
    } catch { setErro("Falha de conexão."); setEstado("erro"); }
  }, [token]);

  useEffect(() => {
    if (jaPediu.current) return;      // o modo estrito do React roda o efeito duas vezes
    jaPediu.current = true;
    void responder(false);
  }, [responder]);

  const LINK = "mt-4 text-gray-300 text-sm underline";
  return (
    <section className="bg-azul-medio rounded-lg p-5 border border-white/10">
      <div role="status" className="text-gray-300">
        {estado === "gravando" && <p>Gravando…</p>}
        {estado === "saiu" && <>
          <p className="text-white font-bold">Pronto, você não vai mais receber nossas novidades.</p>
          <p className="mt-2 text-sm">Seu acesso aos dados continua igual.</p>
        </>}
        {estado === "voltou" && <p className="text-white font-bold">Pronto, você voltou a receber nossas novidades.</p>}
      </div>
      {estado === "erro" && <p role="alert" className="text-vermelho">{erro}</p>}
      {estado === "saiu" && <button onClick={() => responder(true)} className={LINK}>Foi engano? Voltar a receber</button>}
      {estado === "voltou" && <button onClick={() => responder(false)} className={LINK}>Parar de receber</button>}
      {estado === "erro" && <button onClick={() => responder(pedido)} className={LINK}>Tentar de novo</button>}
      <noscript><p className="text-gray-300">Ative o JavaScript para concluir o pedido.</p></noscript>
    </section>
  );
}
