#!/usr/bin/env node
// chasis-kit v27
/**
 * chasis-ci — la red final: ¿esta rama EMPEORA el chasis respecto de la rama base? (corte 1 paso 6b)
 *
 * El hook corre en la máquina de quien commitea y se saltea con `--no-verify`; si P6 rige por
 * supuesto, nunca se cableó; si la máquina no tiene Node, no corre. El CI es la única red que no
 * depende de la máquina ni de la herramienta de IA (análisis §10.4.2). Este gate es lo que el CI
 * ejecuta, con el mismo contrato que los demás: 0 = no empeora · 1 = empeora · 2 = no pude medir.
 *
 * Trinquete, como docs-ratchet: se miden los gates del chasis que estén en `scripts/` (chasis-check,
 * contexto-check, perfil-check, docs-linkcheck) sobre el árbol actual («ahora») y sobre el punto de
 * comparación («antes»), y sólo lo NUEVO es rojo. Así se instala en un repo con deuda sin pintar de
 * rojo lo que ya estaba (la base se arregla con su propio ratchet, commit a commit).
 *
 * «Antes» es el merge-base entre HEAD y la rama base: `--base <ref>`, o la variable CHASIS_BASE.
 * Si HEAD ya ES la base (un push a main), «antes» es el commit anterior: el push a main también se
 * mide. Si la base no tiene los gates (primera instalación), «antes» es el conjunto vacío: la rama
 * que instala el chasis entra limpia o no entra. Un gate que sale 2 avisa y no suma problemas:
 * medición fallida ≠ repo roto. «Antes» se materializa en un worktree efímero y se mide con los
 * scripts de ESE árbol (gotcha import.meta.dirname: medir un árbol con el script de otro devuelve
 * un número plausible del árbol equivocado).
 *
 * Qué NO hace: no corre los gates del repo (P2: tests, lint, build). Eso es el job propio del CI;
 * esta es la red del chasis. Ejemplo de workflow: ci/github-actions.yml del kit.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const GATES = ['chasis-check', 'contexto-check', 'perfil-check', 'docs-linkcheck'];

const args = process.argv.slice(2);
let base = ENV.CHASIS_BASE || '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--base' && args[i + 1]) base = args[++i];
  else { console.error(`chasis-ci: argumento desconocido '${args[i]}'. Uso: node scripts/chasis-ci.mjs --base <rama base>  (o CHASIS_BASE=<ref>)`); process.exit(2); }
}

let ROOT;
try {
  ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
} catch {
  console.error('chasis-ci: no estás dentro de un repo git. Nada que medir.');
  process.exit(2);
}
const git = (a, cwd = ROOT) => execFileSync('git', a, { cwd, encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

if (!base) {
  console.error('chasis-ci: no sé cuál es la rama base. Pasá --base <ref> (p. ej. origin/main) o CHASIS_BASE. Sin base no hay trinquete: no pude medir.');
  console.error('   Si este repo no tiene CI, P14 del perfil rige por supuesto y el hueco queda escrito en la regla.');
  process.exit(2);
}
let baseSha;
try { baseSha = git(['rev-parse', '--verify', '-q', `${base}^{commit}`]); } catch {
  console.error(`chasis-ci: la rama base '${base}' no existe en este clon. ¿Falta un \`git fetch origin <rama>\` o fetch-depth: 0? No pude medir.`);
  process.exit(2);
}
const head = git(['rev-parse', 'HEAD']);
let antesSha = git(['merge-base', head, baseSha]);
let modo = `merge-base con ${base}`;
if (antesSha === head) {
  try { antesSha = git(['rev-parse', '--verify', '-q', 'HEAD~1']); modo = 'HEAD es la base: se compara con HEAD~1'; } catch { antesSha = null; modo = 'primer commit: sin «antes»'; }
}

/** Corre los gates presentes en `dir` y devuelve { problemas:Set, avisos:[] }. Clave: `gate :: sección :: detalle`. */
function medir(dir) {
  const problemas = new Set();
  const avisos = [];
  for (const g of GATES) {
    const script = path.join(dir, 'scripts', `${g}.mjs`);
    if (!fs.existsSync(script)) continue;
    const r = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', env: ENV });
    const salida = `${r.stdout}${r.stderr}`;
    if (r.status === 2) { avisos.push(`${g}: no pudo medir — ${salida.trim().split('\n').pop()}`); continue; }
    if (r.status !== 0 && r.status !== 1) { avisos.push(`${g}: salió con código ${r.status} (¿crash?) — no cuenta como problema ni como verde:\n${salida}`); continue; }
    let seccion = null;
    for (const linea of salida.split('\n')) {
      const enc = linea.match(/^(\S.*): \d+$/);
      if (enc) { seccion = /^Avisos/i.test(enc[1]) ? null : enc[1]; continue; }
      const det = linea.match(/^ {3}(\S.*)$/);
      if (det && seccion) problemas.add(`${g} :: ${seccion} :: ${det[1].trim()}`);
    }
    if (r.status === 1 && ![...problemas].some((p) => p.startsWith(`${g} ::`))) problemas.add(`${g} :: rojo sin detalle parseable :: ${salida.trim().split('\n').pop()}`);
  }
  return { problemas, avisos };
}

const ahora = medir(ROOT);

let antes = { problemas: new Set(), avisos: [] };
if (antesSha) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chasis-ci-antes-'));
  const wt = path.join(tmp, 'antes');
  try {
    git(['worktree', 'add', '--detach', '-q', wt, antesSha]);
    antes = medir(wt);
  } catch (e) {
    console.error(`chasis-ci: no pude materializar «antes» (${antesSha.slice(0, 7)}) — ${e.stderr?.toString().trim() || e.message}. No pude medir.`);
    process.exit(2);
  } finally {
    try { git(['worktree', 'remove', '--force', wt]); } catch { /* no llegó a crearse */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const nuevos = [...ahora.problemas].filter((p) => !antes.problemas.has(p)).sort();
const arreglados = [...antes.problemas].filter((p) => !ahora.problemas.has(p)).length;
const presentes = GATES.filter((g) => fs.existsSync(path.join(ROOT, 'scripts', `${g}.mjs`)));

console.log(`chasis-ci · raíz: ${ROOT} · ${modo}${antesSha ? ` (${antesSha.slice(0, 7)})` : ''} · gates: ${presentes.join(', ') || 'ninguno'}`);
console.log(`antes: ${antes.problemas.size} problema(s) · ahora: ${ahora.problemas.size}${arreglados ? ` · arreglados: ${arreglados} 🎉` : ''}`);
for (const a of ahora.avisos) console.log(`⚠️  ${a}`);

if (!presentes.length) {
  console.error('chasis-ci: no hay ningún gate del chasis en scripts/ — ¿chasis sin instalar? No pude medir.');
  process.exit(2);
}
if (nuevos.length === 0) {
  console.log('✅ esta rama no empeora el chasis.');
  process.exit(0);
}
console.log(`\n❌ esta rama EMPEORA el chasis: ${nuevos.length} problema(s) que «antes» no tenía:`);
for (const p of nuevos) console.log(`   ${p}`);
console.log('\n(lo preexistente no bloquea: sólo lo que esta rama rompe; la deuda de la base se baja con su propio ratchet)');
process.exit(1);
