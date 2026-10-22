import { signOut } from "@workos-inc/authkit-nextjs";

export async function GET() {
  await signOut({ returnTo: `${process.env.URL_PUBLICA_SITE ?? ""}/inscricao` });
}