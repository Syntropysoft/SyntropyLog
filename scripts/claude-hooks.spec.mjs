// chasis-kit v41
/**
 * Spec de los hooks de Claude Code versionados (corte 1 paso 6c, 2026-12-10):
 * .claude/settings.json → .claude/hooks/precompact-estado.mjs (PreCompact) y stop-learn.mjs (Stop).
 *
 * Contrato de Claude Code (code.claude.com/docs/en/hooks, leído entero el 2026-12-10): exit 0 sigue
 * y aplica el JSON de stdout; exit 2 bloquea (PreCompact: bloquea la compactación; Stop: impide que
 * Claude termine); otro código es error no bloqueante. El stdout de un PreCompact son las
 * instrucciones del resumen, tope 10 000 caracteres; su `systemMessage` se descarta. Contrato del
 * kit encima: los dos hooks SIEMPRE salen 0 (Q14: nunca bloquean); «no pude medir» = exit 0 con
 * aviso en stderr y la salida mínima que no depende de lo que falló.
 */
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
// Los casos que prueban el ESPEJO del kit (copiar/ contra su propia plantilla) sólo valen adentro del kit: en un
// repo instalado, chasis/ y .claude/ son los del repo (integral-kit-negocio, 2026-12-10: 4 casos en rojo). Se
// saltean diciéndolo, como el caso del hook del kit en pre-commit.spec.
const EN_EL_KIT = path.basename(REPO_ROOT) === 'copiar' && fs.existsSync(path.join(REPO_ROOT, '..', 'VERSION'));
const SOLO_KIT = { skip: !EN_EL_KIT && 'prueba el espejo copiar/ del kit: fuera del kit no aplica' };
const HOOKS = path.join(REPO_ROOT, '.claude', 'hooks');
const SETTINGS = path.join(REPO_ROOT, '.claude', 'settings.json');
const PRECOMPACT = path.join(HOOKS, 'precompact-estado.mjs');
const STOP = path.join(HOOKS, 'stop-learn.mjs');
const P17 = path.join(HOOKS, 'p17-fase.mjs');

