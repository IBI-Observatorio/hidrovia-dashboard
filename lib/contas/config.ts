// Configuração pública das páginas de inscrição. Ausência de TERMO_VERSAO ou de
// CONTATO_PRIVACIDADE NÃO ganha valor inventado: a inscrição recusa e o termo avisa.
const limpo = (v: string | undefined) => (v ?? "").trim() || null;

export const urlMcp = () => limpo(process.env.URL_MCP_PUBLICA) ?? "https://mcp.ibi-observatorio.org/mcp";
export const termoVersao = () => limpo(process.env.TERMO_VERSAO);
export const contatoPrivacidade = () => limpo(process.env.CONTATO_PRIVACIDADE);
export const urlDocsApi = () => `${new URL(urlMcp()).origin}/docs`;
