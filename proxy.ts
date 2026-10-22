// Sessão do AuthKit (WorkOS) só nas rotas que precisam dela: inscrição, painel de uso e o
// próprio fluxo de login. O resto do site segue sem proxy, como antes.
// Next 16: o README do pacote instalado manda usar `authkitProxy` (authkitMiddleware é alias).
import { authkitProxy } from "@workos-inc/authkit-nextjs";

export default authkitProxy();

export const config = {
  matcher: ["/inscricao/:path*", "/painel-uso/:path*", "/api/inscricao/:path*",
            "/api/painel-uso/:path*", "/callback", "/entrar", "/sair"],
};