const tempDirs = [];
after(() => { for (const d of tempDirs) fs.rmSync(d, { recursive: true, force: true }); });
const GIT_CFG = ['-c', 'commit.gpgsign=false', '-c', 'user.email=fixture@convertix.local', '-c', 'user.name=fixture'];
const git = (cwd, args) => execFileSync('git', [...GIT_CFG, ...args], { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
function escribir(dir, rel, c) { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); }
function repo(archivos = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-hooks-fixture-'));
  tempDirs.push(dir);
  git(dir, ['init', '-q', '-b', 'main']);
  escribir(dir, 'README.md', '# repo\n');
  for (const [rel, c] of Object.entries(archivos)) escribir(dir, rel, c);
  git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'base']);
  return dir;
}
// Corre un hook como lo corre Claude: cwd = el repo, CLAUDE_PROJECT_DIR puesto, el evento por stdin.
function hook(script, dir, stdin, env = {}) {
  const r = spawnSync(process.execPath, [script], { cwd: dir, input: stdin, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir, ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const PERFIL_CON_P3 = ['<!-- chasis-kit v28 · perfil del repo · preguntas: v2 -->', '# Perfil de `x`', '', '> Confirmado por: f, 2026-12-10.', '', '## P3 · ¿Dónde viven las fichas?', '', '- **Respuesta:** en `docs/BACKLOG.md`, una sección por ficha', '- **Fuente:** respondido por f, 2026-12-10', ''].join('\n');

describe('settings.json', () => {
  test('1 · cablea PreCompact y Stop a scripts que EXISTEN en git, por $CLAUDE_PROJECT_DIR y con timeout corto', SOLO_KIT, () => {
    const cfg = JSON.parse(fs.readFileSync(SETTINGS, 'utf8'));
    for (const ev of ['PreCompact', 'Stop', 'PreToolUse']) {
      assert.ok(Array.isArray(cfg.hooks?.[ev]) && cfg.hooks[ev].length, `falta hooks.${ev}`);
      for (const grupo of cfg.hooks[ev]) for (const h of grupo.hooks) {
        assert.equal(h.type, 'command');
        assert.match(h.command, /^node "\$CLAUDE_PROJECT_DIR\/(\.claude\/hooks\/[a-z0-9-]+\.mjs|scripts\/costo\.mjs)"( --registrar)?$/, h.command);
        const rel = h.command.match(/\.claude\/hooks\/[a-z0-9-]+\.mjs|scripts\/costo\.mjs/)[0];
        assert.ok(fs.existsSync(path.join(REPO_ROOT, rel)), `${rel} no existe`);
        assert.ok(execFileSync('git', ['ls-files', '--', path.join('copiar', rel)], { cwd: path.resolve(REPO_ROOT, '..'), encoding: 'utf8' }).trim() || process.env.CHASIS_SIN_GIT, `${rel} no está en git`);
        assert.ok(h.timeout && h.timeout <= 15, 'un hook lento frena cada turno: timeout ≤ 15 s');
      }
    }
    assert.equal(cfg.disableAllHooks, undefined);
    assert.ok(cfg.hooks.Stop.some((g) => g.hooks.some((h) => /costo\.mjs" --registrar$/.test(h.command))), 'M-costo: el Stop registra el gasto de la sesión (6d)');
    assert.ok(cfg.hooks.PreToolUse.some((g) => g.hooks.some((h) => /p17-fase\.mjs"$/.test(h.command))), 'P17: el PreToolUse frena la fase que no corre con su modelo (v36)');
  });
});

describe('precompact-estado', () => {
  const evento = (trigger = 'auto') => JSON.stringify({ session_id: 's', transcript_path: '/x', cwd: '.', hook_event_name: 'PreCompact', trigger, custom_instructions: null });

  test('2 · exit 0 siempre; stdout son instrucciones para el resumen, ≤ 10 000 caracteres, y nombran la fuente de estado de P3', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_CON_P3 });
    const { code, out } = hook(PRECOMPACT, dir, evento());
    assert.equal(code, 0);
    assert.ok(out.length > 0 && out.length <= 10000, `stdout: ${out.length} caracteres`);
    assert.match(out, /docs\/BACKLOG\.md/);
    assert.match(out, /verific/i);
    assert.doesNotMatch(out, /"decision"\s*:\s*"block"/);
  });

  test('3 · sin perfil ni ficha (sesión de exploración, Q14): sólo lo verificado / no verificado; nunca bloquea', () => {
    const dir = repo();
    const { code, out } = hook(PRECOMPACT, dir, evento('manual'));
    assert.equal(code, 0);
    assert.match(out, /sin fuente de estado/i);
    assert.match(out, /verific/i);
  });

  test('4 · stdin basura o fuera de un repo git: exit 0 igual, con la salida mínima y el aviso en stderr (no pude medir ≠ bloquear)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-hooks-nogit-')); tempDirs.push(dir);
    const { code, out, err } = hook(PRECOMPACT, dir, 'esto no es json');
    assert.equal(code, 0);
    assert.match(out, /verific/i);
    assert.match(err, /no pude/i);
  });

  test('5 · lo que diga de git es del repo real: rama y cantidad de archivos modificados', () => {
    const dir = repo();
    escribir(dir, 'src/a.ts', 'x');
    const { out } = hook(PRECOMPACT, dir, evento());
    assert.match(out, /main/);
    assert.match(out, /1 archivo/);
  });
});

describe('stop-learn', () => {
  const evento = JSON.stringify({ session_id: 's', hook_event_name: 'Stop', stop_hook_active: false });

  test('6 · primera corrida: silencio (sin baseline no hay commit nuevo); el estado vive en .git/, nunca en el árbol', () => {
    const dir = repo();
    const { code, out } = hook(STOP, dir, evento);
    assert.equal(code, 0);
    assert.equal(out, '');
    assert.ok(fs.existsSync(path.join(dir, '.git', 'chasis', 'stop-learn.state')), 'el estado va en .git/chasis/');
    assert.equal(git(dir, ['status', '--porcelain']), '', 'el hook no puede ensuciar el árbol');
  });

  test('7 · HEAD avanzó desde la última corrida: UNA vez el aviso de correr learn, como systemMessage; la siguiente, silencio', () => {
    const dir = repo();
    hook(STOP, dir, evento);
    escribir(dir, 'src/a.ts', 'x'); git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'avanza']);
    const a = hook(STOP, dir, evento);
    assert.equal(a.code, 0);
    const json = JSON.parse(a.out);
    assert.match(json.systemMessage, /learn/);
    assert.doesNotMatch(a.out, /"decision"/, 'el Stop del kit nunca impide terminar');
    const b = hook(STOP, dir, evento);
    assert.equal(b.out, '');
  });

  test('8 · fuera de un repo git, o con stop_hook_active: exit 0 y silencio', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-hooks-nogit-')); tempDirs.push(dir);
    const a = hook(STOP, dir, evento);
    assert.equal(a.code, 0); assert.equal(a.out, '');
    const r = repo();
    const b = hook(STOP, r, JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: true }));
    assert.equal(b.code, 0); assert.equal(b.out, '');
  });
});

