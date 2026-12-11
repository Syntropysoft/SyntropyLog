#!/usr/bin/env node
// chasis-kit v24
/**
 * contexto-check — el gate de la CAPA DE REGLAS del agente (.cursor/rules/ y .claude/rules/).
 *
 * `chasis-check` valida la integridad git del chasis (.claude/ huérfanos, hooks). Nadie validaba
 * lo que las reglas AFIRMAN, y por eso el 2026-08-29 dos repos (`echeq-backend`, `echeq-frontend`)
 * acumularon reglas citando rutas mudadas (`rates/page.tsx`), scripts inexistentes
 * (`migration:run`), reglas ya borradas (`audit-quality.mdc`) y la misma invariante en dos
 * archivos siempre-cargados sin árbitro. La tesis: el contexto no se juzga por lo que pesa sino
 * por cómo se administra — cuándo entra cada regla, quién gana, y si describe estado o deseo.
 *
 * Cuatro chequeos:
 *   A · PUNTEROS   — toda ruta o script citado entre backticks tiene que existir. Resuelve
 *                    extensiones de import TS (`lib/x` → `lib/x.ts`) y respeta la negación en la
 *                    línea ("no existe", "todavía no") — los DOS falsos positivos que cometió el
 *                    auditor humano ese mismo día.
 *   B · REGLAS     — toda regla `.mdc` citada por nombre tiene que existir en la capa.
 *   C · ENTRADA    — cada `.mdc` declara UN modo de entrada: alwaysApply, globs o description.
 *                    Ninguno = nunca entra. alwaysApply:true + globs = dos a la vez.
 *   D · ÁRBITRO    — la misma línea (≥45 chars normalizados) en dos reglas = dos fuentes de
 *                    verdad; cuando una se edite y la otra no, nadie sabrá cuál manda. Exento:
 *                    el encabezado y el separador de una tabla markdown (estructura, no contenido).
 *   E · SIN MINAR   — un `{{…}}` o un bloque `<!-- MINAR` fuera de un code fence es un hueco del
 *                    molde que nadie rellenó: el agente lo completa con el ejemplo y lo obedece
 *                    como si fuera del repo (M4 del análisis 2026-10-17; v17).
 *                    Los huecos de EJECUCIÓN de los templates son `<<…>>` (v21, diseño corte 1 §3): los
 *                    rellena `x-plan` en cada corrida, y E no los toma por hueco sin minar.
 *   F · RUTA MUERTA — una regla de Claude con `paths:` cuyo glob no matchea ningún archivo EN GIT
 *                    nunca entra a una sesión: es una regla muerta (corte 1 paso 3, 2026-12-10).
 *
 * Las SKILLS de Claude (`.claude/skills/<skill>/SKILL.md`) entran sólo a A y E (v24, corte 1 paso 4): son
 * punteros a `chasis/procedimientos/`, y un puntero que miente o un `{{…}}` que quedó hacen que el
 * agente siga un procedimiento que no existe o rellene el hueco con el ejemplo. No entran a B, C,
 * D ni F: comparten el gate de salida a propósito, y su frontmatter es otro contrato.
 *
 * D exime a las reglas GENERADAS por `perfil-check --render` (llevan la marca «GENERADO por»): la
 * `.md` de Claude y la `.mdc` de Cursor salen del mismo render, así que no son dos fuentes de
 * verdad sino dos salidas de una. Las escritas a mano siguen bajo D (v23).
 *
 * El criterio de existencia es GIT, no el disco (v17, M3): lo que está en disco pero no en el
 * índice no existe para el clon de al lado — exactamente la regla que `chasis-check` ya aplica.
 *
 * Códigos: 0 = ok · 1 = BLOQUEA · 2 = no pude medir (sin git o sin capa de reglas).
 */

import { execSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

let ROOT;
try {
  ROOT = execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim();
} catch {
  console.error('contexto-check: no estás dentro de un repo git. Nada que medir.');
  process.exit(2);
}

// ── capa de reglas: los dos layouts conocidos ─────────────────────────────────────────
const CAPAS = [
  { dir: '.cursor/rules', ext: '.mdc', frontmatter: true, paths: false },
  { dir: '.claude/rules', ext: '.md', frontmatter: false, paths: true },
];
const reglas = [];
for (const capa of CAPAS) {
  const abs = path.join(ROOT, capa.dir);
  if (!existsSync(abs)) continue;
  for (const f of readdirSync(abs)) {
    if (f.endsWith(capa.ext)) reglas.push({ ...capa, file: path.join(capa.dir, f), base: f });
  }
}
// skills de Claude: una carpeta por skill, con SKILL.md adentro
const SKILLS_DIR = path.join(ROOT, '.claude', 'skills');
if (existsSync(SKILLS_DIR)) {
  for (const d of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    const rel = `.claude/skills/${d.name}/SKILL.md`;
    if (d.isDirectory() && existsSync(path.join(ROOT, rel))) reglas.push({ dir: '.claude/skills', ext: '.md', frontmatter: false, paths: false, soloAE: true, file: rel, base: `${d.name}/SKILL.md` });
  }
}
if (reglas.length === 0) {
  console.error(`contexto-check: sin .cursor/rules/ ni .claude/rules/ en ${ROOT} — nada que chequear.`);
  process.exit(2);
}

const scripts = (() => {
  try { return Object.keys(JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts ?? {}); }
  catch { return null; } // sin package.json no se pueden juzgar scripts: se saltean, no se inventan
})();

// Lo que existe para git: el índice (tracked + staged) y todos sus directorios padres. Antes se
// usaba `existsSync` — un archivo sin `git add` o ignorado daba verde acá y rojo en el clon (M3).
const EN_GIT = new Set();
const DIRS_EN_GIT = new Set();
for (const f of execSync('git ls-files -z', { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)) {
  EN_GIT.add(f);
  let d = path.posix.dirname(f);
  while (d && d !== '.') { EN_GIT.add(d); DIRS_EN_GIT.add(d); d = path.posix.dirname(d); }
}

// Solo se juzga lo que se puede RESOLVER sin ambigüedad: rutas ancladas a un directorio que
// existe en la raíz del repo (o al alias `@/`). Un fragmento de convención (`_actions/`,
// `domain/`, `services/x.js` relativo a un feature) no es verificable desde acá — y juzgarlo
// produjo 59 falsos positivos en la primera corrida real (echeq-frontend, 2026-08-29).
const ANCLAS = new Set([...DIRS_EN_GIT].filter((d) => !d.includes('/')));
const EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.md', '.mdc', '.json'];
const existeRuta = (rel) => {
  const limpio = rel.replace(/\/$/, '');
  if (EN_GIT.has(limpio)) return true;
  return EXTS.some((e) => EN_GIT.has(limpio + e)); // import TS sin extensión — el falso positivo de design-tokens
};
// La línea que AFIRMA inexistencia no cita un puntero: documenta un hueco (falso positivo DECISIONS/).
// Se evalúa sobre la línea SIN las citas: si la palabra de negación está DENTRO del backtick
// (`gate-inexistente.mjs`), es parte del nombre, no una afirmación sobre él.
const NIEGA = /no\s+exist|no\s+tien|no\s+hay|inexistente|todav[íi]a\s+no|eliminad|borrad|no\s+(la|lo|los|las)\s+cre/i;

const punteros = []; // A
const huerfanas = []; // B
const entrada = []; // C
const sinMinar = []; // E
const muertas = []; // F
const ES_GENERADO = /GENERADO por node scripts\/perfil-check\.mjs/;
// glob mínimo: `**`, `*`, `?`, `{a,b}` — el mismo de perfil-check; sin dependencias.
const globARegex = (g) => new RegExp(`^${g
  .replace(/[.+^$()|[\]\\]/g, '\\$&')
  .replace(/\{([^}]+)\}/g, (_, alts) => `(?:${alts.split(',').map((a) => a.trim()).join('|')})`)
  .replace(/\*\*\//g, '\u0000')
  .replace(/\*\*/g, '\u0001')
  .replace(/\*/g, '[^/]*')
  .replace(/\?/g, '[^/]')
  .replace(/\u0000/g, '(?:.*/)?')
  .replace(/\u0001/g, '.*')}$`);
const ARCHIVOS_EN_GIT = [...EN_GIT].filter((f) => !DIRS_EN_GIT.has(f));
const vistos = new Map(); // D: líneaNormalizada → Set<archivo>
const nombresReglas = new Set(reglas.map((r) => r.base));

for (const regla of reglas) {
  const texto = readFileSync(path.join(ROOT, regla.file), 'utf8');
  let cuerpo = texto;

  // ── C · modo de entrada (solo el frontmatter de Cursor tiene ese contrato) ──────────
  const fm = texto.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) cuerpo = texto.slice(fm[0].length);
  if (regla.frontmatter) {
    const f = fm?.[1] ?? '';
    const always = /^alwaysApply:\s*true\b/m.test(f);
    const globs = /^globs:/m.test(f);
    const desc = /^description:/m.test(f);
    if (always && globs) entrada.push({ file: regla.file, motivo: 'alwaysApply:true Y globs — dos modos de entrada a la vez; Cursor ignora los globs y la regla parece de zona sin serlo' });
    if (!always && !globs && !desc) entrada.push({ file: regla.file, motivo: 'sin alwaysApply, sin globs y sin description — esta regla NUNCA entra a una sesión' });
  }
  // ── F · `paths` de Claude: cada glob tiene que matchear algo en git ─────────────────
  if (regla.paths && fm) {
    const f = fm[1];
    const inline = f.match(/^paths:\s*\[([^\]]*)\]/m)?.[1];
    const lista = inline !== undefined
      ? inline.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
      : (f.match(/^paths:\s*$([\s\S]*?)(?=^\S|$(?![\r\n]))/m)?.[1] ?? '').split('\n').map((l) => l.match(/^\s+-\s*["']?([^"']+?)["']?\s*$/)?.[1]).filter(Boolean);
    const comaSuelta = !inline && lista.length === 0 ? f.match(/^paths:\s*(.+)$/m)?.[1] : null;
    const globs = comaSuelta ? comaSuelta.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')) : lista;
    for (const g of globs) {
      const re = globARegex(g);
      if (!ARCHIVOS_EN_GIT.some((a) => re.test(a))) muertas.push({ file: regla.file, glob: g });
    }
  }
  const generada = ES_GENERADO.test(texto);

  const sinFences = cuerpo.replace(/```[\s\S]*?```/g, '');
  const lineas = sinFences.split('\n');

  // ── E · huecos del molde sin minar ─────────────────────────────────────────────
  for (const [i, linea] of lineas.entries()) {
    const hueco = linea.match(/\{\{[^}]*\}\}/)?.[0] ?? (/<!--\s*MINAR\b/.test(linea) ? '<!-- MINAR' : null);
    if (hueco) sinMinar.push({ file: regla.file, linea: i + 1, ref: hueco });
  }
  // Separador de tabla markdown (`|---|:--|`). Una fila seguida de uno es el ENCABEZADO: estructura,
  // no contenido normativo — dos reglas que documentan zonas distintas con tablas comparables lo
  // comparten sin ser dos fuentes de verdad. Las filas de DATOS sí se comparan (spec 16 y 17).
  const ES_SEPARADOR = /^\s*\|[\s:|-]+\|\s*$/;
  for (const [i, linea] of lineas.entries()) {
    // ── D · árbitro: línea idéntica en dos reglas ───────────────────────────────────
    const estructuraDeTabla = ES_SEPARADOR.test(linea) || ES_SEPARADOR.test(lineas[i + 1] ?? '');
    const norm = linea.replace(/[`*_>#❌✅·—-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.length >= 45 && !estructuraDeTabla && !generada && !regla.soloAE) {
      if (!vistos.has(norm)) vistos.set(norm, new Set());
      vistos.get(norm).add(regla.file);
    }

    if (NIEGA.test(linea.replace(/`[^`\n]+`/g, ''))) continue; // A no aplica: la línea documenta una ausencia

    for (const m of linea.matchAll(/`([^`\n]+)`/g)) {
      const cita = m[1].trim();
      // ── B · regla citada por nombre ───────────────────────────────────────────────
      if (/^[a-z0-9][a-z0-9-]*\.mdc$/.test(cita)) {
        if (!nombresReglas.has(cita)) huerfanas.push({ file: regla.file, ref: cita });
        continue;
      }
      // ── A · scripts npm citados ───────────────────────────────────────────────────
      for (const s of cita.matchAll(/\b(?:pnpm|npm|yarn)\s+run\s+([A-Za-z0-9:._-]+)/g)) {
        if (scripts && !scripts.includes(s[1])) punteros.push({ file: regla.file, ref: `${s[0]}`, motivo: `"${s[1]}" no está en los scripts de package.json` });
      }
      // ── A · rutas repo-relativas ──────────────────────────────────────────────────
      if (/[\s*{<>|]|:\/\/|\.\.\./.test(cita)) continue; // comando, glob, placeholder, URL o elipsis
      const rel = cita.startsWith('@/') ? cita.slice(2) : cita;
      if (!rel.includes('/') || rel.startsWith('/') || rel.startsWith('~') || rel.startsWith('..')) continue;
      if (!cita.startsWith('@/') && !ANCLAS.has(rel.split('/')[0])) continue; // fragmento de convención: no verificable
      if (!existeRuta(rel)) punteros.push({ file: regla.file, ref: cita, motivo: 'no existe (probadas extensiones .ts/.tsx/.js/.mjs/.md)' });
    }
  }
}

const duplicadas = [...vistos.entries()].filter(([, files]) => files.size >= 2);

// ── informe ───────────────────────────────────────────────────────────────────────────
const nSkills = reglas.filter((r) => r.soloAE).length;
console.log(`contexto-check · raíz: ${ROOT} · ${reglas.length - nSkills} regla(s)${nSkills ? ` · ${nSkills} skill(s)` : ''}`);

if (punteros.length) {
  console.log(`\nA · Punteros rotos — rutas o scripts citados que no existen: ${punteros.length}`);
  for (const p of punteros) console.log(`   ${p.file} → \`${p.ref}\`  (${p.motivo})`);
  console.log('   → la regla afirma algo que el repo no cumple: corregí la cita o la regla, no al agente.');
}
if (huerfanas.length) {
  console.log(`\nB · Reglas citadas que no existen en la capa: ${huerfanas.length}`);
  for (const h of huerfanas) console.log(`   ${h.file} → ${h.ref}`);
}
if (entrada.length) {
  console.log(`\nC · Modo de entrada mal declarado: ${entrada.length}`);
  for (const e of entrada) console.log(`   ${e.file} — ${e.motivo}`);
}
if (duplicadas.length) {
  console.log(`\nD · La misma línea en dos reglas — dos fuentes de verdad sin árbitro: ${duplicadas.length}`);
  for (const [norm, files] of duplicadas) console.log(`   "${norm.slice(0, 70)}…"\n      en: ${[...files].join(' · ')}`);
  console.log('   → el conflicto se resuelve BORRANDO una copia y dejando un puntero, no manteniendo dos.');
}
if (sinMinar.length) {
  console.log(`\nE · Huecos del molde sin minar — \`{{…}}\` o bloques MINAR que nadie resolvió: ${sinMinar.length}`);
  for (const h of sinMinar) console.log(`   ${h.file}:${h.linea} → ${h.ref.slice(0, 60)}`);
  console.log('   → el agente rellena el hueco con el ejemplo y lo obedece como si fuera del repo: miná o borrá.');
}

if (muertas.length) {
  console.log(`\nF · Reglas muertas — \`paths\` que no matchean ningún archivo en git: ${muertas.length}`);
  for (const m of muertas) console.log(`   ${m.file} → \`${m.glob}\``);
  console.log('   → esta regla nunca entra a una sesión: corregí el glob, o borrá la regla si la zona ya no existe.');
}

const total = punteros.length + huerfanas.length + entrada.length + duplicadas.length + sinMinar.length + muertas.length;
if (total === 0) {
  console.log(`\n✅ contexto: ${reglas.length - nSkills} reglas${nSkills ? ` · ${nSkills} skills` : ''} · 0 problemas.`);
  process.exit(0);
}
console.log(`\n❌ contexto: ${total} problema(s).`);
process.exit(1);
