/**
 * merge-porto-linha.mjs — acrescenta (ou substitui) UM porto em portos[] do canônico
 * public/data/antaq/dashboard/portos-series.json, para porto fora do top N do gerador.
 * Não mexe em `nacional_por_natureza` (o país já inclui o porto), `referencia` nem nos outros portos.
 *
 * Entrada: { porto, uf, regiao, fonte, naturezas: { <natureza>: [{data, mt}] } }
 * Idempotente. ⚠️ gera-portos-series.mjs regrava portos[]: rodar este script de novo depois dele.
 *   node scripts/merge-porto-linha.mjs data/manual/porto_itajai_antaq.json
 */
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const [, , arg] = process.argv;
if (!arg) { console.error('uso: node scripts/merge-porto-linha.mjs <porto.json>'); process.exit(1); }
const jsonPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/data/antaq/dashboard/portos-series.json');
const e = JSON.parse(readFileSync(path.resolve(process.cwd(), arg), 'utf8'));
const data = JSON.parse(readFileSync(jsonPath, 'utf8'));

const naturezas = Object.fromEntries(['granel_solido', 'granel_liquido', 'carga_geral', 'conteinerizada'].map(n => [n, e.naturezas[n] ?? []]));
const pontos = Object.values(naturezas).flat();
const depois = pontos.filter(p => p.data > data.referencia);
if (depois.length) { console.error(`pontos depois da referência ${data.referencia}: usar merge-portos-previa.mjs`); process.exit(1); }

const [a, m] = data.referencia.split('-').map(Number);
const ini = m === 12 ? `${a}-01` : `${a - 1}-${String(m + 1).padStart(2, '0')}`;
const vol12m = pontos.filter(p => p.data >= ini).reduce((s, p) => s + p.mt, 0);
const linha = { porto: e.porto, uf: e.uf, regiao: e.regiao, vol12m_mt: +vol12m.toFixed(2), naturezas, fonte: e.fonte };

data.portos = [...data.portos.filter(p => p.porto !== e.porto), linha].sort((x, y) => y.vol12m_mt - x.vol12m_mt);
writeFileSync(jsonPath, JSON.stringify(data));
console.log(`✓ ${e.porto}: ${pontos.length} pontos · 12 meses ${linha.vol12m_mt} Mt (${ini}→${data.referencia}) · ${data.portos.length} portos`);
