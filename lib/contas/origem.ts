// Defesa contra CSRF nas rotas POST que usam o cookie de sessão (a WorkOS usa SameSite=Lax,
// mas não confiamos só nisso). Função pura: quem chama passa os cabeçalhos e a env.
//   - Origin precisa ser exatamente a origem de URL_PUBLICA_SITE;
//   - sem URL_PUBLICA_SITE (desenvolvimento), só http://localhost:* é aceito;
//   - nas rotas com corpo, Content-Type precisa ser application/json: um <form> de outro site
//     não consegue enviar esse tipo sem passar por preflight de CORS.
// Origin ausente ou "null" é recusado: o navegador sempre manda Origin em POST.
export function origemPermitida(
  origin: string | null | undefined,
  contentType: string | null | undefined,
  exigeJson: boolean,
  urlPublica: string | null | undefined,
): boolean {
  if (exigeJson && !/^application\/json(\s*;|\s*$)/i.test((contentType ?? "").trim())) return false;
  if (!origin) return false;
  let o: URL;
  try { o = new URL(origin); } catch { return false; }
  // Origin é só esquema://host[:porta]; qualquer outra coisa não é um Origin legítimo.
  if (o.origin === "null" || origin !== o.origin) return false;
  const publica = (urlPublica ?? "").trim();
  if (publica) {
    try { return o.origin === new URL(publica).origin; } catch { return false; }
  }
  return o.protocol === "http:" && o.hostname === "localhost";
}
