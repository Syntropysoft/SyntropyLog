// chasis-kit v41
/**
 * Tests de `perfil-check.mjs` — con `node:test`, contra un repo Git efímero por caso.
 *
 *   node --test scripts/perfil-check.spec.mjs
 *
 * El perfil (`chasis/perfil.md`) reemplaza los `{{…}}` del molde por preguntas con respuesta o
 * supuesto conservador (diseño del corte 1, 2026-11-08, §4 y §6). El gate verifica que el perfil
 * no MIENTA: catálogo conocido (A), forma fija (B), rutas que existen en git (C), sin huecos (E).
 * Las preguntas ausentes no son rojo: rigen por su supuesto y se listan (aviso, exit 0).
 *
 * Caso 1 usa la plantilla REAL del kit (`copiar/chasis/perfil.md`): si la plantilla deja de pasar
 * su propio gate, el kit instala un perfil que miente el día uno.
 *
 * Rojo primero: este archivo se escribió antes que el gate (2026-12-10) y se vio fallar entero.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
// Los casos que prueban el ESPEJO del kit (copiar/ contra su propia plantilla) sólo valen adentro del kit: en un
// repo instalado, chasis/ y .claude/ son los del repo (integral-kit-negocio, 2026-12-10: 4 casos en rojo). Se
// saltean diciéndolo, como el caso del hook del kit en pre-commit.spec.
const EN_EL_KIT = path.basename(REPO_ROOT) === 'copiar' && fs.existsSync(path.join(REPO_ROOT, '..', 'VERSION'));
const SOLO_KIT = { skip: !EN_EL_KIT && 'prueba el espejo copiar/ del kit: fuera del kit no aplica' };
const CHECKER = path.join(REPO_ROOT, 'scripts', 'perfil-check.mjs');
const PLANTILLA = fs.readFileSync(path.join(REPO_ROOT, 'chasis', 'perfil.md'), 'utf8');

const tempDirs = [];
after(() => {
  for (const d of tempDirs) fs.rmSync(d, { recursive: true, force: true });
});

function git(cwd, args) {
  execFileSync(
    'git',
    ['-c', 'commit.gpgsign=false', '-c', 'user.email=fixture@convertix.local', '-c', 'user.name=fixture', ...args],
    { cwd, stdio: 'pipe' },
  );
}

function escribir(dir, rel, contenido) {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contenido);
}

// Lo escrito se VERSIONA: el criterio del gate es git, no el disco (M3). `sinVersionar` escribe después.
function crearFixture(archivos = {}, { sinVersionar = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-check-fixture-'));
  tempDirs.push(dir);
  git(dir, ['init', '-q']);
  for (const [rel, contenido] of Object.entries(archivos)) escribir(dir, rel, contenido);
  if (Object.keys(archivos).length) {
    git(dir, ['add', '-A']);
    git(dir, ['commit', '-qm', 'fixture']);
  }
  for (const [rel, contenido] of Object.entries(sinVersionar)) escribir(dir, rel, contenido);
  return dir;
}

function correr(cwd, args = []) {
  const r = spawnSync(process.execPath, [CHECKER, ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}

// Un perfil mínimo sano: la cabecera y una sección por pregunta, construido a partir de piezas.
const CABECERA = [
  '<!-- chasis-kit v22 · perfil del repo · preguntas: v1 -->',
  '# Perfil de `fixture`',
  '',
  '> Respuestas + supuestos vigentes. Confirmado por: fixture, 2026-12-10.',
  '',
].join('\n');
const seccion = (p, titulo, lineas) => [`## ${p} · ${titulo}`, '', ...lineas, ''].join('\n');
const SUPUESTO = (p, titulo, texto) => seccion(p, titulo, [
  `- **Supuesto:** ${texto}`,
  '- **Fuente:** supuesto conservador vigente (sin responder)',
  '- **Habilita:** nada hasta responder',
]);
// Las 14 preguntas del catálogo v1, todas por supuesto: lo que una instalación limpia tiene el día uno.
const TODAS = [
  ['P0', '¿Cómo se llama el repo?', 'el nombre del directorio raíz'],
  ['P1', '¿Para qué agentes se instala?', 'obligatoria, sin supuesto: x-setup la pregunta'],
  ['P2', '¿Cómo se verifica que una tarea salió bien?', 'ningún gate declarado: nada se cierra como verificado'],
  ['P3', '¿Dónde viven las fichas?', 'no hay: x-plan y x-dev frenan en pre-flight'],
  ['P4', '¿Marca de ficha bloqueada?', 'la palabra bloqueada'],
  ['P5', '¿Rama base y flujo de ramas?', 'el agente no pushea a ninguna rama'],
  ['P6', '¿Cómo se cablean los hooks?', 'no cableados: los gates corren a mano'],
  ['P7', '¿Dónde vive la documentación?', 'se deriva de P12'],
  ['P8', '¿Qué zonas tiene el espacio de trabajo?', 'una sola zona, la raíz'],
  ['P9', '¿Qué invariantes cuestan caro?', 'ninguna más que las genéricas'],
  ['P10', '¿Qué puede ejecutar el agente?', 'lista blanca mínima'],
  ['P11', '¿Qué se versiona?', 'git sólo guarda texto'],
  ['P12', '¿Para qué se va a usar este espacio?', 'obligatoria, sin supuesto: esquema de referencia hasta responder'],
  ['P13', '¿Qué convención de organización ya usás?', 'la que ya existe'],
];
const perfilCon = (reemplazos = {}, { quitar = [] } = {}) =>
  CABECERA + TODAS.filter(([p]) => !quitar.includes(p)).map(([p, t, s]) => reemplazos[p] ?? SUPUESTO(p, t, s)).join('\n');

describe('perfil-check', () => {
  test('1 · verde: la plantilla REAL del kit pasa su propio gate, sin avisos', SOLO_KIT, () => {
    const dir = crearFixture({ 'chasis/perfil.md': PLANTILLA });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
    assert.doesNotMatch(out, /rige supuesto/);
  });

  test('2 · no pude medir: sin chasis/perfil.md → 2, y dice que puede ser un chasis anterior a v18', () => {
    const dir = crearFixture({ 'README.md': '# repo\n' });
    const { code, out } = correr(dir);
    assert.equal(code, 2, out);
    assert.match(out, /anterior a v18/);
  });

  test('3 · no pude medir: el perfil existe en disco pero NO en git → 2 (M3: para el clon no existe)', () => {
    const dir = crearFixture({ 'README.md': '# repo\n' }, { sinVersionar: { 'chasis/perfil.md': perfilCon() } });
    const { code, out } = correr(dir);
    assert.equal(code, 2, out);
    assert.match(out, /git/);
  });

  test('4 · rojo A: catálogo de preguntas desconocido (`preguntas: v7`)', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon().replace('preguntas: v1', 'preguntas: v7') });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /A · /);
    assert.match(out, /v7/);
  });

  test('5 · rojo A: cabecera sin `preguntas: vN` — no se sabe contra qué catálogo juzgar', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon().replace(' · preguntas: v1', '') });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /A · /);
  });

  test('6 · rojo A: una sección que no es ninguna pregunta del catálogo (`## P99 ·`)', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon() + SUPUESTO('P99', '¿Inventada?', 'nada') });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /P99/);
  });

  test('7 · rojo B: una sección con Respuesta Y Supuesto — ambigüedad', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P4: seccion('P4', '¿Marca de ficha bloqueada?', ['- **Respuesta:** ⛔', '- **Supuesto:** la palabra bloqueada', '- **Fuente:** respondido por fixture, 2026-12-10']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /B · /);
    assert.match(out, /P4/);
  });

  test('8 · rojo B: una sección sin Respuesta ni Supuesto — un hueco', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P4: seccion('P4', '¿Marca de ficha bloqueada?', ['- **Fuente:** supuesto conservador vigente']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /B · /);
  });

  test('9 · rojo B: Fuente libre («me lo dijo Juan») — una respuesta sin procedencia vale lo que un {{…}} relleno', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P4: seccion('P4', '¿Marca de ficha bloqueada?', ['- **Respuesta:** ⛔', '- **Fuente:** me lo dijo Juan']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /B · /);
    assert.match(out, /Fuente/);
  });

  test('10 · rojo B: sección sin Fuente', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P4: seccion('P4', '¿Marca de ficha bloqueada?', ['- **Respuesta:** ⛔']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /B · /);
  });

  test('11 · rojo B: una Respuesta cuya Fuente es «supuesto conservador vigente» — se contradice', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P4: seccion('P4', '¿Marca de ficha bloqueada?', ['- **Respuesta:** ⛔', '- **Fuente:** supuesto conservador vigente']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /B · /);
  });

  test('12 · verde: Respuesta con las dos fuentes válidas (detectado en, respondido por) y rutas reales', () => {
    const dir = crearFixture({
      '.github/workflows/ci.yml': 'jobs: {}\n',
      'docs/BACKLOG.md': '# backlog\n',
      'chasis/perfil.md': perfilCon({
        P2: seccion('P2', '¿Cómo se verifica?', ['- **Respuesta:** `npm test`', '- **Fuente:** detectado en `.github/workflows/ci.yml`, 2026-12-10']),
        P3: seccion('P3', '¿Dónde viven las fichas?', ['- **Respuesta:** `docs/BACKLOG.md`', '- **Fuente:** respondido por fixture, 2026-12-10']),
      }),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('13 · rojo C: la Fuente cita una ruta que no existe en git (`.github/` existe, el workflow no)', () => {
    const dir = crearFixture({
      '.github/CODEOWNERS': '* @fixture\n',
      'chasis/perfil.md': perfilCon({
        P2: seccion('P2', '¿Cómo se verifica?', ['- **Respuesta:** `npm test`', '- **Fuente:** detectado en `.github/workflows/ci.yml`, 2026-12-10']),
      }),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /C · /);
    assert.match(out, /ci\.yml/);
  });

  test('14 · verde: una ruta sin ancla en la raíz no se juzga (`docs/INDICE.md` sin `docs/`): no verificable, no inventado', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P7: seccion('P7', '¿Dónde vive la documentación?', ['- **Supuesto:** se crea la mínima: `docs/INDICE.md`', '- **Fuente:** supuesto conservador vigente']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('15 · rojo E: un `{{…}}` suelto — lo que no se sabe se escribe como Supuesto, no como hueco', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P5: seccion('P5', '¿Rama base?', ['- **Respuesta:** `{{RAMA_BASE}}`', '- **Fuente:** respondido por fixture, 2026-12-10']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /E · /);
  });

  test('16 · rojo E: un `TODO` suelto fuera de code fence', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P5: seccion('P5', '¿Rama base?', ['- **Respuesta:** develop — TODO: confirmar con el equipo', '- **Fuente:** respondido por fixture, 2026-12-10']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /E · /);
    assert.match(out, /TODO/);
  });

  test('17 · verde: `{{…}}` y TODO dentro de un code fence son ejemplo, no hueco', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({
      P5: seccion('P5', '¿Rama base?', ['- **Respuesta:** develop', '- **Fuente:** respondido por fixture, 2026-12-10', '', '```', 'antes decía {{RAMA_BASE}} y TODO', '```']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('18 · aviso, exit 0: una pregunta del catálogo ausente rige por su supuesto y se lista (§4.4)', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({}, { quitar: ['P10'] }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
    assert.match(out, /P10/);
    assert.match(out, /rige supuesto/);
  });

  test('19 · verde: la misma pregunta con el título abreviado — el NÚMERO identifica, el texto no se compara', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon({ P4: SUPUESTO('P4', 'bloqueo', 'la palabra bloqueada') }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('20 · rojo A: la MISMA pregunta dos veces — dos secciones P4', () => {
    const dir = crearFixture({ 'chasis/perfil.md': perfilCon() + SUPUESTO('P4', '¿Marca?', 'otra') });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /P4/);
  });

  // ── paso 3 del corte 1: render de la regla ENTERA y chequeo D ─────────────────────────────
  // La fuente del genérico vive en chasis/regla/ (del kit) y el perfil en chasis/perfil.md; el
  // render escribe .claude/rules/*.md y .cursor/rules/*.mdc enteras. Rojo primero (2026-12-10).
  const REGLA_FUENTE = Object.fromEntries(
    fs.readdirSync(path.join(REPO_ROOT, 'chasis', 'regla')).map((f) => [`chasis/regla/${f}`, fs.readFileSync(path.join(REPO_ROOT, 'chasis', 'regla', f), 'utf8')]),
  );
  const CON_P1 = (quien) => seccion('P1', '¿Para qué agentes?', [`- **Respuesta:** ${quien}`, '- **Fuente:** respondido por fixture, 2026-12-10']);
  function renderizarYCommitear(dir, args = []) {
    const r = correr(dir, ['--render', ...args]);
    assert.equal(r.code, 0, r.out);
    git(dir, ['add', '-A']);
    git(dir, ['commit', '-qm', 'render', '--allow-empty']);
    return r;
  }

  test('21 · --render escribe la regla entera de cada herramienta de P1 y después el gate da verde (D)', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code y Cursor') }) });
    const r = renderizarYCommitear(dir);
    assert.match(r.out, /\.claude\/rules\/00-chasis\.md/);
    assert.match(r.out, /\.cursor\/rules\/00-chasis\.mdc/);
    const md = fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8');
    assert.match(md, /GENERADO/);
    assert.match(md, /perfil:inicio/);
    assert.doesNotMatch(md, /\{\{/);
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('22 · rojo D: alguien editó la regla generada a mano', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(dir);
    fs.appendFileSync(path.join(dir, '.claude/rules/00-chasis.md'), '\n- ❌ NEVER agregado a mano.\n');
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /D · /);
    assert.match(out, /00-chasis\.md/);
  });

  test('23 · rojo D: el perfil cambió (P5 respondida) y nadie re-renderizó', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(dir);
    fs.writeFileSync(path.join(dir, 'chasis/perfil.md'), perfilCon({
      P1: CON_P1('Claude Code'),
      P5: seccion('P5', '¿Rama base?', ['- **Respuesta:** `develop`; el agente no pushea', '- **Fuente:** respondido por fixture, 2026-12-10']),
    }));
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /D · /);
    assert.match(out, /--render/);
  });

  test('24 · rojo D: P1 dice Claude Code y la regla generada no existe', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /D · /);
    assert.match(out, /falta/);
  });

  test('25 · zonas de P8: una regla por zona con `paths` (Claude) y `globs` (Cursor); el bloque las lista', () => {
    const dir = crearFixture({
      ...REGLA_FUENTE,
      'src/index.ts': 'export {}\n',
      'infra/main.tf': '# tf\n',
      'chasis/perfil.md': perfilCon({
        P1: CON_P1('Claude Code y Cursor'),
        P8: seccion('P8', '¿Zonas?', [
          '- **Respuesta:** dos zonas:',
          '  - `src/` — código de la app; la forma se lee en los archivos vecinos, no se supone',
          '  - `infra/` — terraform; ❌ NEVER aplicar: prepara, una persona aplica',
          '- **Fuente:** detectado en `src/`, 2026-12-10',
        ]),
      }),
    });
    renderizarYCommitear(dir);
    const src = fs.readFileSync(path.join(dir, '.claude/rules/30-zona-src.md'), 'utf8');
    assert.match(src, /^---\npaths:\n  - "src\/\*\*"\n---/m);
    assert.match(src, /la forma se lee en los archivos vecinos/);
    const infra = fs.readFileSync(path.join(dir, '.cursor/rules/30-zona-infra.mdc'), 'utf8');
    assert.match(infra, /globs: "infra\/\*\*"/);
    assert.match(infra, /alwaysApply: false/);
    const siempre = fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8');
    assert.match(siempre, /30-zona-src/);
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('26 · rojo D: una zona salió del perfil y su regla generada quedó — generado huérfano', () => {
    const conZona = perfilCon({
      P1: CON_P1('Claude Code'),
      P8: seccion('P8', '¿Zonas?', ['- **Respuesta:**', '  - `src/` — código', '- **Fuente:** detectado en `src/`, 2026-12-10']),
    });
    const dir = crearFixture({ ...REGLA_FUENTE, 'src/index.ts': 'export {}\n', 'chasis/perfil.md': conZona });
    renderizarYCommitear(dir);
    fs.writeFileSync(path.join(dir, 'chasis/perfil.md'), perfilCon({ P1: CON_P1('Claude Code') }));
    renderizarYCommitear(dir); // el render AGREGA, nunca borra: la regla vieja sigue ahí
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /30-zona-src\.md/);
    assert.match(out, /huérfan/);
  });

  test('27 · 20-bug sólo se escribe si sus `paths` matchean algo en git: sin tests no hay regla muerta', () => {
    const sin = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(sin);
    assert.equal(fs.existsSync(path.join(sin, '.claude/rules/20-bug.md')), false);
    const con = crearFixture({ ...REGLA_FUENTE, 'src/a.spec.ts': 'test\n', 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(con);
    const bug = fs.readFileSync(path.join(con, '.claude/rules/20-bug.md'), 'utf8');
    assert.match(bug, /paths:/);
    assert.match(bug, /\*\*\/\*\.spec\.\*/);
    assert.equal(correr(con).code, 0);
  });

  test('28 · Cursor-only: sólo .cursor/rules; nada se escribe en .claude', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Cursor') }) });
    renderizarYCommitear(dir);
    assert.equal(fs.existsSync(path.join(dir, '.claude')), false);
    const mdc = fs.readFileSync(path.join(dir, '.cursor/rules/00-chasis.mdc'), 'utf8');
    assert.match(mdc, /^---\ndescription: /);
    assert.match(mdc, /alwaysApply: true/);
    assert.equal(correr(dir).code, 0);
  });

  test('29 · el espejo del kit es honesto: copiar/.claude y copiar/.cursor son el render de su propia plantilla', SOLO_KIT, () => {
    // El espejo lleva los genéricos que la plantilla cita (P16 → scripts/costo.mjs): sin ellos, C los denuncia, y hace bien.
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': PLANTILLA, 'scripts/x.spec.mjs': '// spec\n', 'scripts/costo.mjs': '// chasis-kit v29\n' });
    renderizarYCommitear(dir, ['--para', 'claude,cursor']); // P1 rige por supuesto: el espejo lo dice explícito
    assert.equal(correr(dir, ['--para', 'claude,cursor']).code, 0);
    for (const rel of ['.claude/rules/00-chasis.md', '.claude/rules/10-skills.md', '.claude/rules/20-bug.md', '.cursor/rules/00-chasis.mdc']) {
      const generado = fs.readFileSync(path.join(dir, rel), 'utf8');
      const enElKit = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      assert.equal(generado, enElKit, `${rel}: copiar/ no es el render de la plantilla — corré el render y copiá la salida`);
    }
  });

  test('31 · P1 por supuesto y sin carpetas de reglas: el render no adivina — no escribe nada y pide `--para` o P1', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon() });
    const r = correr(dir, ['--render']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /--para/);
    assert.equal(fs.existsSync(path.join(dir, '.claude')), false);
    assert.equal(fs.existsSync(path.join(dir, '.cursor')), false);
  });

  test('30 · el bloque dice qué rige por supuesto y qué respondió alguien, con su fuente', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({
      P1: CON_P1('Claude Code'),
      P2: seccion('P2', '¿Gates?', ['- **Respuesta:** `npm test` → `npm run build`', '- **Fuente:** respondido por fixture, 2026-12-10']),
    }) });
    renderizarYCommitear(dir);
    const md = fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8');
    assert.match(md, /npm test/);
    assert.match(md, /P3[^\n]*rige supuesto/);
  });

  test('32 · 10-skills en un repo Claude-only no lista `.cursor/**` (sería una regla muerta); con Cursor sí, y el render es idempotente', () => {
    const solo = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(solo);
    assert.doesNotMatch(fs.readFileSync(path.join(solo, '.claude/rules/10-skills.md'), 'utf8'), /\.cursor\/\*\*/);
    const ambos = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code y Cursor') }) });
    renderizarYCommitear(ambos);
    const primera = fs.readFileSync(path.join(ambos, '.claude/rules/10-skills.md'), 'utf8');
    assert.match(primera, /\.cursor\/\*\*/);
    renderizarYCommitear(ambos); // segunda corrida: lo mismo
    assert.equal(fs.readFileSync(path.join(ambos, '.claude/rules/10-skills.md'), 'utf8'), primera);
    assert.equal(correr(ambos).code, 0);
  });

  test('33 · verde E: `TODO` o `PENDIENTE` dentro de código inline es un NOMBRE (`_docs/TODO.md`), no un hueco (convergencia syntroAuth, 2026-12-10)', () => {
    const dir = crearFixture({ '_docs/TODO.md': '# todo\n', '_docs/PENDIENTES.md': '# pend\n', 'chasis/perfil.md': perfilCon({
      P3: seccion('P3', '¿Fuente de estado?', ['- **Respuesta:** las fichas viven en `_docs/TODO.md`; lo PENDIENTE va en `_docs/PENDIENTES.md`'.replace('lo PENDIENTE', 'lo pendiente'), '- **Fuente:** respondido por fixture, 2026-12-10']),
    }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('34 · catálogo v2 (corte 1 paso 6b): un perfil v2 sin P14 avisa que rige «no hay CI»; uno v1 no avisa, porque v1 no la conoce', () => {
    const v2 = crearFixture({ 'chasis/perfil.md': perfilCon().replace('preguntas: v1', 'preguntas: v2') });
    const r2 = correr(v2);
    assert.equal(r2.code, 0, r2.out);
    assert.match(r2.out, /P14 .*rige supuesto: no hay CI/);
    const v1 = crearFixture({ 'chasis/perfil.md': perfilCon() });
    assert.doesNotMatch(correr(v1).out, /P14/);
  });

  test('35 · el bloque renderizado dice la red final: con P14 respondida, chasis-ci en el CI; sin ella, el hueco «sin CI» escrito', () => {
    // perfilCon sólo conoce las 14 de v1: P14 se agrega al final, como la escribe la plantilla v2.
    const con = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }).replace('preguntas: v1', 'preguntas: v2')
      + '\n' + seccion('P14', '¿Dónde corre la red final?', ['- **Respuesta:** GitHub Actions, en cada PR a `main`', '- **Fuente:** respondido por fixture, 2026-12-10']) });
    renderizarYCommitear(con);
    const regla = fs.readFileSync(path.join(con, '.claude/rules/00-chasis.md'), 'utf8');
    assert.match(regla, /Red final \(P14\):\*\* GitHub Actions/);
    assert.match(regla, /chasis-ci\.mjs/);
    assert.doesNotMatch(regla, /sin CI \(P14\)/);
    const sin = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }) });
    renderizarYCommitear(sin);
    assert.match(fs.readFileSync(path.join(sin, '.claude/rules/00-chasis.md'), 'utf8'), /sin CI \(P14\).*--no-verify/);
  });

  test('36 · catálogo v3 (paso 6d): P16 ¿cuánto puede costar una ficha? — un perfil v3 sin P16 avisa «sin techo»; el bloque renderizado la dice', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }).replace('preguntas: v1', 'preguntas: v3') });
    renderizarYCommitear(dir);
    const r = correr(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /P16 .*rige supuesto: sin techo/);
    assert.match(fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8'), /Costo \(P16\):\*\* rige supuesto: sin techo/);
  });

  test('37 · catálogo v4 (paso 10): P17 ¿qué modelo y esfuerzo usa cada fase? — un v4 sin P17 avisa su supuesto; el bloque la dice; un v3 con P17 es rojo A', () => {
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1('Claude Code') }).replace('preguntas: v1', 'preguntas: v4') });
    renderizarYCommitear(dir);
    const r = correr(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /P17 .*rige supuesto: .*fork/);
    assert.match(r.out, /P17 .*rige supuesto: .*corrección con Sonnet/, 'el supuesto nombra la revisión de la corrección (v34)');
    assert.match(fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8'), /Modelo y esfuerzo por fase \(P17\):\*\* rige supuesto/);
    assert.match(fs.readFileSync(path.join(dir, '.claude/rules/00-chasis.md'), 'utf8'), /P17\).*Si la fase no corre así, frená y avisá/, 'las fases sin skill no tienen hook: lo pide la regla (v36)');
    const v3 = crearFixture({ 'chasis/perfil.md': perfilCon().replace('preguntas: v1', 'preguntas: v3')
      + '\n' + seccion('P17', '¿Qué modelo y esfuerzo usa cada fase?', ['- **Respuesta:** todo en Opus', '- **Fuente:** respondido por fixture, 2026-12-10']) });
    const r3 = correr(v3);
    assert.equal(r3.code, 1, r3.out);
    assert.match(r3.out, /P17.*no es ninguna pregunta del catálogo v3/);
  });

  // F (anexo §8, decidido 2026-12-10): P17 respondida distinto no reescribe nada; perfil-check avisa en rojo.
  const P17_CON = (filas) => '\n' + seccion('P17', '¿Qué modelo y esfuerzo usa cada fase?', [
    '- **Respuesta:** la tabla de esta sección', '- **Fuente:** respondido por fixture, 2026-12-10', '',
    '| Fase | Skill | Modelo | Esfuerzo | Cómo corre |', '| :-- | :-- | :-- | :-- | :-- |', ...filas]);
  const SKILL = (nombre, fm) => [`---`, `name: ${nombre}`, 'description: x', ...fm, '---', `# /${nombre}`, ''].join('\n');
  const V4 = () => perfilCon().replace('preguntas: v1', 'preguntas: v4');

  test('39 · rojo F: P17 dice una cosa y el frontmatter de la skill otra — model, effort o context — con la línea a corregir', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON([
        '| revisión | `x-review` | `opus` | `high` | fork |',
        '| implementar | `x-dev` | el de la sesión | `medium` | sesión principal |',
        '| instalar | `x-setup` | `opus` (sesión) | `medium` | sesión principal |',
      ]),
      '.claude/skills/x-setup/SKILL.md': SKILL('x-setup', ['model: opus', 'effort: medium']),
      '.claude/skills/x-review/SKILL.md': SKILL('x-review', ['context: fork', 'model: sonnet', 'effort: medium']),
      '.claude/skills/x-dev/SKILL.md': SKILL('x-dev', ['model: opus', 'effort: medium', 'context: fork']),
    });
    const r = correr(dir);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /F · /);
    assert.match(r.out, /x-review.*model: sonnet.*`model: opus`/);
    assert.match(r.out, /x-review.*effort: medium.*`effort: high`/);
    assert.match(r.out, /x-dev.*model: opus.*sin `model`/);
    assert.match(r.out, /x-dev.*context: fork.*sin `context`/);
    assert.match(r.out, /x-setup.*model: opus.*sin `model`/, '`opus` (sesión): el modelo lo controla el hook en la sesión; el frontmatter no lo lleva (v36)');
  });

  test('40 · verde F: el frontmatter dice lo que dice P17; una skill de la tabla que no está en git no se mide', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON([
        '| ficha → prompt | `x-plan` | `sonnet` | `medium` | fork |',
        '| implementar | `x-dev` | el de la sesión | `medium` | sesión principal |',
        '| revisión | `x-review` | `opus` | `high` | fork |',
      ]),
      '.claude/skills/x-plan/SKILL.md': SKILL('x-plan', ['context: fork', 'agent: general-purpose', 'model: sonnet', 'effort: medium']),
      '.claude/skills/x-dev/SKILL.md': SKILL('x-dev', ['effort: medium']),
    });
    const r = correr(dir);
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /F · /);
  });

  // F extendido (v41, ficha 1 de las correcciones del 2026-12-11): la fila «subagente» se compara con
  // `.claude/agents/<nombre>.md`, y lo que corre aparte sin fila en P17 es rojo.
  const AGENTE = (nombre, fm) => ['---', `name: ${nombre}`, 'description: x', ...fm, '---', `# ${nombre}`, ''].join('\n');

  test('43 · rojo F: una fila «subagente» se compara con `.claude/agents/<nombre>.md` — model o effort distintos, con la línea a corregir; `context` no se le pide a un agente', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON(['| leer documentación | `x-lector` | `haiku` | `low` | subagente |']),
      // `context: fork` en un agente no significa nada para Claude Code: F no lo pide ni lo reprocha
      '.claude/agents/x-lector.md': AGENTE('x-lector', ['tools: Read, Grep, Glob', 'model: sonnet', 'context: fork']),
      // una skill con el mismo nombre no es lo que la fila nombra: no la mira
      '.claude/skills/x-lector/SKILL.md': SKILL('x-lector', ['model: haiku', 'effort: low']),
    });
    const r = correr(dir);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\.claude\/agents\/x-lector\.md.*model: sonnet.*`model: haiku`/);
    assert.match(r.out, /\.claude\/agents\/x-lector\.md.*sin `effort`.*`effort: low`/);
    assert.doesNotMatch(r.out, /context/, 'un agente no lleva `context`: no se le pide ni se le reprocha');
    assert.doesNotMatch(r.out, /skills\/x-lector/);
  });

  test('44 · rojo F: lo que corre aparte y no tiene fila en P17 — una skill con `context: fork`, un agente sin `model`, un agente con `model` — con la línea a corregir, sin crash', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON([
        '| implementar | `x-dev` | `opus` (sesión) | `medium` | sesión principal |',
        // una fila «fork» con el nombre de un agente no es la fila de ese agente
        '| revisar | `revisor` | `opus` | `high` | fork |',
      ]),
      '.claude/skills/x-dev/SKILL.md': SKILL('x-dev', ['effort: medium']),
      '.claude/skills/stk-review-analisis/SKILL.md': SKILL('stk-review-analisis', ['context: fork', 'effort: high']),
      '.claude/skills/ayuda/SKILL.md': SKILL('ayuda', ['effort: low']),
      '.claude/agents/explorador.md': AGENTE('explorador', ['tools: Read']),
      '.claude/agents/revisor.md': AGENTE('revisor', ['model: opus', 'effort: high']),
      '.claude/agents/roto.md': 'sin frontmatter\n',
    });
    const r = correr(dir);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /F · /);
    assert.match(r.out, /skills\/stk-review-analisis\/SKILL\.md.*corre aparte.*modelo de la sesión.*fila.*P17/, 'el caso real de la revisión del 2026-12-11');
    assert.match(r.out, /agents\/explorador\.md.*corre aparte.*modelo de la sesión.*fila.*P17/);
    assert.match(r.out, /agents\/revisor\.md.*corre aparte.*fila.*P17/, 'con `model` y sin fila también: P17 es el inventario de lo que corre aparte');
    assert.doesNotMatch(r.out, /agents\/revisor\.md[^\n]*modelo de la sesión/, 'tiene `model`: no hereda el de la sesión, y el mensaje no lo dice');
    assert.match(r.out, /agents\/roto\.md.*corre aparte.*fila.*P17/, 'un agente ilegible no es un crash: es un agente sin fila');
    assert.doesNotMatch(r.out, /skills\/ayuda/, 'una skill sin fork corre en la sesión: no necesita fila');
  });

  test('45 · verde F: el agente dice lo que dice su fila; un fork con fila no molesta; una fila «subagente» cuyo archivo no está en git no se mide; sin tabla en P17 no hay inventario que exigir', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON([
        '| ficha → prompt | `x-plan` | `sonnet` | `medium` | fork |',
        '| leer documentación | `x-lector` | `haiku` | `low` | subagente |',
        '| explorar | `x-otro` | `haiku` | `low` | subagente |',
      ]),
      '.claude/skills/x-plan/SKILL.md': SKILL('x-plan', ['context: fork', 'model: sonnet', 'effort: medium']),
      '.claude/agents/x-lector.md': AGENTE('x-lector', ['tools: Read, Grep, Glob', 'model: haiku', 'effort: low']),
    });
    const r = correr(dir);
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /F · /);
    // P17 sin sección (rige el supuesto) o respondida sin tabla: no hay filas contra las que exigir.
    const sinTabla = crearFixture({
      'chasis/perfil.md': V4(),
      '.claude/skills/x-plan/SKILL.md': SKILL('x-plan', ['context: fork', 'model: sonnet', 'effort: medium']),
      '.claude/agents/x-lector.md': AGENTE('x-lector', ['model: haiku', 'effort: low']),
    });
    const rs = correr(sinTabla);
    assert.equal(rs.code, 0, rs.out);
    assert.doesNotMatch(rs.out, /F · /);
  });

  // Revisión de la ficha 1 (Claude Opus 5.5, 2026-12-11), Bug 1 y 2.
  test('47 · F lee el frontmatter como lo lee quien lo ejecuta: con CRLF o con valores entre comillas no hay verde falso (un fork sin fila) ni rojo falso (un agente que coincide)', () => {
    const crlf = (t) => t.replace(/\n/g, '\r\n');
    const P17 = V4() + P17_CON(['| leer documentación | `x-lector` | `haiku` | `low` | subagente |']);
    const escondido = crearFixture({ 'chasis/perfil.md': P17,
      '.claude/skills/zz/SKILL.md': crlf(SKILL('zz', ['context: fork'])),
      '.claude/skills/yy/SKILL.md': SKILL('yy', ['context: "fork"']),
      '.claude/skills/ww/SKILL.md': SKILL('ww', ["context: 'fork'"]) });
    const r = correr(escondido);
    assert.equal(r.code, 1, r.out);
    for (const n of ['zz', 'yy', 'ww']) assert.match(r.out, new RegExp(`skills/${n}/SKILL\\.md.*corre aparte.*fila.*P17`), `${n}: un fork sin fila es rojo, lo escriban como lo escriban`);
    const coincide = crearFixture({ 'chasis/perfil.md': P17,
      '.claude/agents/x-lector.md': crlf(AGENTE('x-lector', ['tools: Read, Grep, Glob', 'model: "haiku"', "effort: 'low'"])) });
    const rc = correr(coincide);
    assert.equal(rc.code, 0, rc.out);
    assert.doesNotMatch(rc.out, /F · /);
  });

  test('48 · un archivo de la tabla que está en git y no en disco no es un crash: no se mide, igual que el que no está en git', () => {
    const dir = crearFixture({
      'chasis/perfil.md': V4() + P17_CON([
        '| ficha → prompt | `x-plan` | `sonnet` | `medium` | fork |',
        '| leer documentación | `x-lector` | `haiku` | `low` | subagente |',
      ]),
      '.claude/skills/x-plan/SKILL.md': SKILL('x-plan', ['context: fork', 'model: sonnet', 'effort: medium']),
      '.claude/agents/x-lector.md': AGENTE('x-lector', ['model: haiku', 'effort: low']),
      '.claude/agents/suelto.md': AGENTE('suelto', ['model: haiku']),
    });
    for (const rel of ['.claude/skills/x-plan/SKILL.md', '.claude/agents/x-lector.md', '.claude/agents/suelto.md']) fs.rmSync(path.join(dir, rel));
    const r = correr(dir);
    assert.doesNotMatch(r.out, /ENOENT|at frontmatter|node:fs/, 'sin traza');
    assert.equal(r.code, 0, r.out);
  });

  test('41 · P1 se lee por mención, no por la palabra: «No hay `.cursor/`» no renderiza Cursor; una mención sin negar sí (integral-kit-negocio, 2026-12-10)', () => {
    const escribe = (p1) => {
      const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: CON_P1(p1) }) });
      renderizarYCommitear(dir);
      return ['.claude/rules/00-chasis.md', '.cursor/rules/00-chasis.mdc'].filter((f) => fs.existsSync(path.join(dir, f)));
    };
    assert.deepEqual(escribe('Claude Code. No hay `.cursor/` ni otra herramienta.'), ['.claude/rules/00-chasis.md']);
    assert.deepEqual(escribe('Cursor, sin Claude Code.'), ['.cursor/rules/00-chasis.mdc']);
    assert.deepEqual(escribe('Claude Code y Cursor (Cursor sin skills).'), ['.claude/rules/00-chasis.md', '.cursor/rules/00-chasis.mdc']);
    assert.deepEqual(escribe('Claude Code; ningún Cursor.'), ['.claude/rules/00-chasis.md'], '«ningún» con tilde también niega');
  });

  test('42 · la Fuente que setup prescribe para P1 pasa B y renderiza: «detectado: setup corrió en <herramienta>» (integral-kit-negocio, 2026-12-11)', () => {
    const p1 = seccion('P1', '¿Para qué agentes?', ['- **Respuesta:** Claude Code', '- **Fuente:** detectado: setup corrió en Claude Code']);
    const dir = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: p1 }) });
    renderizarYCommitear(dir);
    const r = correr(dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(fs.existsSync(path.join(dir, '.claude/rules/00-chasis.md')), 'el render escribió la regla de Claude');
    // Sin herramienta nombrada no es una fuente: sigue siendo rojo B.
    const vacia = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: seccion('P1', '¿Para qué agentes?', ['- **Respuesta:** Claude Code', '- **Fuente:** detectado: setup corrió en']) }) });
    assert.equal(correr(vacia).code, 1);
    // Es una forma de P1, no un comodín: en otra pregunta es rojo B.
    const otra = crearFixture({ ...REGLA_FUENTE, 'chasis/perfil.md': perfilCon({ P1: p1, P0: seccion('P0', '¿Cómo se llama?', ['- **Respuesta:** demo', '- **Fuente:** detectado: setup corrió en Claude Code']) }) });
    const ro = correr(otra);
    assert.equal(ro.code, 1, ro.out);
    assert.match(ro.out, /P0: .*sólo vale para P1/);
  });

  test('38 · las skills del kit llevan el supuesto de P17: modelo, esfuerzo y fork de cada x-* salen de la tabla de la plantilla (anexo §8)', SOLO_KIT, () => {
    // La tabla de P17 en chasis/perfil.md es la fuente; el frontmatter, su forma ejecutable. «el de la sesión» =
    // sin `model` (por ruteo no rige y por nombre reescribiría la caché a mitad de la conversación: anexo §8, A).
    const p17 = PLANTILLA.match(/^## P17 ·[^\n]*\n([\s\S]*?)(?=^## P\d+ ·|(?![\s\S]))/m)?.[1] ?? '';
    const filas = [...p17.matchAll(/^\| [^|]+ \| `(x-[a-z]+)` \| ([^|]+) \| `([a-z]+)` \| ([^|]+) \|$/gm)];
    assert.equal(filas.length, 7, 'la tabla de P17 nombra las seis skills x-* (v34: x-correccion) y el agente x-lector (v41)');
    for (const [, skill, modelo, esfuerzo, corre] of filas) {
      const agente = corre.trim() === 'subagente';
      const src = fs.readFileSync(agente ? path.join(REPO_ROOT, '.claude', 'agents', `${skill}.md`) : path.join(REPO_ROOT, '.claude', 'skills', skill, 'SKILL.md'), 'utf8');
      const fm = Object.fromEntries((src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '').split('\n').map((l) => l.match(/^([a-z-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
      assert.equal(fm.effort, esfuerzo, `${skill}: effort`);
      const m = /\(sesión\)/.test(modelo) ? undefined : modelo.trim().match(/^`([a-z]+)`$/)?.[1];
      assert.equal(fm.model, m, `${skill}: model (${modelo.trim()})`);
      if (!agente) assert.equal(fm.context, corre.trim() === 'fork' ? 'fork' : undefined, `${skill}: context`);
    }
    // v41: las filas sin skill (análisis, la junta) también llevan el modelo entre comillas invertidas: es la
    // forma que leen F y p17-fase, y una fila escrita en prosa se leería sin modelo el día que tenga skill.
    for (const l of p17.split('\n').filter((x) => /^\| [^|]+ \| — \|/.test(x))) assert.match(l, /^\| [^|]+ \| — \| `[a-z]+`/, `fila sin skill con el modelo en prosa: ${l}`);
  });

  test('46 · el agente x-lector del kit: sólo lee (Read, Grep, Glob) y su ruteo dice cuándo delegarle (v41)', SOLO_KIT, () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, '.claude', 'agents', 'x-lector.md'), 'utf8');
    const fm = Object.fromEntries((src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '').split('\n').map((l) => l.match(/^([a-z-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
    assert.equal(fm.name, 'x-lector');
    assert.deepEqual(fm.tools.split(',').map((t) => t.trim()).sort(), ['Glob', 'Grep', 'Read'], 'un lector que puede escribir o ejecutar no es un lector');
    assert.match(fm.description, /dos o tres archivos/);
    assert.match(src, /nunca conclusiones/);
  });
});
