// Textos de instrução derivados das URLs configuradas: nada de endereço escrito à mão na página.
// O exemplo usa /v1/paineis porque exige a chave: um curl que funcionasse sem ela não provaria nada.
export function exemploCurl(chave: string, urlDocs: string): string {
  const origem = new URL(urlDocs).origin;
  return `curl -H "X-API-Key: ${chave}" ${origem}/v1/paineis`;
}

export function passosClaude(urlMcp: string): string[] {
  return [
    "No claude.ai (ou no Claude Desktop), abra Configurações → Conectores.",
    "Clique em “Adicionar conector personalizado”.",
    `Cole o endereço ${urlMcp} e confirme.`,
    "Clique em “Conectar” e entre com a MESMA conta Google usada nesta inscrição.",
    "Pronto: peça ao Claude dados de portos, hidrovias, comércio exterior ou aviação.",
  ];
}

// Os três passos mostrados ANTES do login, para quem chega saber que são duas etapas:
// inscrever-se aqui e depois ligar o conector no Claude.
export type Passo = { titulo: string; texto: string; endereco?: string };

export function passosInscricao(urlMcp: string): Passo[] {
  return [
    { titulo: "Inscreva-se aqui",
      texto: "Entre com sua conta Google e preencha nome, instituição, cargo e para que vai usar os dados. É gratuito e o acesso é liberado na hora." },
    { titulo: "Adicione o conector no Claude",
      texto: "No claude.ai ou no Claude Desktop, abra Configurações → Conectores → Adicionar conector personalizado e cole o endereço:",
      endereco: urlMcp },
    { titulo: "Conecte com a mesma conta",
      texto: "Clique em Conectar e entre com a mesma conta Google da inscrição. Pronto: peça ao Claude dados de portos, hidrovias, comércio exterior ou aviação." },
  ];
}
