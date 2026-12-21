// Termo de uso e aviso de privacidade da inscrição. Texto APROVADO pelo Bruno em 23/10/2026 como
// versão 2026-10-23. Mudar o texto exige nova aprovação e nova TERMO_VERSAO. A versão em vigor vem
// de TERMO_VERSAO e é gravada em cada inscrição (contas.inscrito.termo_versao).
import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import { contatoPrivacidade, termoVersao } from "@/lib/contas/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Termo de uso e privacidade | Observatório IBI" };

export default function Termo() {
  const versao = termoVersao();
  const contato = contatoPrivacidade();
  const S = "text-gray-300 leading-relaxed";
  const H = "text-white text-xl font-bold mt-6 mb-2";
  return (
    <main className="max-w-screen-md mx-auto px-4 py-10">
      <BackLink />
      <h1 className="text-white text-3xl font-extrabold mb-2">Termo de uso e aviso de privacidade</h1>
      <p className="text-gray-400 text-sm mb-6">Versão {versao ?? "não publicada"} · Dados via IA do Observatório de Infraestrutura de Transportes (IBI)</p>

      <h2 className={H}>1. O serviço</h2>
      <p className={S}>O Observatório oferece gratuitamente acesso a dados públicos de transporte (ANTAQ, ONTL, Comex Stat, ANAC e outros) por um conector MCP e por uma API REST. Os dados vêm de fontes oficiais; cite a fonte original ao usá-los. O serviço é oferecido como está, sem garantia de disponibilidade ou de ausência de erros.</p>

      <h2 className={H}>2. Inscrição e acesso</h2>
      <p className={S}>O acesso exige inscrição com conta Google e o preenchimento de nome, instituição, cargo e finalidade de uso. A chave da API é pessoal e intransferível. É proibido revender ou repassar o acesso, contornar os limites de uso ou usar o serviço de forma que prejudique outros usuários. O IBI pode bloquear contas que descumpram este termo.</p>

      <h2 className={H}>3. Dados pessoais tratados</h2>
      <ul className={`${S} list-disc pl-5`}>
        <li>Da inscrição: nome, e-mail da conta Google, instituição, cargo, finalidade de uso, data da inscrição, versão do termo aceita e, se você marcar essa opção, a data em que aceitou receber a newsletter e as dicas de uso.</li>
        <li>Do uso: a cada consulta, a ferramenta ou rota chamada, os parâmetros da consulta (sem os textos livres, como nomes pesquisados, e com CPF, e-mail, telefone, CEP e endereço omitidos), data e hora, tempo de resposta e resultado.</li>
        <li>Uso sem inscrição: no período anterior à inscrição obrigatória, o uso anônimo é registrado com um código derivado da rede de origem, sem guardar o endereço IP.</li>
      </ul>

      <h2 className={H}>4. Para que usamos</h2>
      <p className={S}>Para controlar o acesso, prevenir abuso, produzir estatísticas de uso, melhorar o serviço e, eventualmente, contatar você sobre ele. Bases legais (LGPD, art. 7º): execução deste termo (inciso V) e legítimo interesse do IBI na operação e segurança do serviço (inciso IX). Não vendemos nem cedemos seus dados.</p>
      <p className={`${S} mt-3`}>Se você marcar a opção na inscrição, também enviaremos por e-mail a newsletter do Observatório e dicas para uso do MCP. Essa opção é livre e depende só do seu consentimento (LGPD, art. 7º, inciso I): você pode retirá-lo quando quiser pelo contato da seção 7, sem perder o acesso aos dados.</p>

      <h2 className={H}>5. Com quem compartilhamos</h2>
      <p className={S}>Com os operadores estritamente necessários: o provedor de autenticação (WorkOS), o de envio de e-mail (Resend), usado para relatórios internos da equipe do IBI e, para quem aceitou, para a newsletter e as dicas de uso, e o de hospedagem. Todos atuam em nome do IBI.</p>

      <h2 className={H}>6. Por quanto tempo guardamos</h2>
      <p className={S}>O registro de uso é guardado por 12 meses e depois apagado. Os dados da inscrição ficam enquanto a inscrição estiver ativa.</p>

      <h2 className={H}>7. Seus direitos</h2>
      <p className={S}>Você pode pedir acesso, correção ou exclusão dos seus dados e o cancelamento da inscrição (LGPD, art. 18) pelo contato {contato ? <a className="text-ibi-blue underline" href={`mailto:${contato}`}>{contato}</a> : <strong className="text-vermelho">[contato a definir]</strong>}.</p>

      <h2 className={H}>8. Mudanças</h2>
      <p className={S}>Mudanças relevantes neste termo geram nova versão, e poderemos pedir um novo aceite.</p>
    </main>
  );
}
