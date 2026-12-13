"use client";
// Bloqueia/desbloqueia um inscrito pelo painel de uso (POST /api/painel-uso/bloqueio).
import { useState } from "react";

export default function BotaoBloqueio(props: { inscritoId: number; bloqueado: boolean }) {
  const [bloqueado, setBloqueado] = useState(props.bloqueado);
  const [ocupado, setOcupado] = useState(false);
  async function alternar() {
    const motivo = bloqueado ? "" : prompt("Motivo do bloqueio:") ?? "";
    if (!bloqueado && !motivo) return;
    setOcupado(true);
    try {
      const j = await (await fetch("/api/painel-uso/bloqueio", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inscrito_id: props.inscritoId, bloquear: !bloqueado, motivo }) })).json();
      if (j.ok) setBloqueado(j.bloqueado); else alert(j.erro ?? "Falhou.");
    } catch {
      alert("Falha de conexão.");
    } finally {
      setOcupado(false);
    }
  }
  return (
    <button onClick={alternar} disabled={ocupado}
      className={`rounded-full px-3 py-1 text-xs border ${bloqueado ? "border-verde text-verde" : "border-vermelho text-vermelho"} disabled:opacity-60`}>
      {bloqueado ? "Desbloquear" : "Bloquear"}
    </button>
  );
}
