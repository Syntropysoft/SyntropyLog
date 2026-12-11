#!/usr/bin/env node
// chasis-kit v42
/**
 * docs-linkcheck — ¿la bóveda tiene enlaces rotos o documentos huérfanos?
 *
 * Nació para `echeq-docs`: una bóveda que el 2026-08-04 retiró 308 documentos que describían un
 * sistema inexistente. Ese desastre empieza chico — un enlace que ya no resuelve, un doc que
 * ningún índice enlaza — y envejece en silencio hasta que nadie sabe qué es cierto. Este checker
 * caza la versión chica.
 *
 * Es el DEFAULT genérico del kit: tres chequeos que toda bóveda Markdown necesita. Si tu repo
 * tiene reglas propias (carpetas local-only, convenciones extra), forkealo y sacale la marca
 * `chasis-kit vN` — pasa a ser tuyo. El contrato de salida (CONTRATO-CHECKER.md) es lo único
 * innegociable: es lo que `docs-ratchet.mjs` parsea.
 *
 *   A · ENLACES ROTOS      — [texto](ruta-relativa) cuyo destino no existe en disco.
 *   B · WIKILINKS SIN DESTINO — [[nombre]] que no matchea ningún .md de la bóveda (por basename,
 *                            estilo Obsidian, o por sufijo de ruta).
 *   C · HUÉRFANOS          — .md sin ningún enlace entrante desde OTRO archivo. Los README.md
 *                            están exentos: son índices/puntos de entrada, no hojas. También lo que
 *                            vive en .claude/, .cursor/ y chasis/ (v27): su entrada es la herramienta
 *                            que los carga, y tienen sus propios gates (chasis-check, contexto-check,
 *                            perfil-check). Sus enlaces rotos sí cuentan (A). Y (v42) lo que vive en
 *                            .changeset/ y .github/: lo consume una herramienta (changesets, GitHub),
 *                            no un lector, y un changeset nace sin enlaces — con él huérfano, cada PR
 *                            que preparaba un release era rojo del trinquete (SyntropyLog, 2026-12-11).
 *   D · HUECOS SIN MINAR   — un `{{NOMBRE}}` fuera de fence y de código inline (v30). Las llaves
 *                            dobles son huecos de INSTALACIÓN de las plantillas de `chasis/plantillas/`:
 *                            los rellena `setup.md` con los nombres de P13, y uno que quedó es una
 *                            bóveda a medio instanciar. Exentos: `.claude/` y `.cursor/` (los mira
 *                            contexto-check E) y `chasis/plantillas/` (es la fuente). Un enlace cuyo
 *                            destino trae `{{` no es un enlace roto: es este hueco, y se cuenta acá.
 *   E · PROCESOS SIN CONTRATO — un .md con `<!-- chasis: proceso -->` en la cabecera al que le falta
 *                            una de las siete secciones del contrato (diseño del corte 1 §0.2). Se
 *                            reconoce por la MARCA y no por el nombre: la carpeta y el prefijo son de
 *                            cada repo (P13). La plantilla del kit lleva la marca y honra el contrato.
 *
 * Lo que NO valida: anclas (#sección) dentro del destino, y URLs externas (http/mailto) — fuera
 * de alcance a propósito. Un enlace dentro de un fence o de código inline es sintaxis mostrada,
 * no una referencia.
 *
 * La raíz se resuelve con `git rev-parse --show-toplevel` desde el CWD (contrato §5: decisión
 * explícita, igual que chasis-check y contexto-check de este kit) — se mide el árbol donde estás
 * parado, y se imprime cuál es. El conjunto de archivos sale de `git ls-files` incluyendo
 * untracked no-ignorados: un doc nuevo se valida ANTES de su primer add.
 *
 * Salidas: 0 = sin problemas · 1 = hay problemas · 2 = no pude medir.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

let ROOT;
try {
  ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
} catch {
  console.error('docs-linkcheck: no estás dentro de un repo git. Nada que medir.');
  process.exit(2);
}

// -z: rutas crudas separadas por NUL — sin esto, git "quotea" los nombres con acentos o espacios
// (los PDF de COELSA) y el path que llega acá no existe en disco.
const archivos = [...new Set(
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.md'], {
    cwd: ROOT, encoding: 'utf8',
  }).split('\0').filter(Boolean),
)]
  .filter((f) => !/\.local\./.test(path.basename(f)))
  .filter((f) => existsSync(path.join(ROOT, f))); // en el índice pero borrado del árbol: no explota, se saltea

// Índices para wikilinks: basename (sin .md) → rutas candidatas.
const porBasename = new Map();
for (const f of archivos) {
  const base = path.basename(f, '.md');
  if (!porBasename.has(base)) porBasename.set(base, []);
  porBasename.get(base).push(f);
}

const INLINE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const WIKI = /!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
const ESQUEMA = /^[a-z][a-z0-9+.-]*:/i; // http:, https:, mailto:, tel:, …

const rotos = [];
const wikisRotos = [];
const huecos = [];
const sinContrato = [];
// Una plantilla es la fuente de los huecos, viva donde viva (el kit las guarda bajo copiar/).
const FUENTE_DE_HUECOS = /(^|\/)(\.claude|\.cursor|chasis\/plantillas)\//;
const HUECO = /\{\{[A-Za-z_][A-Za-z0-9_]*\}\}/g;
const MARCA_PROCESO = /<!--\s*chasis:\s*proceso\s*-->/;
const SECCIONES_PROCESO = ['Propósito y disparador', 'Entradas', 'Pasos', 'Verificación', 'Salidas', 'Modos de falla', 'Historial de corridas'];
const normal = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// destino absoluto → set de archivos ORIGEN que lo enlazan (el auto-enlace no salva a nadie).
const entrantes = new Map();
const marcarEntrante = (destinoAbs, origen) => {
  if (!entrantes.has(destinoAbs)) entrantes.set(destinoAbs, new Set());
  entrantes.get(destinoAbs).add(origen);
};

for (const file of archivos) {
  const crudo = readFileSync(path.join(ROOT, file), 'utf8');
  // Fences y código inline afuera ANTES de extraer: un enlace ahí es un ejemplo.
  const texto = crudo.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');

  if (!FUENTE_DE_HUECOS.test(file)) {
    for (const h of texto.matchAll(HUECO)) huecos.push(`${file} → ${h[0]}`);
  }
  if (MARCA_PROCESO.test(crudo.split('\n').slice(0, 5).join('\n'))) {
    const titulos = [...crudo.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((t) => normal(t[1]));
    const faltan = SECCIONES_PROCESO.filter((sec) => !titulos.some((t) => t.startsWith(normal(sec))));
    if (faltan.length) sinContrato.push(`${file} — falta: ${faltan.join(', ')}`);
  }

  for (const m of texto.matchAll(INLINE)) {
    let destino = m[1];
    if (ESQUEMA.test(destino) || destino.startsWith('#') || destino.startsWith('//')) continue;
    if (destino.includes('{{')) continue; // hueco de instalación, no referencia: lo cuenta D
    destino = destino.split('#')[0];
    if (!destino) continue;
    try { destino = decodeURIComponent(destino); } catch { /* % literal sin encoding válido: se prueba tal cual */ }

    const abs = destino.startsWith('/')
      ? path.join(ROOT, destino)
      : path.resolve(ROOT, path.dirname(file), destino);
    if (!abs.startsWith(ROOT)) continue; // escapa del repo: fuera de alcance
    if (existsSync(abs)) {
      marcarEntrante(path.normalize(abs), file);
    } else {
      rotos.push(`${file} → ${m[1]}`);
    }
  }

  for (const m of texto.matchAll(WIKI)) {
    // En una tabla markdown el alias se escapa como `\|` (Obsidian): la barra queda pegada al
    // target capturado y `destino\` no matchea nada — falso positivo visto en motor-ventas.
    const nombre = m[1].trim().replace(/\\$/, '');
    if (!nombre) continue;
    // [[nombre]] resuelve por basename; [[carpeta/nombre]] por sufijo de ruta.
    const candidatas = nombre.includes('/')
      ? archivos.filter((f) => f === `${nombre}.md` || f === nombre || f.endsWith(`/${nombre}.md`) || f.endsWith(`/${nombre}`))
      : (porBasename.get(nombre.replace(/\.md$/, '')) ?? []);
    if (candidatas.length === 0) {
      wikisRotos.push(`${file} → [[${nombre}]]`);
    } else {
      for (const c of candidatas) marcarEntrante(path.normalize(path.join(ROOT, c)), file);
    }
  }
}

