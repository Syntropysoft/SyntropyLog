#!/usr/bin/env node
// chasis-kit v41
/**
 * perfil-check — el gate del PERFIL del repo (`chasis/perfil.md`) y el RENDER de la regla.
 *
 * El perfil reemplaza los `{{…}}` del molde por preguntas con respuesta o supuesto conservador
 * (diseño del corte 1, 2026-11-08, §4). Lo leen tres lectores —el agente al arrancar una fase, la
 * persona que lo confirma y este gate— y por eso es markdown de estructura fija. Lo que este gate
 * verifica es que el perfil no MIENTA: una respuesta sin fuente vale lo mismo que un `{{…}}`
 * relleno con el ejemplo (el modo de falla M4 del análisis, 2026-10-17).
 *
 * Chequeos (§6 del diseño; D según el anexo del 2026-12-10):
 *   A · CATÁLOGO   — la cabecera declara `preguntas: vN` y este gate conoce esa versión; cada
 *                    sección `## P<n> ·` es una pregunta del catálogo, y ninguna se repite.
 *   B · FORMA      — cada sección tiene EXACTAMENTE una de `Respuesta`/`Supuesto`, y una `Fuente`
 *                    con una de las tres formas: `detectado en <ruta>`, `respondido por <quién>,
 *                    <fecha>`, `supuesto conservador vigente`. Una Respuesta con fuente de
 *                    supuesto se contradice.
 *   C · PUNTEROS   — toda ruta entre backticks anclada a un directorio de la raíz existe EN GIT
 *                    (mismo motor y mismos límites que `contexto-check` A, v17).
 *   D · RENDER     — la regla de cada herramienta de P1 es, ENTERA, igual al render de
 *                    chasis/regla/ + el perfil (anexo §1 paso 3: el genérico también se genera,
 *                    porque md ≠ mdc ya había derivado dentro del kit). Falta, difiere o quedó un
 *                    generado huérfano → rojo. `--render` las escribe (agrega, nunca borra).
 *   E · HUECOS     — no hay `{{`, `PENDIENTE` ni `TODO` fuera de un code fence: lo que no se sabe
 *                    se escribe como Supuesto.
 *   F · SKILLS     — el frontmatter de cada skill de la tabla de P17 (`model`, `effort`, `context`)
 *                    dice lo que P17 pide (v33, anexo §8). Avisa en rojo; no reescribe nada. `` `opus` (sesión) ``
 *                    = sin `model` en el frontmatter: el modelo de la sesión lo controla el hook p17-fase (v36).
 *                    v41: una fila «subagente» se compara con `.claude/agents/<nombre>.md`; y lo que corre
 *                    aparte (una skill con `context: fork`, un agente) sin fila en la tabla es rojo: sin
 *                    fila, nadie controla con qué modelo corre.
 *   — · AVISO      — una pregunta del catálogo ausente NO es rojo (§4.4): rige por su supuesto
 *                    conservador por definición; se lista con exit 0.
 *
 * Lo que el render escribe, por herramienta de P1 (si P1 rige por supuesto, por las carpetas de
 * reglas que ya existen en git, o por `--para claude,cursor`): `00-chasis` entera (genérico de chasis/regla/00-siempre.md +
 * bloque del perfil), `10-skills` y `20-bug` (sólo Claude; 20 sólo si sus `paths` matchean algo
 * en git) y una `30-zona-<nombre>` por zona de P8, con `paths` (Claude) o `globs` (Cursor).
 *
 * Códigos: 0 = ok · 1 = BLOQUEA · 2 = no pude medir (sin git, o sin `chasis/perfil.md` en git:
 * una instalación anterior a v18 no es un repo roto, es una que todavía no convergió).
 */

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const RENDER = process.argv.includes('--render');
// `--para claude,cursor`: para qué herramientas renderizar/juzgar cuando P1 todavía rige por supuesto
// y no hay carpetas de reglas en git (el espejo del kit, un repo limpio antes de x-setup).
const PARA = (() => { const i = process.argv.indexOf('--para'); return i >= 0 ? (process.argv[i + 1] ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) : null; })();

let ROOT;
try {
  ROOT = execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim();
} catch {
  console.error('perfil-check: no estás dentro de un repo git. Nada que medir.');
  process.exit(2);
}

