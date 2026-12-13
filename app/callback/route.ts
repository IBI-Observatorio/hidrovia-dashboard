// Volta do login da WorkOS. `baseURL` porque atrás do Railway request.url é localhost:8080
// (mesmo motivo de basePublica() em app/api/auth/route.ts).
import { handleAuth } from "@workos-inc/authkit-nextjs";

export const GET = handleAuth({ returnPathname: "/inscricao", baseURL: process.env.URL_PUBLICA_SITE });