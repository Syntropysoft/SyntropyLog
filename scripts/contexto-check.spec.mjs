// chasis-kit v35
/**
 * Tests de `contexto-check.mjs` — con `node:test`, contra un repo Git efímero.
 *
 *   node --test scripts/contexto-check.spec.mjs
 *
 * Existen por una razón concreta: el 2026-08-29, auditando a mano dos repos con capa de reglas
 * (`echeq-backend` `.cursor/`, luego `echeq-frontend`), aparecieron las MISMAS fallas en ambos y
 * ningún gate podía verlas: reglas citando rutas que ya no existían (`rates/page.tsx` mudada,
 * `migration:run` inexistente), reglas citando OTRAS reglas ya borradas (`audit-quality.mdc`),
 * componentes nombrados que ningún archivo define, y la misma invariante escrita en dos archivos
 * siempre-cargados sin árbitro. Cada caso de acá ES una de esas fallas, con fecha.
 *
 * También cubre los falsos positivos del auditor humano de ese día — el checker no puede repetir
 * mis propios errores: `lib/design-tokens` reportado roto (era `.ts`: resolver extensiones), y
 * una línea que DICE que una ruta no existe reportada como puntero roto (negación en la línea).
 *
 * Mismo enfoque que `chasis-check.spec.mjs`: repo git real efímero por caso; el checker resuelve
 * su raíz con `git rev-parse --show-toplevel` desde el CWD, así que alcanza con correrlo parado
 * en el fixture.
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
const CHECKER = path.join(REPO_ROOT, 'scripts', 'contexto-check.mjs');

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
  return full;
}

// Lo escrito se VERSIONA (add + commit): el criterio del gate es git, no el disco (M3, 2026-11-08).
// `sinVersionar` escribe DESPUÉS del commit — existe en disco, no para git.
function crearFixture(archivos = {}, { sinVersionar = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contexto-check-fixture-'));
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

function correr(cwd) {
  const r = spawnSync(process.execPath, [CHECKER], { cwd, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}

// Regla mínima sana: un solo modo de entrada, sin citas rotas.
const REGLA_SANA = ['---', 'description: regla de zona', 'globs: "src/**/*.ts"', '---', '', '# Zona', 'Tocar `src/index.ts` con cuidado.', ''].join('\n');

