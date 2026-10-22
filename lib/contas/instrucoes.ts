// Textos de instrução derivados das URLs configuradas: nada de endereço escrito à mão na página.
export function exemploCurl(chave: string, urlDocs: string): string {
  const origem = new URL(urlDocs).origin;
  return `curl -H "X-API-Key: ${chave}" ${origem}/v1/status`;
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