// ── el catálogo de preguntas que este gate conoce ─────────────────────────────────────
// La versión del catálogo es independiente de la del kit: el kit sube sin tocar el catálogo, y
// el perfil se juzga contra el catálogo que declara. Texto corto por pregunta: el aviso lo cita.
export const CATALOGO = {
  v1: {
    P0: { pregunta: '¿Cómo se llama el repo?', supuesto: 'el nombre del directorio raíz' },
    P1: { pregunta: '¿Para qué agentes se instala?', supuesto: 'OBLIGATORIA, sin supuesto: sólo lo neutro hasta responder' },
    P2: { pregunta: '¿Cómo se verifica que una tarea salió bien?', supuesto: 'ningún gate declarado: nada se cierra como verificado' },
    P3: { pregunta: '¿Dónde viven las fichas?', supuesto: 'no hay: x-plan y x-dev frenan en pre-flight' },
    P4: { pregunta: '¿Marca de ficha bloqueada?', supuesto: 'la palabra «bloqueada»' },
    P5: { pregunta: '¿Rama base y flujo de ramas?', supuesto: 'el agente no pushea a ninguna rama' },
    P6: { pregunta: '¿Cómo se cablean los hooks?', supuesto: 'no cableados: los gates corren a mano' },
    P7: { pregunta: '¿Dónde vive la documentación y cuál es su esquema?', supuesto: 'se deriva de P12; sin bóveda se crea la mínima' },
    P8: { pregunta: '¿Qué zonas tiene el espacio de trabajo?', supuesto: 'una sola zona, la raíz' },
    P9: { pregunta: '¿Qué invariantes cuestan caro?', supuesto: 'ninguna más que las genéricas; todo lo caro va por carril completo' },
    P10: { pregunta: '¿Qué puede ejecutar el agente?', supuesto: 'lista blanca mínima: verificación, tests, lint, git local de lectura' },
    P11: { pregunta: '¿Qué se versiona y dónde viven los archivos grandes?', supuesto: 'git sólo guarda texto; binario > 10 MB stageado es rojo' },
    P12: { pregunta: '¿Para qué se va a usar este espacio?', supuesto: 'OBLIGATORIA, sin supuesto: esquema de referencia hasta responder' },
    P13: { pregunta: '¿Qué convención de organización y numeración ya usás?', supuesto: 'la que ya existe; el kit no renombra nada' },
  },
};
// v2 (corte 1 paso 6b, 2026-12-10): P14 · la red final. Un perfil v1 sigue valiendo: rige «no hay CI».
CATALOGO.v2 = {
  ...CATALOGO.v1,
  P14: { pregunta: '¿Dónde corre la red final?', supuesto: 'no hay CI: la única red es el hook, y se saltea con --no-verify' },
};
// v3 (corte 1 paso 6d, 2026-12-10): P16 · el techo de costo. P15 está reservada para la junta (corte 3).
CATALOGO.v3 = {
  ...CATALOGO.v2,
  P16: { pregunta: '¿Cuánto puede costar una ficha?', supuesto: 'sin techo: se mide y se informa (scripts/costo.mjs), nunca se bloquea' },
};
// v4 (corte 1 paso 10, 2026-12-10): P17 · modelo y esfuerzo por fase (análisis §13.5, anexo §8).
CATALOGO.v4 = {
  ...CATALOGO.v3,
  P17: { pregunta: '¿Qué modelo y esfuerzo usa cada fase?', supuesto: 'la tabla de la plantilla: dev y setup en una sesión Opus (medium); plan y learn en fork con Sonnet; review en fork con el modelo de la sesión (Opus, o el de la ficha; high), y la corrección con Sonnet; las lecturas largas, en un subagente Haiku (en Claude, el agente x-lector)' },
};

const PERFIL = 'chasis/perfil.md';
const FUENTES = { siempre: 'chasis/regla/00-siempre.md', skills: 'chasis/regla/10-skills.md', bug: 'chasis/regla/20-bug.md' };

