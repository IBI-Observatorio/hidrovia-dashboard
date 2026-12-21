"use client";
// Formulário de inscrição: quatro campos obrigatórios + aceite do termo + opção (desligada por
// padrão: é consentimento) de receber a newsletter e as dicas de uso.
// Envia a /api/inscricao; a chave da API volta UMA vez e é mostrada no BemVindo.
import { useState } from "react";
import { LIMITES, validarInscricao, type CamposInscricao } from "@/lib/contas/validacao";
import BemVindo from "./BemVindo";

type Erros = Partial<Record<keyof CamposInscricao | "aceite", string>>;
const ROTULOS: Record<keyof CamposInscricao, string> = {
  nome: "Nome completo", instituicao: "Instituição", cargo: "Cargo",
  finalidade: "Para que você vai usar os dados?",
};
const INPUT = "w-full rounded-full border bg-black/35 px-5 py-3.5 text-sm text-white outline-none";

export default function FormularioInscricao(props: {
  nomeInicial: string; email: string; urlMcp: string; urlDocs: string;
}) {
  const [campos, setCampos] = useState<CamposInscricao>(
    { nome: props.nomeInicial, instituicao: "", cargo: "", finalidade: "" });
  const [aceite, setAceite] = useState(false);
  const [novidades, setNovidades] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState<{ chave: string | null } | null>(null);

  if (pronto) return <BemVindo nome={campos.nome} urlMcp={props.urlMcp} urlDocs={props.urlDocs}
                               chaveNova={pronto.chave} />;

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    const v = validarInscricao({ ...campos, aceite });
    if (!v.ok) { setErros(v.erros); return; }
    setErros({});
    setEnviando(true);
    try {
      const r = await fetch("/api/inscricao", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v.dados, aceite, aceita_novidades: novidades }) });
      const j = await r.json();
      if (j.ok) setPronto({ chave: j.chave });
      else if (j.erros) setErros(j.erros);
      else setErroGeral(j.erro ?? "Não foi possível concluir.");
    } catch {
      setErroGeral("Falha de conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="bg-azul-medio rounded-lg p-5 border border-white/10 flex flex-col gap-4" noValidate>
      <p className="text-gray-300 text-sm">Inscrição com a conta <strong className="text-white">{props.email}</strong>.</p>
      {(Object.keys(ROTULOS) as (keyof CamposInscricao)[]).map((campo) => {
        const [, max] = LIMITES[campo];
        const borda = erros[campo] ? "border-vermelho" : "border-white/15 focus:border-ibi-blue";
        return (
          <label key={campo} className="flex flex-col gap-1.5 text-sm text-white">
            {ROTULOS[campo]}
            {campo === "finalidade" ? (
              <textarea className={`${INPUT} rounded-2xl min-h-28 ${borda}`} maxLength={max}
                value={campos[campo]} onChange={(e) => setCampos({ ...campos, [campo]: e.target.value })} />
            ) : (
              <input className={`${INPUT} ${borda}`} maxLength={max} value={campos[campo]}
                onChange={(e) => setCampos({ ...campos, [campo]: e.target.value })} />
            )}
            {erros[campo] && <span className="text-vermelho text-xs">{erros[campo]}</span>}
          </label>
        );
      })}
      <label className="flex items-center gap-3 text-sm text-gray-300 cursor-pointer">
        <input type="checkbox" role="switch" checked={novidades} onChange={(e) => setNovidades(e.target.checked)} className="peer sr-only" />
        <span aria-hidden="true" className="relative flex-none h-6 w-11 rounded-full bg-white/20 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-ibi-green peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ibi-blue" />
        <span>Quero receber por e-mail a newsletter do Observatório e dicas para uso do MCP (opcional).</span>
      </label>
      <label className="flex items-start gap-2 text-sm text-gray-300">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" />
        <span>Li e aceito o <a href="/inscricao/termo" target="_blank" className="text-ibi-blue underline">termo de uso e aviso de privacidade</a>.</span>
      </label>
      {erros.aceite && <span className="text-vermelho text-xs">{erros.aceite}</span>}
      {erroGeral && <p className="text-vermelho text-sm">{erroGeral}</p>}
      <button type="submit" disabled={enviando}
        className="self-start rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-6 py-3.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-60">
        {enviando ? "Enviando…" : "Concluir inscrição"}
      </button>
    </form>
  );
}
