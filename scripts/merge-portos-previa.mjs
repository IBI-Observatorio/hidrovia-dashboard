/**
 * merge-portos-previa.mjs — grava a PRÉVIA por porto (meses que a ANTAQ ainda não
 * publicou) no canônico public/data/antaq/dashboard/portos-series.json, no bloco
 * separado `previa_portos`.
 *
 * Diferente do merge-portos-manual.mjs, NÃO mexe em `referencia`,
 * `meses_preliminares` nem `nacional_por_natureza`, e não toca as séries
 * `portos[].naturezas`. Serve quando só alguns portos têm o mês: sem o total
 * nacional, subir a referência anunciaria um mês que a página não tem como mostrar.
 *
 * Entrada: JSON gerado por scrapers/gera_previa_nivel.py
 *   { metodo, aviso, gerado_em, pontos: [{porto, natureza, data, mt, est, fonte}] }
 * Cada ponto = número de 2026 publicado pela autoridade portuária (site/boletim).
 *
 * Idempotente: substitui o bloco inteiro.
 *   node scripts/merge-portos-previa.mjs <caminho-do-json>
 */
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const [, , arg] = process.argv;
if (!arg) { console.error('uso: node scripts/merge-portos-previa.mjs <previa.json>'); process.exit(1); }

const aqui = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.resolve(aqui, '../public/data/antaq/dashboard/portos-series.json');
const previa = JSON.parse(readFileSync(path.resolve(process.cwd(), arg), 'utf8'));
const data = JSON.parse(readFileSync(jsonPath, 'utf8'));

const nomes = new Set(data.portos.map(p => p.porto));
const fora = [...new Set(previa.pontos.filter(p => !nomes.has(p.porto)).map(p => p.porto))];
if (fora.length) { console.error(`portos fora do canônico: ${fora.join('; ')}`); process.exit(1); }
const posRef = previa.pontos.filter(p => p.data <= data.referencia);
if (posRef.length) { console.error(`pontos em mês já coberto pela referência ${data.referencia}: ${posRef.length}`); process.exit(1); }

data.previa_portos = {
  metodo: previa.metodo,
  gerado_em: previa.gerado_em,
  aviso: previa.aviso ?? 'Número publicado pela autoridade portuária, não pela ANTAQ; sai quando a ANTAQ publicar o mês.',
  pontos: previa.pontos.map(({ porto, natureza, data: d, mt, est, fonte }) => ({ porto, natureza, data: d, mt, est, fonte })),
};
writeFileSync(jsonPath, JSON.stringify(data));

const meses = [...new Set(previa.pontos.map(p => p.data))].sort();
const porPorto = Object.entries(previa.pontos.reduce((a, p) => ((a[p.porto] ??= new Set()).add(p.data), a), {}))
  .map(([p, s]) => `${p} (${[...s].sort()[0]}→${[...s].sort().at(-1)})`).join('; ');
console.log(`✓ previa_portos: ${previa.pontos.length} pontos, ${meses[0]}→${meses.at(-1)} · ${porPorto}`);
console.log(`  referencia segue ${data.referencia} (inalterada)`);