describe('contexto-check', () => {
  test('1 · verde: reglas sanas, rutas y scripts reales', () => {
    const dir = crearFixture({
      'package.json': JSON.stringify({ scripts: { lint: 'eslint .' } }),
      'src/index.ts': 'export {}\n',
      '.cursor/rules/zona.mdc': REGLA_SANA,
      '.cursor/rules/chasis.mdc': ['---', 'description: chasis', 'alwaysApply: true', '---', '', 'Gate: `pnpm run lint` sobre `src/index.ts`.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('2 · rojo: ruta citada que no existe (rates/page.tsx mudada, 2026-08-29)', () => {
    const dir = crearFixture({
      'app/bank-admin/rates/page.tsx': 'export default () => null\n', // la ruta REAL: se mudó acá
      '.cursor/rules/refactor.mdc': ['---', 'description: refactor', 'globs: "app/**"', '---', '', 'Ejemplo: `app/bank-operator/rates/page.tsx`.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /rates\/page\.tsx/);
  });

  test('3 · verde: import TS sin extensión resuelve a .ts (falso positivo lib/design-tokens, 2026-08-29)', () => {
    const dir = crearFixture({
      'lib/design-tokens.ts': 'export const roleColors = {}\n',
      '.cursor/rules/tokens.mdc': ['---', 'description: tokens', 'globs: "**/*.tsx"', '---', '', 'Usar `@/lib/design-tokens` en el componente que pinta.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('4 · verde: la línea que DICE que una ruta no existe no es un puntero roto', () => {
    const dir = crearFixture({
      '.cursor/rules/learn.mdc': ['---', 'description: cierre', 'globs: "**/*.md"', '---', '', 'El repo no tiene `docs/DECISIONS/` todavía: se crea con el primero.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('5 · rojo: script npm citado que no existe (migration:run, echeq-backend 2026-08-29)', () => {
    const dir = crearFixture({
      'package.json': JSON.stringify({ scripts: { lint: 'eslint .' } }),
      '.cursor/rules/release.mdc': ['---', 'description: release', 'globs: "**"', '---', '', 'Aplicar con `pnpm run migration:run` antes del deploy.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /migration:run/);
  });

  test('6 · rojo: regla citada que ya no existe (audit-quality.mdc, 2026-08-29)', () => {
    const dir = crearFixture({
      '.cursor/rules/chasis.mdc': ['---', 'description: chasis', 'alwaysApply: true', '---', '', 'Por tarea: `audit-quality.mdc`.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /audit-quality\.mdc/);
  });

  test('7 · rojo: regla sin ningún modo de entrada — nunca entra a una sesión', () => {
    const dir = crearFixture({
      '.cursor/rules/muerta.mdc': ['---', 'alwaysApply: false', '---', '', '# Regla', 'Texto.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /muerta\.mdc/);
  });

  test('8 · rojo: alwaysApply:true + globs — dos modos de entrada declarados a la vez', () => {
    const dir = crearFixture({
      '.cursor/rules/ambigua.mdc': ['---', 'description: x', 'globs: "**/*.ts"', 'alwaysApply: true', '---', '', 'Texto.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /ambigua\.mdc/);
  });

  test('9 · rojo: la misma línea larga en dos reglas — dos fuentes de verdad sin árbitro', () => {
    const linea = 'Commit: formato ECLB-xxxx Descripcion, sin acentos en el mensaje del commit.';
    const dir = crearFixture({
      '.cursor/rules/chasis.mdc': ['---', 'description: chasis', 'alwaysApply: true', '---', '', linea, ''].join('\n'),
      '.cursor/rules/git.mdc': ['---', 'description: git', 'alwaysApply: true', '---', '', linea, ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /chasis\.mdc/);
    assert.match(out, /git\.mdc/);
  });

  test('10 · exit 2: repo sin capa de reglas — medición imposible ≠ contexto roto', () => {
    const dir = crearFixture({ 'src/a.ts': 'export {}\n' });
    const { code } = correr(dir);
    assert.equal(code, 2);
  });

  test('11 · también escanea .claude/rules/*.md (el layout de Claude Code)', () => {
    const dir = crearFixture({
      'scripts/otro-gate.mjs': 'export {}\n',
      '.claude/rules/00-chasis.md': '# Chasis\n\nVer `scripts/gate-inexistente.mjs`.\n',
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /gate-inexistente\.mjs/);
  });

  test('13 · verde: un fragmento de convención (`_actions/`, `domain/`) no es una ruta desde la raíz', () => {
    // Primera corrida contra echeq-frontend (2026-08-29): 59 "punteros rotos", casi todos
    // fragmentos así. Solo se juzga lo ANCLADO a un directorio real de la raíz (o `@/`).
    const dir = crearFixture({
      'app/x/page.tsx': 'export default () => null\n',
      '.cursor/rules/arq.mdc': ['---', 'description: arq', 'globs: "**/*.ts"', '---', '', 'Las actions van en `_actions/` y el dominio en `domain/`; también `services/x/helper.js` relativo al feature.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('14 · verde: una ruta con elipsis (`app/.../x`) es un esquema, no una cita verificable', () => {
    const dir = crearFixture({
      'app/x/page.tsx': 'export default () => null\n',
      '.cursor/rules/arq.mdc': ['---', 'description: arq', 'globs: "**/*.ts"', '---', '', 'La UI vive en `app/.../end-user/_ui/`.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('15 · rojo: la ruta anclada a un dir real de la raíz SÍ se juzga aunque haya fragmentos', () => {
    const dir = crearFixture({
      'app/x/page.tsx': 'export default () => null\n',
      '.cursor/rules/arq.mdc': ['---', 'description: arq', 'globs: "**/*.ts"', '---', '', 'Fragmento `_ui/` ok, pero `app/no-existe/page.tsx` se juzga.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /app\/no-existe\/page\.tsx/);
  });

  test('16 · verde: el ENCABEZADO de una tabla repetido en dos reglas no es dos fuentes de verdad', () => {
    // Falso positivo real, hallado instalando en echeq-motor-riesgo-backend (2026-08-29):
    // `test-per-method` y `test-per-repository` cubren zonas distintas con técnicas distintas
    // (Moq vs EF In-Memory) — no se pisan en nada. Lo único que compartían era la fila
    // `| Donde se crea el código | Dónde crear/actualizar el test |`, que es ESTRUCTURA de tabla,
    // no contenido normativo. Un gate que bloquea un commit por un encabezado de tabla es el
    // gate que cría lobos: se desactiva y con él se pierden los chequeos que sí valían.
    const tabla = [
      '## Dónde ubicar los tests',
      '',
      '| Donde se crea el código | Dónde crear/actualizar el test |',
      '|-------------------------|----------------------------------|',
    ].join('\n');
    const dir = crearFixture({
      '.cursor/rules/test-per-method.mdc':
        '---\nglobs: "**/Service/**/*.cs"\n---\n' + tabla + '\n| `Service/*.cs` | `Tests/Services/` |\n',
      '.cursor/rules/test-per-repository.mdc':
        '---\nglobs: "**/Repositories/**/*.cs"\n---\n' + tabla + '\n| `Repositories/*.cs` | `Tests/Repositories/` |\n',
    });
    const { code, out } = correr(dir);
    assert.doesNotMatch(out, /dos fuentes de verdad/, `el encabezado de tabla no es contenido:\n${out}`);
    assert.equal(code, 0, out);
  });

  test('17 · rojo: una fila de tabla con CONTENIDO repetida en dos reglas sí es duplicación', () => {
    // El complemento del 16: la exención es para la estructura, no para las filas de datos.
    const fila = '| `MotorRiesgo.Service/*Service.cs` | `MotorRiesgo.Tests/Services/NombreServicioTests.cs` |';
    const dir = crearFixture({
      '.cursor/rules/a.mdc': '---\nglobs: "**/*.cs"\n---\n| x | y |\n|---|---|\n' + fila + '\n',
      '.cursor/rules/b.mdc': '---\nglobs: "**/*.ts"\n---\n| x | y |\n|---|---|\n' + fila + '\n',
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /dos fuentes de verdad/);
  });

  test('12 · verde: lo que está dentro de un code fence no se escanea (árboles de ejemplo)', () => {
    const dir = crearFixture({
      '.cursor/rules/arq.mdc': ['---', 'description: arq', 'globs: "**/*.ts"', '---', '', '```', 'ruta/que-no-existe/_dtos/api.ts', '```', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });
  test('18 · rojo: la ruta citada existe en DISCO pero no en git — para el clon de al lado no existe (M3, 2026-11-08)', () => {
    const dir = crearFixture(
      { 'src/index.ts': 'export {}\n', '.cursor/rules/zona.mdc': ['---', 'description: zona', 'globs: "src/**"', '---', '', 'Ver `src/local.ts`.', ''].join('\n') },
      { sinVersionar: { 'src/local.ts': 'export {}\n' } },
    );
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /src\/local\.ts/);
  });

  test('19 · rojo: un `{{…}}` sin minar en una regla — el agente lo rellena con el ejemplo (M4, 2026-11-08)', () => {
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': ['# Chasis', '', 'Gate: `{{GATE_1 · ej: npm run lint}}` → verde.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /E · /);
    assert.match(out, /\{\{GATE_1/);
  });

  test('20 · rojo: un bloque `<!-- MINAR` sin resolver en una regla (M4, 2026-11-08)', () => {
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': ['# Chasis', '', '<!-- MINAR: excavar incidentes -->', '- ❌ NEVER X. ✅ ALWAYS Y.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /MINAR/);
  });

  test('21 · verde: `{{…}}` dentro de un code fence es un ejemplo, no un hueco', () => {
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': ['# Chasis', '', '```', 'gate: {{GATE_1}}', '```', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  // Guarda, no rojo-primero: fija que la distinción del diseño del corte 1 §3 (hueco de INSTALACIÓN
  // `{{…}}` vs hueco de EJECUCIÓN `<<…>>`) sea la que E implementa. Si alguien amplía E a `<<`,
  // este caso es el que avisa que los templates de prompt pasaron a ser rojos.
  test('22 · verde: un `<<…>>` en una regla es un hueco de ejecución, no uno sin minar (corte 1 paso 1, 2026-12-10)', () => {
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': ['# Chasis', '', 'El prompt arranca con `# TAREA: <<TASK_ID>>` y lo rellena x-plan.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
    assert.doesNotMatch(out, /E · /);
  });

  // ── paso 3 del corte 1 (2026-12-10): reglas de Claude por ruta y reglas generadas ────────────
  test('23 · rojo F: una regla de Claude con `paths` que no matchea ningún archivo en git es una regla muerta', () => {
    const dir = crearFixture({
      'README.md': '# repo\n',
      '.claude/rules/30-zona-src.md': ['---', 'paths:', '  - "src/**"', '---', '', '# Zona src', 'La forma se lee en los archivos.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /F · /);
    assert.match(out, /src\/\*\*/);
  });

  test('24 · verde F: `paths` que matchea al menos un archivo en git; el glob no se juzga como puntero', () => {
    const dir = crearFixture({
      'src/index.ts': 'export {}\n',
      '.claude/rules/30-zona-src.md': ['---', 'paths:', '  - "src/**/*.ts"', '---', '', '# Zona src', 'La forma se lee en los archivos.', ''].join('\n'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('25 · rojo F: `paths` que existe en DISCO pero no en git — para el clon es una regla muerta (M3)', () => {
    const dir = crearFixture(
      { 'README.md': '# repo\n', '.claude/rules/30-zona-src.md': ['---', 'paths: ["src/**"]', '---', '', '# Zona', 'Texto.', ''].join('\n') },
      { sinVersionar: { 'src/index.ts': 'export {}\n' } },
    );
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /F · /);
  });

  test('26 · verde D: dos reglas GENERADAS por el mismo render (Claude y Cursor) no son dos fuentes de verdad', () => {
    const cuerpo = ['', '# Chasis', '', '- ❌ NEVER dar por hecha una tarea porque compila. ✅ ALWAYS correr el gate y pegar el resultado.', ''].join('\n');
    const marca = '<!-- chasis-kit v23 · GENERADO por node scripts/perfil-check.mjs --render desde chasis/regla/00-siempre.md y chasis/perfil.md. No editar a mano. -->';
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': marca + cuerpo,
      '.cursor/rules/00-chasis.mdc': ['---', 'description: chasis', 'alwaysApply: true', '---', marca].join('\n') + cuerpo,
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('27 · rojo D sigue: la misma línea en dos reglas escritas A MANO sí son dos fuentes de verdad', () => {
    const cuerpo = ['# Chasis', '', '- ❌ NEVER dar por hecha una tarea porque compila. ✅ ALWAYS correr el gate y pegar el resultado.', ''].join('\n');
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': cuerpo,
      '.cursor/rules/00-chasis.mdc': ['---', 'description: chasis', 'alwaysApply: true', '---', ''].join('\n') + cuerpo,
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /D · /);
  });

  test('28 · verde F: `.claude/**` (doble asterisco al final) matchea la propia regla en git — el glob del render (bug visto end-to-end, 2026-12-10)', () => {
    const dir = crearFixture({
      '.claude/rules/10-skills.md': ['---', 'paths:', '  - ".claude/**"', '  - "chasis/**"', '---', '', '# Capa del agente', 'Texto.', ''].join('\n'),
      'chasis/perfil.md': '# perfil\n',
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  // ── paso 4 del corte 1 (2026-12-10): las skills de Claude entran a A y E ────────────────────
  // Son punteros a chasis/procedimientos/: si el puntero miente o les quedó un {{…}}, el agente
  // sigue un procedimiento que no existe o rellena el hueco con el ejemplo (M4, M7).
  const SKILL = (cuerpo) => ['---', 'name: x-dev', 'description: implementar. Dispara con "/x-dev", "implementá".', '---', '', '# /x-dev', '', cuerpo, ''].join('\n');
  test('29 · rojo A: una skill que apunta a un procedimiento que no existe en git', () => {
    const dir = crearFixture({
      'chasis/perfil.md': '# perfil\n',
      '.claude/rules/00-chasis.md': '# Chasis\n',
      '.claude/skills/x-dev/SKILL.md': SKILL('Seguí `chasis/procedimientos/dev.md` tal cual.'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /A · /);
    assert.match(out, /skills\/x-dev\/SKILL\.md/);
  });

  test('30 · rojo E: una skill con un `{{…}}` sin minar', () => {
    const dir = crearFixture({
      '.claude/rules/00-chasis.md': '# Chasis\n',
      '.claude/skills/x-dev/SKILL.md': SKILL('Leer la ficha en `{{FUENTE_DE_ESTADO}}`.'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /E · /);
  });

  test('31 · verde: skill puntero a un procedimiento que existe; D no compara skills entre sí (comparten el gate a propósito)', () => {
    const gate = 'El gate de salida es el del procedimiento; se pega lleno, no se resume. Lo que rige por supuesto se dice.';
    const dir = crearFixture({
      'chasis/perfil.md': '# perfil\n',
      'chasis/procedimientos/dev.md': '# dev\n',
      'chasis/procedimientos/plan.md': '# plan\n',
      '.claude/rules/00-chasis.md': '# Chasis\n',
      '.claude/skills/x-dev/SKILL.md': SKILL(`Seguí \`chasis/procedimientos/dev.md\`. ${gate}`),
      '.claude/skills/x-plan/SKILL.md': SKILL(`Seguí \`chasis/procedimientos/plan.md\`. ${gate}`).replace('x-dev', 'x-plan'),
    });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('32 · el espejo del kit: sus skills, procedimientos, reglas generadas y docs del agente pasan juntos', SOLO_KIT, () => {
    const archivos = {};
    const copiar = (sub, filtro) => {
      const base = path.join(REPO_ROOT, sub);
      if (!fs.existsSync(base)) return;
      for (const f of fs.readdirSync(base, { recursive: true })) {
        const abs = path.join(base, f);
        if (fs.statSync(abs).isFile() && filtro(f)) archivos[`${sub}/${f}`] = fs.readFileSync(abs, 'utf8');
      }
    };
    copiar('.claude', (f) => /\.(md|mdc)$/.test(f));
    copiar('.cursor', (f) => /\.mdc$/.test(f));
    copiar('chasis', (f) => /\.md$/.test(f));
    copiar('scripts', (f) => /\.mjs$/.test(f));
    const dir = crearFixture({ ...archivos, 'package.json': JSON.stringify({ scripts: { test: 'node --test' } }) });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });
});