// Lo que existe para git: índice (tracked + staged) y sus directorios padres (M3).
const EN_GIT = new Set();
const DIRS_EN_GIT = new Set();
const ARCHIVOS_EN_GIT = [];
for (const f of execSync('git ls-files -z', { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)) {
  EN_GIT.add(f);
  ARCHIVOS_EN_GIT.push(f);
  let d = path.posix.dirname(f);
  while (d && d !== '.') { EN_GIT.add(d); DIRS_EN_GIT.add(d); d = path.posix.dirname(d); }
}

if (!EN_GIT.has(PERFIL)) {
  console.error(`perfil-check: sin \`${PERFIL}\` en git en ${ROOT} — ¿chasis anterior a v18? Ver la convergencia en el README del kit (x-setup). No pude medir.`);
  process.exit(2);
}

const texto = readFileSync(path.join(ROOT, PERFIL), 'utf8');

// ── A · cabecera y catálogo ───────────────────────────────────────────────────────────
const problemas = { A: [], B: [], C: [], D: [], E: [] };
const avisos = [];

const version = texto.match(/<!--[^>]*preguntas:\s*v(\d+)[^>]*-->/)?.[1];
let catalogo = null;
if (!version) problemas.A.push('la cabecera no declara `preguntas: vN` — no se sabe contra qué catálogo juzgar el perfil');
else if (!CATALOGO[`v${version}`]) problemas.A.push(`catálogo \`preguntas: v${version}\` desconocido para este gate (conoce: ${Object.keys(CATALOGO).join(', ')}) — ¿kit atrasado o perfil adelantado?`);
else catalogo = CATALOGO[`v${version}`];

// ── secciones ─────────────────────────────────────────────────────────────────────────
const lineas = texto.split('\n');
const secciones = []; // { id, titulo, desde, hasta }
for (const [i, l] of lineas.entries()) {
  const m = l.match(/^## (P\d+) · (.*)$/);
  if (m) secciones.push({ id: m[1], titulo: m[2].trim(), desde: i });
  else if (/^## /.test(l)) problemas.A.push(`línea ${i + 1}: \`${l.trim()}\` no es una pregunta del catálogo (las secciones son \`## P<n> · …\`)`);
}
for (const [k, s] of secciones.entries()) s.hasta = secciones[k + 1]?.desde ?? lineas.length;

const vistas = new Set();
for (const s of secciones) {
  if (catalogo && !catalogo[s.id]) problemas.A.push(`\`## ${s.id} · ${s.titulo}\` no es ninguna pregunta del catálogo v${version}`);
  if (vistas.has(s.id)) problemas.A.push(`\`${s.id}\` aparece dos veces — dos respuestas a la misma pregunta, sin árbitro`);
  vistas.add(s.id);
}
if (catalogo) {
  for (const [id, q] of Object.entries(catalogo)) {
    if (!vistas.has(id)) avisos.push(`${id} · ${q.pregunta} → rige supuesto: ${q.supuesto}`);
  }
}

// ── B · forma de cada sección (y de paso, lo que cada una responde, para el render) ────
// La cuarta forma es sólo de P1 (v38): la herramienta que corre setup es un hecho de la corrida, no una ruta.
const SETUP_CORRIO = /^detectado: setup corrió en \S/;
const FUENTE_OK = /^(detectado en `[^`]+`|respondido por .+,\s*\d{4}-\d{2}-\d{2}|supuesto conservador vigente|detectado: setup corrió en \S)/;
const respuestas = {}; // id → { modo, texto, extras[], fuente }
for (const s of secciones) {
  const cuerpo = lineas.slice(s.desde + 1, s.hasta);
  const idx = (re) => cuerpo.map((l, i) => (re.test(l) ? i : -1)).filter((i) => i >= 0);
  const iR = idx(/^- \*\*Respuesta:\*\*/);
  const iS = idx(/^- \*\*Supuesto:\*\*/);
  const fuentes = cuerpo.filter((l) => /^- \*\*Fuente:\*\*/.test(l));
  if (iR.length + iS.length === 0) problemas.B.push(`${s.id}: sin \`Respuesta\` ni \`Supuesto\` — un hueco; lo que no se sabe se escribe como Supuesto`);
  if (iR.length && iS.length) problemas.B.push(`${s.id}: tiene \`Respuesta\` Y \`Supuesto\` — ambigüedad: ¿cuál rige?`);
  if (iR.length > 1 || iS.length > 1) problemas.B.push(`${s.id}: más de una \`Respuesta\`/\`Supuesto\``);
  let fuente = null;
  if (fuentes.length !== 1) problemas.B.push(`${s.id}: ${fuentes.length === 0 ? 'sin' : 'más de una'} \`Fuente\` — una respuesta sin procedencia vale lo que un {{…}} relleno con el ejemplo`);
  else {
    fuente = fuentes[0].replace(/^- \*\*Fuente:\*\*\s*/, '').trim();
    if (!FUENTE_OK.test(fuente)) problemas.B.push(`${s.id}: \`Fuente: ${fuente.slice(0, 50)}\` no es ninguna de las formas (detectado en \`<ruta>\` · respondido por <quién>, <fecha> · supuesto conservador vigente · en P1, detectado: setup corrió en <herramienta>)`);
    else if (SETUP_CORRIO.test(fuente) && s.id !== 'P1') problemas.B.push(`${s.id}: \`detectado: setup corrió en …\` sólo vale para P1 (la herramienta que corre setup); acá va detectado en \`<ruta>\``);
    else if (iR.length && /^supuesto conservador vigente/.test(fuente)) problemas.B.push(`${s.id}: una \`Respuesta\` con \`Fuente: supuesto conservador vigente\` se contradice — o es Supuesto, o dice quién la respondió`);
  }
  // lo que responde: la línea del bullet + sus continuaciones (indentadas); las sub-viñetas son extras
  const i0 = iR[0] ?? iS[0];
  if (i0 !== undefined) {
    const modo = iR.length ? 'Respuesta' : 'Supuesto';
    let textoR = cuerpo[i0].replace(/^- \*\*(Respuesta|Supuesto):\*\*\s*/, '').trim();
    const extras = [];
    for (let j = i0 + 1; j < cuerpo.length && /^\s+\S/.test(cuerpo[j]); j++) {
      const l = cuerpo[j];
      if (/^\s+-\s/.test(l)) extras.push(l.trim().replace(/^-\s*/, ''));
      else if (!extras.length) textoR = `${textoR} ${l.trim()}`.trim();
    }
    respuestas[s.id] = { modo, texto: textoR, extras, fuente };
  }
}

// ── C y E · sobre el cuerpo sin code fences ────────────────────────────────────────────
const ANCLAS = new Set([...DIRS_EN_GIT].filter((d) => !d.includes('/')));
const EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.md', '.mdc', '.json', '.yml', '.yaml'];
const existeRuta = (rel) => {
  const limpio = rel.replace(/\/$/, '');
  return EN_GIT.has(limpio) || EXTS.some((e) => EN_GIT.has(limpio + e));
};
const NIEGA = /no\s+exist|no\s+tien|no\s+hay|inexistente|todav[íi]a\s+no|eliminad|borrad/i;

const sinFences = texto.replace(/```[\s\S]*?```/g, (b) => b.split('\n').map(() => '').join('\n'));
for (const [i, linea] of sinFences.split('\n').entries()) {
  const n = i + 1;
  // `{{…}}` es hueco aun entre backticks (caso 15); PENDIENTE y TODO sólo como palabra suelta: dentro de
  // código inline son un nombre (`_docs/TODO.md`), y un repo se llama como quiere (caso 33).
  const hueco = linea.match(/\{\{[^}]*\}\}/)?.[0] ?? linea.replace(/`[^`\n]*`/g, '').match(/\bPENDIENTE\b|\bTODO\b/)?.[0];
  if (hueco) problemas.E.push(`línea ${n}: \`${hueco}\` — lo que no se sabe se escribe como Supuesto, no como hueco`);

  if (NIEGA.test(linea.replace(/`[^`\n]+`/g, ''))) continue;
  for (const m of linea.matchAll(/`([^`\n]+)`/g)) {
    const cita = m[1].trim();
    if (/[\s*{<>|]|:\/\/|\.\.\./.test(cita)) continue; // comando, glob, placeholder, URL o elipsis
    if (!cita.includes('/') || cita.startsWith('/') || cita.startsWith('~') || cita.startsWith('..')) continue;
    if (!ANCLAS.has(cita.split('/')[0])) continue; // sin ancla en la raíz: no verificable, no se inventa
    if (!existeRuta(cita)) problemas.C.push(`línea ${n}: \`${cita}\` no existe en git`);
  }
}

// ── el render ─────────────────────────────────────────────────────────────────────────
// glob mínimo: `**`, `*`, `?`, `{a,b}`. Suficiente para `paths` y `globs`; sin dependencias.
const globARegex = (g) => new RegExp(`^${g
  .replace(/[.+^$()|[\]\\]/g, '\\$&')
  .replace(/\{([^}]+)\}/g, (_, alts) => `(?:${alts.split(',').map((a) => a.trim()).join('|')})`)
  .replace(/\*\*\//g, '\u0000')
  .replace(/\*\*/g, '\u0001')
  .replace(/\*/g, '[^/]*')
  .replace(/\?/g, '[^/]')
  .replace(/\u0000/g, '(?:.*/)?')
  .replace(/\u0001/g, '.*')}$`);
const matcheaAlgo = (glob) => { const re = globARegex(glob); return ARCHIVOS_EN_GIT.some((f) => re.test(f)); };

const leerFuente = (rel) => (EN_GIT.has(rel) ? readFileSync(path.join(ROOT, rel), 'utf8') : null);
const sinCabecera = (src) => src.replace(/^<!--[\s\S]*?-->\n/, '');
const marcaDe = (src) => src.match(/chasis-kit v(\d+)/)?.[1] ?? '?';

const dice = (id) => {
  const r = respuestas[id];
  if (!r) return `rige supuesto: ${catalogo?.[id]?.supuesto ?? 'sin catálogo'}`;
  return r.modo === 'Respuesta' ? `${r.texto} _(${r.fuente})_` : `rige supuesto: ${r.texto}`;
};
const extrasDe = (id) => (respuestas[id]?.extras ?? []).map((e) => `  - ${e}`);

// el nombre: el H1 del perfil (`# Perfil de \`X\``) manda; si no, P0; si no, el directorio. Así el render
// es determinista para la misma fuente (el espejo del kit se compara con un render en otra carpeta).
const nombreRepo = texto.match(/^# Perfil de `([^`]+)`/m)?.[1]
  ?? (respuestas.P0?.modo === 'Respuesta' ? respuestas.P0.texto.replace(/`/g, '') : path.basename(ROOT));
const confirmado = (texto.match(/Confirmado por:\s*(.+)$/m)?.[1]?.trim() ?? '<sin confirmar>').replace(/\.$/, '');

// P1 se lee por mención (v35): una herramienta cuenta si alguna de sus menciones no tiene una negación antes,
// dentro de la misma frase. «Claude Code. No hay `.cursor/` ni otra herramienta.» renderizaba Cursor con la
// regex sobre el texto entero (integral-kit-negocio, 2026-12-10). Los puntos dentro de código inline no cortan
// la frase: `.cursor/` es un nombre.
const mencionaSinNegar = (texto, h) => {
  const limpio = texto.replace(/`[^`\n]*`/g, (s) => s.replace(/[.;:,]/g, ' '));
  return limpio.split(/[.;:,](?=\s|$)|\s[—–]\s/).some((frase) => {
    const re = new RegExp(h, 'ig');
    let m;
    while ((m = re.exec(frase))) {
      const antes = frase.slice(0, m.index);
      if (!/(^|[^\wáéíóúñ])(no|ni|sin|ning[uú]n[ao]?)(?![\wáéíóúñ])/i.test(antes) && !NIEGA.test(antes)) return true;
    }
    return false;
  });
};

// herramientas de P1: por respuesta; si rige supuesto, por las carpetas de reglas que ya están en git
const herramientas = (() => {
  if (PARA) return ['claude', 'cursor'].filter((h) => PARA.includes(h));
  const r = respuestas.P1;
  if (r?.modo === 'Respuesta') return ['claude', 'cursor'].filter((h) => mencionaSinNegar(r.texto, h));
  return [DIRS_EN_GIT.has('.claude/rules') && 'claude', DIRS_EN_GIT.has('.cursor/rules') && 'cursor'].filter(Boolean);
})();

// zonas de P8: sub-viñetas «`dir/` — qué manda ahí»
const zonas = respuestas.P8?.modo === 'Respuesta'
  ? respuestas.P8.extras.map((e) => e.match(/^`([^`]+)`\s*[—–-]\s*(.+)$/)).filter(Boolean)
    .map((m) => ({ dir: m[1].replace(/\/$/, ''), texto: m[2].trim(), slug: m[1].replace(/\/$/, '').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() }))
  : [];

const gates = respuestas.P2?.modo === 'Respuesta' ? respuestas.P2.texto : 'ninguno declarado (P2 por supuesto)';

function bloque() {
  const huecos = [];
  if (respuestas.P2?.modo !== 'Respuesta') huecos.push('ningún gate declarado: nada se cierra como verificado hasta responder P2');
  if (respuestas.P6?.modo !== 'Respuesta') huecos.push('hooks no cableados: los gates corren a mano y nada frena un commit');
  if (respuestas.P7?.modo !== 'Respuesta') huecos.push('sin bóveda declarada: los gates de docs no tienen qué trinquetear');
  if (respuestas.P14?.modo !== 'Respuesta') huecos.push('sin CI (P14): la única red es el hook, y se saltea con `--no-verify`; lo que entra a la rama base sin pasar por las redes no lo ve nadie');
  const filas = [
    ...zonas.map((z) => `| \`${z.dir}/\` | ${gates} · regla \`30-zona-${z.slug}\` |`),
    ...(zonas.length ? [] : [`| la raíz (una sola zona) | ${gates} |`]),
    '| `.claude/`, `.cursor/`, `.githooks/` | `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` |',
    '| `chasis/` | `node scripts/perfil-check.mjs` |',
    `| el commit y la rama base | hook: las redes de \`.githooks/chasis-pre-commit\` (P6) · CI: ${respuestas.P14?.modo === 'Respuesta' ? `\`node scripts/chasis-ci.mjs\` en ${respuestas.P14.texto}` : 'ninguno (P14 por supuesto)'} |`,
  ];
  return [
    `<!-- perfil:inicio · generado desde chasis/perfil.md (preguntas: v${version}) — no editar a mano: editá el perfil y corré node scripts/perfil-check.mjs --render -->`,
    `## Lo que este repo responde — perfil de \`${nombreRepo}\``,
    '',
    `Confirmado por: ${confirmado}. Lo que «rige supuesto» no lo respondió nadie: el agente lo dice en la primera línea cuando lo usa.`,
    '',
    `- **Uso del espacio (P12):** ${dice('P12')}`,
    `- **Convención de nombres (P13):** ${dice('P13')}`,
    `- **Agentes (P1):** ${dice('P1')}`,
    `- **Gates (P2):** ${dice('P2')}`,
    ...extrasDe('P2'),
    `- **Fuente de estado (P3):** ${dice('P3')} · **marca de bloqueo (P4):** ${dice('P4')}`,
    `- **Git (P5):** ${dice('P5')}`,
    `- **Hooks (P6):** ${dice('P6')}`,
    `- **Docs (P7):** ${dice('P7')}`,
    `- **Zonas (P8):** ${zonas.length ? `${zonas.length}, cada una con su regla:` : dice('P8')}`,
    ...zonas.map((z) => `  - \`${z.dir}/\` → \`30-zona-${z.slug}\` — ${z.texto}`),
    `- **Invariantes del repo (P9):** ${dice('P9')}`,
    ...extrasDe('P9'),
    `- **Qué puedo ejecutar (P10):** ${dice('P10')}`,
    ...extrasDe('P10'),
    `- **Versionado y binarios (P11):** ${dice('P11')}`,
    `- **Red final (P14):** ${dice('P14')}`,
    `- **Costo (P16):** ${dice('P16')}`,
    `- **Modelo y esfuerzo por fase (P17):** ${dice('P17')} Si la fase no corre así, frená y avisá antes de empezar (en Claude, el hook \`p17-fase\` lo hace en las fases con skill).`,
    '',
    '### Capas y huecos conscientes',
    '',
    'Un hueco escrito es una decisión; uno sin escribir es un verde que miente (stockflow, 2026-12-03).',
    '',
    '| Capa | Gate que la mira |',
    '| :--- | :--- |',
    ...filas,
    '',
    `- **Huecos:** ${huecos.length ? huecos.join('; ') : 'ninguno declarado por supuesto; los que haya van acá, con fecha'}.`,
    '<!-- perfil:fin -->',
    '',
  ].join('\n');
}

