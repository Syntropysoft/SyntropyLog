// chasis-kit v27
/**
 * Spec de chasis-ci.mjs — la red final (corte 1 paso 6b, 2026-12-10).
 *
 * Cada caso es un repo git efímero con una rama base y los gates del kit copiados a scripts/.
 * Lo que se afirma: la pregunta del CI es «¿esta rama EMPEORA el chasis respecto de la base?»,
 * no «¿está sano?». Un huérfano nuevo → 1; el mismo huérfano ya en la base → 0; sin base
 * resoluble → 2 (no se pudo medir ≠ repo roto).
 */
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCRIPTS = path.join(REPO_ROOT, 'scripts');
const GATES = ['chasis-check.mjs', 'contexto-check.mjs', 'perfil-check.mjs', 'docs-linkcheck.mjs', 'chasis-ci.mjs'];

const tempDirs = [];
after(() => { for (const d of tempDirs) fs.rmSync(d, { recursive: true, force: true }); });

const GIT_CFG = ['-c', 'commit.gpgsign=false', '-c', 'user.email=fixture@convertix.local', '-c', 'user.name=fixture'];
const git = (cwd, args) => execFileSync('git', [...GIT_CFG, ...args], { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
function escribir(dir, rel, contenido) {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contenido);
}
const SANA = { '.claude/rules/00-chasis.md': '# Chasis\n\nVer `.claude/skills/a/SKILL.md`.\n', '.claude/skills/a/SKILL.md': '---\nname: a\ndescription: a. Dispara con "/a".\n---\n# a\n' };
const ROTA = { '.claude/rules/00-chasis.md': '# Chasis\n\nVer `.claude/skills/a/SKILL.md` y `.claude/no-existe.md`.\n' };

// Repo con rama base `main` (archivos `base`), y una rama `feature` encima (archivos `rama`).
function crearRepo({ base = SANA, rama = {}, conScriptsEnBase = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chasis-ci-fixture-'));
  tempDirs.push(dir);
  git(dir, ['init', '-q', '-b', 'main']);
  if (conScriptsEnBase) for (const g of GATES) fs.copyFileSync(path.join(SCRIPTS, g), path.join(dir, 'scripts', g).replace(/scripts\/.*$/, (m) => (fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true }), m)));
  escribir(dir, 'README.md', '# repo\n');
  for (const [rel, c] of Object.entries(base)) escribir(dir, rel, c);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'base']);
  git(dir, ['checkout', '-qb', 'feature']);
  if (!conScriptsEnBase) for (const g of GATES) fs.copyFileSync(path.join(SCRIPTS, g), path.join(dir, 'scripts', g).replace(/scripts\/.*$/, (m) => (fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true }), m)));
  for (const [rel, c] of Object.entries(rama)) escribir(dir, rel, c);
  if (Object.keys(rama).length || !conScriptsEnBase) { git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'rama']); }
  return dir;
}
function correr(dir, args = ['--base', 'main']) {
  const r = spawnSync(process.execPath, [path.join(dir, 'scripts/chasis-ci.mjs'), ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, CHASIS_BASE: '' } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe('chasis-ci', () => {
  test('1 · rojo: la rama agrega un puntero roto que la base no tenía → 1, y reporta SÓLO lo nuevo', () => {
    const dir = crearRepo({ rama: ROTA });
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /no-existe\.md/);
    assert.match(out, /EMPEORA|empeora/);
  });

  test('2 · verde: el mismo puntero roto ya estaba en la base — la rama no empeora → 0 (trinquete)', () => {
    const dir = crearRepo({ base: { ...SANA, ...ROTA }, rama: { 'src/a.ts': 'export {}\n' } });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
    assert.match(out, /no empeora/);
  });

  test('3 · verde: rama sana sobre base sana → 0', () => {
    const dir = crearRepo({ rama: { 'src/a.ts': 'export {}\n' } });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
  });

  test('4 · no pude medir: una base que no existe → 2, nunca un veredicto', () => {
    const dir = crearRepo({ rama: ROTA });
    const { code, out } = correr(dir, ['--base', 'rama-que-no-existe']);
    assert.equal(code, 2, out);
    assert.match(out, /rama-que-no-existe/);
  });

  test('5 · sobre la rama base misma (merge-base = HEAD): se compara con el commit anterior — el push a main también se mide', () => {
    const dir = crearRepo();
    git(dir, ['checkout', '-q', 'main']);
    for (const [rel, c] of Object.entries(ROTA)) escribir(dir, rel, c);
    git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'rompe main']);
    const { code, out } = correr(dir);
    assert.equal(code, 1, out);
    assert.match(out, /no-existe\.md/);
  });

  test('6 · primera instalación: la base no tiene los gates; la rama los trae limpios → 0, y los trae con un problema → 1', () => {
    const limpia = crearRepo({ conScriptsEnBase: false, base: {}, rama: SANA });
    const a = correr(limpia);
    assert.equal(a.code, 0, a.out);
    const rota = crearRepo({ conScriptsEnBase: false, base: {}, rama: { ...SANA, ...ROTA } });
    const b = correr(rota);
    assert.equal(b.code, 1, b.out);
  });

  test('7 · un gate que sale 2 (no pudo medir) no es un problema nuevo: se avisa y se sigue con los demás', () => {
    // perfil-check sale 2 sin chasis/perfil.md en git: tiene que quedar como aviso, no como rojo.
    const dir = crearRepo({ rama: { 'src/a.ts': 'export {}\n' } });
    const { code, out } = correr(dir);
    assert.equal(code, 0, out);
    assert.match(out, /perfil-check.*no pudo medir|no pudo medir.*perfil-check/);
  });

  test('8 · la base se toma de CHASIS_BASE si no viene --base', () => {
    const dir = crearRepo({ rama: ROTA });
    const r = spawnSync(process.execPath, [path.join(dir, 'scripts/chasis-ci.mjs')], { cwd: dir, encoding: 'utf8', env: { ...process.env, CHASIS_BASE: 'main' } });
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`);
  });
});
