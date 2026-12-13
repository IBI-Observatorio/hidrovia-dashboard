import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build Docker (VPS) liga o standalone via NEXT_OUTPUT=standalone.
  // Sem a variável (build do Railway) nada muda: `next start` segue funcionando.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,

  // pdf-parse usa módulos Node.js nativos — não bundlizar no edge
  serverExternalPackages: ["pdf-parse"],

  // Compressão e otimizações para produção
  compress: true,

  // Headers de segurança e cache em produção
  async headers() {
    return [
      {
        // Tudo EXCETO /embed/* — mantém X-Frame-Options p/ o resto do site.
        // (Next aplica os blocos cumulativamente, então /embed precisa ficar de fora
        //  daqui: qualquer valor de X-Frame-Options bloquearia o enquadramento.)
        source: "/((?!embed).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options",        value: "SAMEORIGIN" },
          { key: "Referrer-Policy",        value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // /embed/* é desenhado para ser embutido via <iframe> por terceiros (ex.: CNT Data).
        // SEM X-Frame-Options (não há valor "permitir todos") + CSP frame-ancestors.
        // TODO: restringir frame-ancestors aos domínios da CNT quando definidos.
        source: "/embed/:path*",
        headers: [
          { key: "X-Content-Type-Options",   value: "nosniff" },
          { key: "Content-Security-Policy",  value: "frame-ancestors *" },
          { key: "Referrer-Policy",          value: "strict-origin-when-cross-origin" },
        ],
      },
      // Sobrescreve o Cache-Control padrão do prerender estático para HTML.
      // Sem isso, o edge da Railway cacheia o HTML por 1 ano (s-maxage=31536000)
      // e novos deploys não invalidam — o usuário continua vendo o build antigo.
      // Com s-maxage=60 + stale-while-revalidate, o edge revalida em 1 minuto.
      {
        source: "/",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=60, stale-while-revalidate=60" },
        ],
      },
      {
        source: "/monitor",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=60, stale-while-revalidate=60" },
        ],
      },
      {
        source: "/caso-2024",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=60, stale-while-revalidate=60" },
        ],
      },
      // Deck da apresentação (HTML estático): nunca cachear no edge, para o ensaio
      // sempre puxar a versão recém-deployada.
      {
        source: "/apresentacao/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
      // Páginas com sessão (inscrição e painel de uso) e o fluxo de login: nunca no cache
      // de borda do Railway — a resposta depende de QUEM está logado.
      {
        source: "/(inscricao|painel-uso|callback|entrar|sair)(.*)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
