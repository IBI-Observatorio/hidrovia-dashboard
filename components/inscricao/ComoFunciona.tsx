// Os três passos do acesso, mostrados antes do login: inscrição aqui, conector no Claude,
// conexão com a mesma conta. Sem estado: componente de servidor.
import { passosInscricao } from "@/lib/contas/instrucoes";

export default function ComoFunciona({ urlMcp, acao }: { urlMcp: string; acao?: React.ReactNode }) {
  return (
    <section className="bg-azul-medio rounded-lg p-5 border border-white/10">
      <h2 className="text-white text-xl font-bold mb-4">Como funciona</h2>
      <ol className="flex flex-col gap-4">
        {passosInscricao(urlMcp).map((p, i) => (
          <li key={p.titulo} className="flex gap-3">
            <span className="flex-none w-7 h-7 rounded-full bg-gradient-to-r from-ibi-green to-ibi-blue text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
            <div className="text-gray-300">
              <p className="text-white font-semibold">{p.titulo}</p>
              <p>{p.texto}</p>
              {p.endereco && <code className="block mt-2 rounded bg-black/35 px-3 py-2 text-sm text-white break-all">{p.endereco}</code>}
              {i === 0 && acao && <div className="mt-3">{acao}</div>}
            </div>
          </li>
        ))}
      </ol>
      <p className="text-gray-400 text-sm mt-4">Prefere a API REST? A chave pessoal aparece no fim da inscrição.</p>
    </section>
  );
}