const generado = (v, fuente) => `<!-- chasis-kit v${v} · GENERADO por node scripts/perfil-check.mjs --render desde ${fuente} y chasis/perfil.md. No editar a mano: editá la fuente o el perfil y re-renderizá. -->`;
const frontCursor = (desc, modo) => ['---', `description: ${desc}`, ...modo, '---'].join('\n');

function esperados() {
  const out = {};
  const siempre = leerFuente(FUENTES.siempre);
  if (!siempre) return { out, sinFuente: FUENTES.siempre };
  const v = marcaDe(siempre);
  const cuerpo = sinCabecera(siempre).trimEnd();
  const entero = `${generado(v, FUENTES.siempre)}\n${cuerpo}\n\n${bloque()}`;
  for (const h of herramientas) {
    if (h === 'claude') {
      out['.claude/rules/00-chasis.md'] = entero;
      const skills = leerFuente(FUENTES.skills);
      // `.cursor/**` sólo si Cursor es una herramienta de P1: en un repo Claude-only sería un glob
      // muerto (F de contexto-check). Determinista desde P1, no desde git: el render tiene que dar
      // lo mismo antes y después de escribir (visto en el espejo del kit, 2026-12-10).
      const pathsSkills = ['.claude/**', ...(herramientas.includes('cursor') ? ['.cursor/**'] : []), 'chasis/**'];
      if (skills) out['.claude/rules/10-skills.md'] = `---\npaths:\n${pathsSkills.map((c) => `  - "${c}"`).join('\n')}\n---\n${generado(marcaDe(skills), FUENTES.skills)}\n${sinCabecera(skills).trimEnd()}\n`;
      const bug = leerFuente(FUENTES.bug);
      if (bug) {
        const candidatos = ['**/*.spec.*', '**/*.test.*', '**/__tests__/**', 'docs/INCIDENCIAS/**'].filter(matcheaAlgo);
        if (candidatos.length) out['.claude/rules/20-bug.md'] = `---\npaths:\n${candidatos.map((c) => `  - "${c}"`).join('\n')}\n---\n${generado(marcaDe(bug), FUENTES.bug)}\n${sinCabecera(bug).trimEnd()}\n`;
      }
      for (const z of zonas) out[`.claude/rules/30-zona-${z.slug}.md`] = `---\npaths:\n  - "${z.dir}/**"\n---\n${generado(v, 'chasis/perfil.md §P8')}\n# Zona \`${z.dir}/\`\n\n${z.texto}\n`;
    }
    if (h === 'cursor') {
      out['.cursor/rules/00-chasis.mdc'] = `${frontCursor(`Chasis de ${nombreRepo} — la única regla siempre cargada: gates, invariantes, git, perfil.`, ['alwaysApply: true'])}\n${entero}`;
      for (const z of zonas) out[`.cursor/rules/30-zona-${z.slug}.mdc`] = `${frontCursor(`Zona ${z.dir}/ — ${z.texto.slice(0, 80)}`, [`globs: "${z.dir}/**"`, 'alwaysApply: false'])}\n${generado(v, 'chasis/perfil.md §P8')}\n# Zona \`${z.dir}/\`\n\n${z.texto}\n`;
    }
  }
  return { out };
}

