// Quem vê /painel-uso: e-mails em PAINEL_USO_ADMINS (vírgula). Lista vazia = ninguém.
// Só e-mail VERIFICADO pela WorkOS conta: se algum dia um método de login que aceita e-mail
// sem verificação for ligado no AuthKit, alguém se cadastraria com o e-mail de um admin e
// leria o relatório com o dado pessoal de todos (auditoria de segurança do login, A-05).
type UsuarioSessao = { email?: string | null; emailVerified?: boolean } | null | undefined;
export function ehAdmin(user: UsuarioSessao, lista: string | undefined): boolean {
  if (!user?.email || user.emailVerified !== true) return false;
  const admins = (lista ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(user.email.trim().toLowerCase());
}