// ── p17-fase (v36, anexo §8): frenar cuando la fase no corre con el modelo o el esfuerzo de P17 ──────────────
// Medido en 2.1.336: PreToolUse trae effort.level (adentro de una skill, el de la skill); el modelo no viene en
// el evento, está en el transcript (message.model) desde la primera herramienta de la fase.
describe('p17-fase', () => {
  const PERFIL_P17 = ['<!-- chasis-kit v36 · perfil del repo · preguntas: v4 -->', '# Perfil de `x`', '', '> Confirmado por: f, 2026-12-10.', '',
    '## P17 · ¿Qué modelo y esfuerzo usa cada fase?', '', '- **Respuesta:** la tabla de esta sección', '- **Fuente:** respondido por f, 2026-12-10', '',
    '| Fase | Skill | Modelo | Esfuerzo | Cómo corre |', '| :-- | :-- | :-- | :-- | :-- |',
    '| implementar | `x-dev` | `opus` (sesión) | `medium` | sesión principal |',
    '| ficha → prompt | `x-plan` | `sonnet` | `medium` | fork |', ''].join('\n');
  const linea = (o) => JSON.stringify(o);
  const humano = (c) => linea({ type: 'user', timestamp: '2026-12-10T10:00:00.000Z', message: { role: 'user', content: c } });
  const asis = (model, skill) => linea({ type: 'assistant', timestamp: '2026-12-10T10:00:01.000Z', requestId: `r${Math.random()}`, message: { model, content: skill ? [{ type: 'tool_use', id: `t_${skill}`, name: 'Skill', input: { skill } }] : [{ type: 'text', text: '…' }] } });
  const resultado = (id) => linea({ type: 'user', sourceToolUseID: id, timestamp: '2026-12-10T10:00:02.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  const transcript = (lineas) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p17-transcript-')); tempDirs.push(d); const f = path.join(d, 't.jsonl'); fs.writeFileSync(f, lineas.join('\n') + '\n'); return f; };
  const enFase = (model, skill = 'x-dev') => transcript([humano('implementá el login'), asis(model, skill), resultado(`t_${skill}`)]);
  const evento = (tp, { sid = 's1', effort = 'medium', tool = 'Bash' } = {}) => JSON.stringify({ session_id: sid, transcript_path: tp, hook_event_name: 'PreToolUse', tool_name: tool, tool_input: {}, effort: { level: effort } });

  test('9 · la fase x-dev pide Opus en la sesión y la sesión corre en Fable: exit 2 con el aviso (frená y preguntá); una vez por fase y sesión', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    const tp = enFase('claude-fable-5-2');
    const a = hook(P17, dir, evento(tp));
    assert.equal(a.code, 2, a.err);
    assert.match(a.err, /x-dev/); assert.match(a.err, /opus/); assert.match(a.err, /fable/); assert.match(a.err, /frená|Frená/);
    assert.equal(hook(P17, dir, evento(tp)).code, 0, 'la persona ya decidió: la fase no vuelve a frenar en esta sesión');
    assert.equal(hook(P17, dir, evento(tp, { sid: 's2' })).code, 2, 'otra sesión, otro aviso');
    assert.equal(git(dir, ['status', '--porcelain']), '', 'el estado vive en .git/');
  });

  test('10 · con el modelo y el esfuerzo de P17: silencio; con otro esfuerzo, frena', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    const ok = hook(P17, dir, evento(enFase('claude-opus-5-5')));
    assert.equal(ok.code, 0, ok.err); assert.equal(ok.out, ''); assert.equal(ok.err, '');
    const alto = hook(P17, dir, evento(enFase('claude-opus-5-5'), { sid: 's3', effort: 'high' }));
    assert.equal(alto.code, 2, alto.err);
    assert.match(alto.err, /high/); assert.match(alto.err, /medium/);
  });

  test('15 · no frena adentro de un subagente ni por una fila «subagente»: su modelo y su esfuerzo los fija su frontmatter y los vigila F (v41)', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17.replace(/\n$/, '\n| leer documentación | `x-lector` | `haiku` | `low` | subagente |\n') });
    // Doc oficial de hooks (2026-12-11): una herramienta llamada adentro de un subagente dispara el mismo
    // PreToolUse, con `agent_id` y `agent_type`, y `effort.level` es el del subagente. La fase de la sesión
    // (x-dev, `medium`) no es la suya: sin este caso, x-lector en `low` frenaba a la sesión que lo llamó.
    const adentro = JSON.stringify({ session_id: 's20', transcript_path: enFase('claude-opus-5-5'), hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: {}, effort: { level: 'low' }, agent_id: 'a1', agent_type: 'x-lector' });
    const r = hook(P17, dir, adentro);
    assert.equal(r.code, 0, r.err); assert.equal(r.out, ''); assert.equal(r.err, '');
    // La misma sesión, afuera del subagente, sigue vigilada.
    assert.equal(hook(P17, dir, evento(enFase('claude-opus-5-5'), { sid: 's20', effort: 'low' })).code, 2);
    // Una fila «subagente» no es una fase de la sesión principal, igual que una de fork.
    assert.equal(hook(P17, dir, evento(enFase('claude-fable-5-2', 'x-lector'), { sid: 's21' })).code, 0);
  });

  test('11 · no frena lo que no le toca: una fase en fork (la vigila F), trabajo sin skill, o la llamada misma a Skill', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    assert.equal(hook(P17, dir, evento(enFase('claude-fable-5-2', 'x-plan'))).code, 0);
    assert.equal(hook(P17, dir, evento(transcript([humano('contame el repo'), asis('claude-fable-5-2')]))).code, 0);
    assert.equal(hook(P17, dir, evento(enFase('claude-fable-5-2'), { tool: 'Skill' })).code, 0);
    const otroPrompt = transcript([humano('implementá'), asis('claude-fable-5-2', 'x-dev'), resultado('t_x-dev'), humano('gracias, contame otra cosa'), asis('claude-fable-5-2')]);
    assert.equal(hook(P17, dir, evento(otroPrompt)).code, 0, 'un prompt humano cierra la fase');
  });

  test('13 · primera acción de la sesión: el mensaje con el modelo todavía no está, pero la `api-request` ya lo trae en params.model (medido con /x-dev en Sonnet: sin esto no frenaba)', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    const tp = transcript([
      humano('<command-message>x-dev</command-message>\n<command-name>/x-dev</command-name>\n<command-args>agregá una línea</command-args>'),
      linea({ type: 'api-request-shape', shape: { tools: [{ model: 'claude-opus-5-5' }] } }), // no es el modelo de la sesión
      linea({ type: 'api-request', querySource: 'sdk', params: { model: 'claude-sonnet-5-5', output_config: { effort: 'medium' } } }),
    ]);
    const r = hook(P17, dir, evento(tp));
    assert.equal(r.code, 2, r.err);
    assert.match(r.err, /sonnet/);
  });

  test('12 · no pude medir → exit 0, nunca frena a ciegas: sin perfil, sin tabla, sin modelo en el transcript, transcript inexistente o stdin basura', () => {
    const sin = repo();
    assert.equal(hook(P17, sin, evento(enFase('claude-fable-5-2'))).code, 0);
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    assert.equal(hook(P17, dir, evento(transcript([humano('implementá'), linea({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't_x-dev', name: 'Skill', input: { skill: 'x-dev' } }] } })]))).code, 0);
    assert.equal(hook(P17, dir, evento('/no/existe.jsonl')).code, 0);
    assert.equal(hook(P17, dir, 'basura').code, 0);
  });

  test('14 · fase de P17 activa y no pudo medir (sin modelo en el transcript, o sin effort en el evento): no frena, pero lo dice a la persona — una vez por sesión (revisión 2026-12-11, hallazgo 6)', () => {
    const dir = repo({ 'chasis/perfil.md': PERFIL_P17 });
    // El formato del transcript cambió: la Skill está, el modelo no aparece en ningún lado.
    const sinModelo = transcript([humano('implementá'), linea({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't_x-dev', name: 'Skill', input: { skill: 'x-dev' } }] } })]);
    const a = hook(P17, dir, evento(sinModelo));
    assert.equal(a.code, 0, 'no frena a ciegas');
    const msg = JSON.parse(a.out).systemMessage;
    assert.match(msg, /x-dev/); assert.match(msg, /no pudo leer el modelo/); assert.match(msg, /p17-fase\.mjs/);
    assert.equal(hook(P17, dir, evento(sinModelo)).out, '', 'una vez por sesión: no repite en cada herramienta');
    // Sin effort en el evento, con el modelo correcto: también lo dice.
    const b = hook(P17, dir, JSON.stringify({ session_id: 's9', transcript_path: enFase('claude-opus-5-5'), hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {} }));
    assert.equal(b.code, 0, b.err);
    assert.match(JSON.parse(b.out).systemMessage, /el esfuerzo/);
    // Sin fase de P17 activa no hay nada que vigilar: silencio.
    const libre = hook(P17, dir, evento(transcript([humano('contame el repo'), linea({ type: 'assistant', message: { content: [{ type: 'text', text: '…' }] } })]), { sid: 's10' }));
    assert.equal(libre.out, '');
    assert.equal(git(dir, ['status', '--porcelain']), '', 'el estado vive en .git/');
  });
});