const ES_GENERADO = /GENERADO por node scripts\/perfil-check\.mjs/;
const { out: ESPERADOS, sinFuente } = esperados();
const totalABCE = problemas.A.length + problemas.B.length + problemas.C.length + problemas.E.length;

if (RENDER) {
  if (totalABCE) {
    console.error('perfil-check --render: el perfil tiene problemas (A/B/C/E); no renderizo un perfil que miente. Corré sin --render para verlos.');
    process.exit(1);
  }
  if (sinFuente) { console.error(`perfil-check --render: falta la fuente \`${sinFuente}\` en git — ¿se instaló chasis/regla/?`); process.exit(2); }
  if (!herramientas.length) console.error('perfil-check --render: P1 rige por supuesto y no hay .claude/rules ni .cursor/rules en git — no sé para qué herramienta renderizar; nada escrito. Decilo con `--para claude,cursor` o respondé P1.');
  for (const [rel, contenido] of Object.entries(ESPERADOS)) {
    mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true });
    writeFileSync(path.join(ROOT, rel), contenido);
    console.log(`render → ${rel}`);
  }
  console.log(`\n✅ render: ${Object.keys(ESPERADOS).length} archivo(s) para ${herramientas.join(' y ') || 'ninguna herramienta'}. El render agrega, nunca borra: un generado que ya no corresponde lo marca el chequeo D.`);
  process.exit(0);
}

