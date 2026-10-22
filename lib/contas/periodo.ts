// Período do painel a partir da URL. Dias de Brasília, como no relatório da API.
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PADRAO_DIAS = 30;

function diaBrasilia(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

function valida(s: string | undefined): s is string {
  if (!s || !ISO.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function periodoDaBusca(busca: { desde?: string; ate?: string }, hoje: Date) {
  const ate = diaBrasilia(hoje);
  const desde = diaBrasilia(new Date(hoje.getTime() - (PADRAO_DIAS - 1) * 86_400_000));
  if (valida(busca.desde) && valida(busca.ate) && busca.desde <= busca.ate)
    return { desde: busca.desde, ate: busca.ate };
  return { desde, ate };
}
