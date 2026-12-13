// /painel-uso — inscritos e perfil de uso da MCP/API. Só PAINEL_USO_ADMINS; os demais, 404.
// Os números vêm de /interno/relatorio, a MESMA fonte do resumo semanal por e-mail.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { withAuth } from "@workos-inc/authkit-nextjs";
import BotaoBloqueio from "@/components/inscricao/BotaoBloqueio";
import { relatorio } from "@/lib/contas/api";
import { ehAdmin } from "@/lib/contas/admins";
import { periodoDaBusca } from "@/lib/contas/periodo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel de uso | Observatório IBI", robots: { index: false, follow: false } };

const CARD = "bg-azul-medio rounded-lg p-5 border border-white/10";
const TH = "text-left text-gray-400 font-semibold py-2 pr-4";
const TD = "py-2 pr-4 text-gray-200 align-top";
const data = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";

export default async function PainelUso(props: { searchParams: Promise<{ desde?: string; ate?: string }> }) {
  const { user } = await withAuth({ ensureSignedIn: true });
  if (!ehAdmin(user, process.env.PAINEL_USO_ADMINS)) notFound();
  const { desde, ate } = periodoDaBusca(await props.searchParams, new Date());
  const r = await relatorio(desde, ate);
  const t = r.totais;
  const cartoes: [string, number][] = [
    ["Inscritos", t.inscritos], ["Novos no período", t.novos], ["Pessoas ativas", t.pessoas_ativas],
    ["Chamadas", t.chamadas], ["Chamadas com erro", t.chamadas_com_erro], ["Chamadas anônimas", t.chamadas_anonimas],
  ];
  return (
    <main className="max-w-screen-xl mx-auto px-4 py-10 flex flex-col gap-8">
      <header>
        <p className="text-verde text-[11px] font-bold uppercase tracking-widest mb-2">Dados via IA</p>
        <h1 className="text-white text-4xl font-extrabold leading-tight mb-3">Painel de uso</h1>
        <form className="flex flex-wrap items-end gap-3 text-sm text-gray-300">
          <label className="flex flex-col">Desde<input type="date" name="desde" defaultValue={desde} className="rounded bg-black/35 px-3 py-2 text-white" /></label>
          <label className="flex flex-col">Até<input type="date" name="ate" defaultValue={ate} className="rounded bg-black/35 px-3 py-2 text-white" /></label>
          <button className="rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue px-5 py-2 font-semibold text-white">Filtrar</button>
        </form>
      </header>
      <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cartoes.map(([rotulo, valor]) => (
          <div key={rotulo} className={CARD}><p className="text-gray-400 text-xs uppercase">{rotulo}</p><p className="text-white text-3xl font-extrabold">{valor.toLocaleString("pt-BR")}</p></div>
        ))}
      </section>
      <section className={`${CARD} overflow-x-auto`}>
        <h2 className="text-white text-xl font-bold mb-3">Inscritos e uso no período</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={TH}>Pessoa</th><th className={TH}>Instituição / cargo</th><th className={TH}>Finalidade</th><th className={TH}>Chamadas</th><th className={TH}>Dias ativos</th><th className={TH}>Mais usa</th><th className={TH}>Inscrição</th><th className={TH}>Último acesso</th><th className={TH}></th></tr></thead>
          <tbody>
            {r.por_inscrito.map((p) => (
              <tr key={p.inscrito_id} className="border-t border-white/10">
                <td className={TD}>{p.nome}<br /><span className="text-gray-400">{p.email}</span></td>
                <td className={TD}>{p.instituicao}<br /><span className="text-gray-400">{p.cargo}</span></td>
                <td className={`${TD} max-w-xs`}>{p.finalidade}</td>
                <td className={TD}>{p.chamadas.toLocaleString("pt-BR")}</td>
                <td className={TD}>{p.dias_ativos}</td>
                <td className={TD}>{p.recurso_principal ?? "—"}</td>
                <td className={TD}>{data(p.inscrito_em)}</td>
                <td className={TD}>{data(p.ultimo_acesso)}</td>
                <td className={TD}><BotaoBloqueio inscritoId={p.inscrito_id} bloqueado={p.bloqueado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid md:grid-cols-2 gap-6">
        <section className={CARD}>
          <h2 className="text-white text-xl font-bold mb-3">Recursos mais usados</h2>
          <table className="w-full text-sm"><tbody>
            {r.por_recurso.map((x) => (<tr key={`${x.canal}:${x.recurso}`} className="border-t border-white/10"><td className={TD}>{x.recurso} <span className="text-gray-400">({x.canal})</span></td><td className={TD}>{x.chamadas.toLocaleString("pt-BR")} chamadas</td><td className={TD}>{x.pessoas} pessoas</td></tr>))}
          </tbody></table>
        </section>
        <section className={CARD}>
          <h2 className="text-white text-xl font-bold mb-3">Por instituição</h2>
          <table className="w-full text-sm"><tbody>
            {r.por_instituicao.map((x) => (<tr key={x.instituicao} className="border-t border-white/10"><td className={TD}>{x.instituicao}</td><td className={TD}>{x.inscritos} inscritos</td><td className={TD}>{x.chamadas.toLocaleString("pt-BR")} chamadas</td></tr>))}
          </tbody></table>
        </section>
      </div>
      <section className={CARD}>
        <h2 className="text-white text-xl font-bold mb-3">Inscritos que nunca usaram ({r.nunca_usaram.length})</h2>
        <ul className="text-sm text-gray-300 flex flex-col gap-1">
          {r.nunca_usaram.map((p) => <li key={p.inscrito_id}>{p.nome} — {p.instituicao} — {p.email} — inscrito em {data(p.inscrito_em)}</li>)}
        </ul>
      </section>
    </main>
  );
}