// ── C · huérfanos ─────────────────────────────────────────────────────────────────────────────
const DEL_CHASIS = /^(\.claude|\.cursor|chasis|\.changeset|\.github)\//;
const huerfanos = archivos
  .filter((f) => path.basename(f) !== 'README.md' && !DEL_CHASIS.test(f))
  .filter((f) => {
    const abs = path.normalize(path.join(ROOT, f));
    const origenes = entrantes.get(abs);
    return !origenes || (origenes.size === 1 && origenes.has(f));
  })
  .sort();

// ── informe (CONTRATO-CHECKER.md: secciones `Título: N`, detalles a 3 espacios, resumen SIEMPRE) ─
console.log(`docs-linkcheck · raíz: ${ROOT} · ${archivos.length} archivo(s) .md`);

// Dedup antes de reportar: el mismo enlace repetido en un archivo es UN problema. El Set del
// ratchet colapsa duplicados igual — si acá no se dedupe, el resumen dice un número que el
// ratchet nunca va a ver (pasó en la primera corrida real: 255 acá, 237 allá).
const unicos = (xs) => [...new Set(xs)].sort();
const rotosU = unicos(rotos);
const wikisU = unicos(wikisRotos);
if (rotosU.length) {
  console.log(`\nEnlaces rotos — el destino no existe: ${rotosU.length}`);
  for (const r of rotosU) console.log(`   ${r}`);
}
if (wikisU.length) {
  console.log(`\nWikilinks sin destino: ${wikisU.length}`);
  for (const w of wikisU) console.log(`   ${w}`);
}
if (huerfanos.length) {
  console.log(`\nHuérfanos — ningún otro doc los enlaza (¿falta la línea en el índice de su zona?): ${huerfanos.length}`);
  for (const h of huerfanos) console.log(`   ${h}`);
}

const huecosU = unicos(huecos);
if (huecosU.length) {
  console.log(`\nHuecos de instalación sin minar — \`{{…}}\` que setup.md tenía que rellenar con los nombres de P13: ${huecosU.length}`);
  for (const h of huecosU) console.log(`   ${h}`);
}
const contratoU = unicos(sinContrato);
if (contratoU.length) {
  console.log(`\nProcesos sin contrato — marcados \`chasis: proceso\` y sin alguna de las siete secciones: ${contratoU.length}`);
  for (const c of contratoU) console.log(`   ${c}`);
}

const total = rotosU.length + wikisU.length + huerfanos.length + huecosU.length + contratoU.length;
if (total === 0) {
  console.log(`\n✅ bóveda: ${archivos.length} archivo(s) · 0 problema(s).`);
  process.exit(0);
}
console.log(`\n❌ bóveda: ${total} problema(s).`);
process.exit(1);