// ── D · lo generado es igual al render ─────────────────────────────────────────────────
if (sinFuente) avisos.push(`D no medido: falta \`${sinFuente}\` en git (¿chasis anterior al corte 1?)`);
else {
  for (const [rel, contenido] of Object.entries(ESPERADOS)) {
    const abs = path.join(ROOT, rel);
    if (!existsSync(abs)) problemas.D.push(`falta \`${rel}\` — corré \`node scripts/perfil-check.mjs --render\``);
    else if (readFileSync(abs, 'utf8') !== contenido) problemas.D.push(`\`${rel}\` difiere del render — ¿editada a mano, o el perfil cambió sin re-renderizar? Corré \`node scripts/perfil-check.mjs --render\``);
  }
  for (const dir of ['.claude/rules', '.cursor/rules']) {
    const abs = path.join(ROOT, dir);
    if (!existsSync(abs)) continue;
    for (const f of readdirSync(abs)) {
      const rel = `${dir}/${f}`;
      if (ESPERADOS[rel] || !EN_GIT.has(rel)) continue;
      if (ES_GENERADO.test(readFileSync(path.join(abs, f), 'utf8'))) problemas.D.push(`\`${rel}\` es un generado huérfano: el perfil ya no lo produce (¿una zona que salió de P8, o una herramienta que salió de P1?) — borralo`);
    }
  }
}

// ── F · las skills y los agentes dicen lo que dice P17 (anexo §8: avisar, no renderizar) ──
// La tabla de P17 es la fuente; el frontmatter de cada skill (`model`, `effort`, `context`), su forma
// ejecutable. Nada lo reescribe: si difieren, rojo con la línea a corregir. «el de la sesión» = sin
// `model`; «fork» = `context: fork`, cualquier otra forma de correr = sin `context`. Una skill de la
// tabla que no está en git no se mide.
// v41 (ficha 1 de las correcciones del 2026-12-11): «subagente» en «Cómo corre» = la fila nombra un
// agente, `.claude/agents/<nombre>.md`, y se le comparan `model` y `effort` (un agente no lleva `context`).
// Y la tabla es el INVENTARIO de lo que corre aparte: una skill con `context: fork` o un agente que no
// tiene su fila es rojo, porque sin `model` hereda el de la sesión (doc oficial de subagentes, 2026-12-11:
// «runs on the same model as the conversation that starts it») y nadie lo ve. Sin ninguna fila en la
// tabla (P17 sin sección, o respondida en prosa) no hay inventario que exigir: no se mide.
problemas.F = [];
// El frontmatter como lo lee quien lo ejecuta: fin de línea CRLF o LF, y el valor con o sin comillas (revisión
// de la ficha 1, Bug 1: `context: "fork"` o un checkout con autocrlf escondían un fork sin fila, y ponían en
// rojo falso a uno que coincidía). `null` = está en git y no en disco: no se mide (Bug 2: era un ENOENT con traza).
const frontmatter = (rel) => {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return null;
  return Object.fromEntries((readFileSync(abs, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '')
    .split('\n').map((l) => l.match(/^([a-zA-Z-]+):\s*(.*)$/)).filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^(["'])(.*)\1$/, '$2').trim()]));
};
const p17 = texto.match(/^## P17 ·[^\n]*\n([\s\S]*?)(?=^## P\d+ ·|(?![\s\S]))/m)?.[1] ?? '';
const filasP17 = [...p17.matchAll(/^\| [^|]+ \| `([a-z0-9-]+)` \| ([^|]+) \| `([a-z]+)` \| ([^|]+) \|$/gm)]
  .map(([, nombre, modelo, esfuerzo, corre]) => ({ nombre, modelo, esfuerzo, corre: corre.trim() }));
for (const { nombre, modelo, esfuerzo, corre } of filasP17) {
  const agente = corre === 'subagente';
  const rel = agente ? `.claude/agents/${nombre}.md` : `.claude/skills/${nombre}/SKILL.md`;
  const fm = EN_GIT.has(rel) ? frontmatter(rel) : null;
  if (!fm) continue;
  // «`opus` (sesión)» o «el de la sesión»: sin `model` en el frontmatter (v36: el de la sesión lo controla p17-fase)
  const quiere = { model: /\(sesión\)/.test(modelo) ? undefined : modelo.trim().match(/^`([^`]+)`$/)?.[1], effort: esfuerzo, context: corre === 'fork' ? 'fork' : undefined };
  for (const k of agente ? ['model', 'effort'] : ['model', 'effort', 'context']) {
    if (fm[k] === quiere[k]) continue;
    const tiene = fm[k] === undefined ? `sin \`${k}\`` : `${k}: ${fm[k]}`;
    const poner = quiere[k] === undefined ? `sin \`${k}\` (borrá la línea)` : `\`${k}: ${quiere[k]}\``;
    problemas.F.push(`\`${rel}\` dice ${tiene}; P17 pide ${poner} — editá el frontmatter, o respondé P17 distinto`);
  }
}
if (filasP17.length) {
  // La fila de un agente es una fila «subagente»: una de fork con su mismo nombre nombra una skill, no a él.
  const conFila = { skill: new Set(filasP17.filter((f) => f.corre !== 'subagente').map((f) => f.nombre)), agente: new Set(filasP17.filter((f) => f.corre === 'subagente').map((f) => f.nombre)) };
  for (const rel of ARCHIVOS_EN_GIT) {
    const skill = rel.match(/^\.claude\/skills\/([^/]+)\/SKILL\.md$/)?.[1];
    const agente = rel.match(/^\.claude\/agents\/([^/]+)\.md$/)?.[1];
    if (!skill && !agente) continue;
    const fm = frontmatter(rel);
    if (!fm) continue; // en git y no en disco: no se mide
    if (skill ? fm.context !== 'fork' || conFila.skill.has(skill) : conFila.agente.has(agente)) continue;
    const hereda = fm.model ? '' : ' con el modelo de la sesión';
    const fila = `| <fase> | \`${skill ?? agente}\` | \`<modelo>\` | \`<esfuerzo>\` | ${skill ? 'fork' : 'subagente'} |`;
    problemas.F.push(`\`${rel}\` corre aparte${hereda} y no tiene fila en P17 — agregale su fila a la tabla de P17 (\`${fila}\`)${fm.model ? '' : ' y un `model:` al frontmatter'}`);
  }
}

// ── informe ───────────────────────────────────────────────────────────────────────────
console.log(`perfil-check · raíz: ${ROOT} · ${PERFIL} · catálogo ${version ? `v${version}` : '?'} · ${secciones.length} pregunta(s) · render para ${herramientas.join(' y ') || 'nadie (P1 sin respuesta y sin carpetas de reglas)'}`);
const TITULOS = {
  A: 'Catálogo — cabecera o secciones que no son del catálogo',
  B: 'Forma — Respuesta/Supuesto/Fuente mal declaradas',
  C: 'Punteros rotos — rutas citadas que no existen en git',
  D: 'Render — la regla generada no es igual al render del perfil',
  E: 'Huecos — {{…}}, PENDIENTE o TODO fuera de code fence',
  F: 'Skills y agentes — el frontmatter no dice lo que pide P17, o algo corre aparte sin fila en P17',
};
let total = 0;
for (const k of ['A', 'B', 'C', 'D', 'E', 'F']) {
  if (!problemas[k].length) continue;
  total += problemas[k].length;
  console.log(`\n${k} · ${TITULOS[k]}: ${problemas[k].length}`);
  for (const p of problemas[k]) console.log(`   ${p}`);
}
if (avisos.length) {
  console.log(`\n— · Avisos (no es rojo): ${avisos.length}`);
  for (const a of avisos) console.log(`   ${a}`);
  console.log('   → las preguntas sin sección rigen por su supuesto conservador; se responden al converger (x-setup).');
}
if (total === 0) {
  console.log(`\n✅ perfil: ${secciones.length} preguntas · ${Object.keys(ESPERADOS).length} regla(s) generada(s) al día · 0 problemas${avisos.length ? ` · ${avisos.length} aviso(s)` : ''}.`);
  process.exit(0);
}
console.log(`\n❌ perfil: ${total} problema(s). El perfil miente, tiene huecos o la regla generada quedó vieja: corregilo, no al agente.`);
process.exit(1);
