// chasis-kit v31
/**
 * Spec de costo.mjs — M-costo (corte 1 paso 6d, análisis §13): medir el gasto de IA por sesión
 * ANTES de optimizar nada. Tokens, no dólares. Nunca bloquea (Q15).
 */
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const COSTO = path.join(REPO_ROOT, 'scripts', 'costo.mjs');
const tempDirs = [];
after(() => { for (const d of tempDirs) fs.rmSync(d, { recursive: true, force: true }); });
const GIT_CFG = ['-c', 'commit.gpgsign=false', '-c', 'user.email=fixture@convertix.local', '-c', 'user.name=fixture'];
const git = (cwd, args) => execFileSync('git', [...GIT_CFG, ...args], { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
function escribir(dir, rel, c) { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); }
function repo(archivos = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'costo-fixture-'));
  tempDirs.push(dir);
  git(dir, ['init', '-q', '-b', 'main']);
  escribir(dir, 'README.md', '# repo\n');
  for (const [rel, c] of Object.entries(archivos)) escribir(dir, rel, c);
  git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'base']);
  return dir;
}
// Un transcript como el real (2.1.336): líneas JSON; los mensajes del asistente traen message.usage y
// message.model; el streaming repite el MISMO mensaje (mismo requestId) en varias líneas.
const msg = (requestId, usage, model = 'claude-opus-5-5') => JSON.stringify({ type: 'assistant', requestId, message: { id: `m_${requestId}`, model, usage } });
const USAGE_A = { input_tokens: 2, cache_creation_input_tokens: 30000, cache_read_input_tokens: 20000, output_tokens: 50 };
const USAGE_B = { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 50000, output_tokens: 700 };
// El transcript vive FUERA del repo, como el real (~/.claude/projects/…): no puede ensuciar el árbol.
const transcript = (dir, lineas, nombre = 't.jsonl') => { const t = fs.mkdtempSync(path.join(os.tmpdir(), 'costo-transcript-')); tempDirs.push(t); const f = path.join(t, nombre); fs.writeFileSync(f, lineas.join('\n') + '\n'); return f; };
const evento = (dir, transcript_path, session_id = 'ses-1') => JSON.stringify({ session_id, transcript_path, hook_event_name: 'Stop', stop_hook_active: false, cwd: dir });
function registrar(dir, stdin) {
  const r = spawnSync(process.execPath, [COSTO, '--registrar'], { cwd: dir, input: stdin, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
function informe(dir, args = []) {
  const r = spawnSync(process.execPath, [COSTO, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const leer = (dir) => fs.readFileSync(path.join(dir, '.git', 'chasis', 'costo.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

describe('costo --registrar', () => {
  test('1 · suma el usage del transcript por sesión, dedupe por requestId (el streaming repite el mensaje) y escribe UNA línea en .git/chasis/costo.jsonl', () => {
    const dir = repo();
    const t = transcript(dir, [msg('r1', USAGE_A), msg('r1', USAGE_A), msg('r2', USAGE_B), JSON.stringify({ type: 'user', message: { role: 'user', content: 'hola' } })]);
    const { code, out } = registrar(dir, evento(dir, t));
    assert.equal(code, 0);
    assert.equal(out, '', 'sin techo no habla');
    const filas = leer(dir);
    assert.equal(filas.length, 1);
    const f = filas[0];
    assert.equal(f.session_id, 'ses-1');
    assert.equal(f.mensajes, 2);
    assert.equal(f.tokens.salida, 750);
    assert.equal(f.tokens.entrada, 12);
    assert.equal(f.tokens.cache_creada, 30000);
    assert.equal(f.tokens.cache_leida, 70000);
    assert.deepEqual(Object.keys(f.modelos), ['claude-opus-5-5']);
    assert.equal(f.head, git(dir, ['rev-parse', '--short', 'HEAD']));
    assert.equal(f.rama, 'main');
    assert.match(f.fecha, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(git(dir, ['status', '--porcelain']), '', 'nada en el árbol: el registro vive en .git/');
  });

  test('2 · la misma sesión registrada dos veces es UNA fila actualizada (upsert); otra sesión es otra fila', () => {
    const dir = repo();
    const t = transcript(dir, [msg('r1', USAGE_A)]);
    registrar(dir, evento(dir, t));
    const t2 = transcript(dir, [msg('r1', USAGE_A), msg('r2', USAGE_B)]);
    registrar(dir, evento(dir, t2));
    assert.equal(leer(dir).length, 1);
    assert.equal(leer(dir)[0].tokens.salida, 750);
    registrar(dir, evento(dir, transcript(dir, [msg('r9', USAGE_B)], 'u.jsonl'), 'ses-2'));
    assert.equal(leer(dir).length, 2);
  });

  test('3 · H10: transcript sin usage, inexistente o stdin raro → exit 0, aviso en stderr, NO escribe un número inventado', () => {
    const dir = repo();
    const a = registrar(dir, evento(dir, path.join(dir, 'no-existe.jsonl')));
    assert.equal(a.code, 0); assert.match(a.err, /no pude/i);
    const b = registrar(dir, evento(dir, transcript(dir, [JSON.stringify({ type: 'assistant', message: { model: 'x' } })])));
    assert.equal(b.code, 0); assert.match(b.err, /no pude/i);
    const c = registrar(dir, 'basura');
    assert.equal(c.code, 0);
    assert.ok(!fs.existsSync(path.join(dir, '.git', 'chasis', 'costo.jsonl')));
  });

  test('4 · P16 respondida con un techo («300 tokens» de salida): avisa UNA vez por sesión al superarlo, como systemMessage, y nunca bloquea; sin P16, silencio', () => {
    const perfil = ['<!-- chasis-kit v29 · perfil del repo · preguntas: v3 -->', '# Perfil de `x`', '', '> Confirmado por: f, 2026-12-10.', '', '## P16 · ¿Cuánto puede costar una ficha?', '', '- **Respuesta:** 300 tokens de salida por sesión; si se pasa, se parte la ficha', '- **Fuente:** respondido por f, 2026-12-10', ''].join('\n');
    const dir = repo({ 'chasis/perfil.md': perfil });
    const t = transcript(dir, [msg('r1', USAGE_A), msg('r2', USAGE_B)]);
    const a = registrar(dir, evento(dir, t));
    assert.equal(a.code, 0);
    const json = JSON.parse(a.out);
    assert.match(json.systemMessage, /750/);
    assert.match(json.systemMessage, /300/);
    assert.doesNotMatch(a.out, /"decision"/);
    const b = registrar(dir, evento(dir, t));
    assert.equal(b.out, '', 'el aviso se da una vez por sesión');
    const sinTecho = repo();
    assert.equal(registrar(sinTecho, evento(sinTecho, transcript(sinTecho, [msg('r1', USAGE_B)]))).out, '');
  });
});

describe('costo (informe)', () => {
  test('5 · sin nada medido → 2 (no pude medir), con el cómo activarlo', () => {
    const dir = repo();
    const { code, out } = informe(dir);
    assert.equal(code, 2, out);
    assert.match(out, /settings\.json|Stop/);
  });

  test('6 · con registros: totales por día, por sesión y por commit, en tokens', () => {
    const dir = repo();
    registrar(dir, evento(dir, transcript(dir, [msg('r1', USAGE_A)]), 'ses-1'));
    registrar(dir, evento(dir, transcript(dir, [msg('r2', USAGE_B)], 'u.jsonl'), 'ses-2'));
    const { code, out } = informe(dir);
    assert.equal(code, 0, out);
    assert.match(out, /2 sesi/);
    assert.match(out, /salida[^\n]*750/);
    assert.match(out, new RegExp(git(dir, ['rev-parse', '--short', 'HEAD'])));
    assert.doesNotMatch(out, /USD|\$/);
  });
});


// ── paso 10 (v31): subagentes, fase y duración — anexo §8 ─────────────────────────────────────
// Lo medido en 2.1.336 (anexo §8, corrida C): cada subagente escribe su propio transcript en
// `<dir del transcript>/<sesión>/subagents/agent-<id>.jsonl`, con `.meta.json` (agentType, toolUseId de
// la llamada) y, si es una skill con `context: fork`, `.forked-skill.json` ({ skillName }).
const T0 = Date.parse('2026-12-10T10:00:00.000Z');
const ts = (s) => new Date(T0 + s * 1000).toISOString();
const humano = (s, content) => JSON.stringify({ type: 'user', timestamp: ts(s), message: { role: 'user', content } });
const resultado = (s, id = 'toolu_x') => JSON.stringify({ type: 'user', timestamp: ts(s), sourceToolUseID: id, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
const meta = (s, content) => JSON.stringify({ type: 'user', isMeta: true, timestamp: ts(s), message: { role: 'user', content: [{ type: 'text', text: content }] } });
const asis = (s, requestId, usage, { model = 'claude-opus-5-5', skill = null, toolId = 'toolu_x' } = {}) => JSON.stringify({
  type: 'assistant', timestamp: ts(s), requestId,
  message: { id: `m_${requestId}`, model, usage, content: skill ? [{ type: 'tool_use', id: toolId, name: 'Skill', input: { skill } }] : [{ type: 'text', text: '…' }] },
});
const USAGE_C = { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 1000, output_tokens: 5 };
// Arma transcript + subagentes como el real: <tmp>/<sid>.jsonl y <tmp>/<sid>/subagents/…
function sesion(lineas, subagentes = [], sid = 'ses-1') {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'costo-transcript-')); tempDirs.push(t);
  const f = path.join(t, `${sid}.jsonl`);
  fs.writeFileSync(f, lineas.join('\n') + '\n');
  for (const sa of subagentes) {
    const d = path.join(t, sid, 'subagents');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, `agent-${sa.id}.jsonl`), sa.lineas.join('\n') + '\n');
    fs.writeFileSync(path.join(d, `agent-${sa.id}.meta.json`), JSON.stringify({ agentType: sa.agentType ?? 'general-purpose', toolUseId: sa.toolUseId ?? 'toolu_otro' }));
    if (sa.skill) fs.writeFileSync(path.join(d, `agent-${sa.id}.forked-skill.json`), JSON.stringify({ forkedSkill: true, skillName: sa.skill }));
  }
  return f;
}

describe('costo --registrar · subagentes, fase y duración (paso 10)', () => {
  test('7 · los subagentes cuentan: el total suma su transcript aparte, y uno sin skill va a la fase «subagentes» con su modelo', () => {
    const dir = repo();
    const t = sesion([humano(0, 'leé la bóveda'), asis(1, 'r1', USAGE_A)], [{ id: 'a1', agentType: 'Explore', lineas: [asis(2, 's1', USAGE_B, { model: 'claude-haiku-5-5' })] }]);
    assert.equal(registrar(dir, evento(dir, t)).code, 0);
    const f = leer(dir)[0];
    assert.equal(f.tokens.salida, 750, 'v29 contaba sólo el transcript principal: 50');
    assert.equal(f.mensajes, 2);
    assert.equal(f.fases.subagentes.tokens.salida, 700);
    assert.deepEqual(Object.keys(f.fases.subagentes.modelos), ['claude-haiku-5-5']);
    assert.equal(f.fases['sesión'].tokens.salida, 50);
  });

  test('8 · fase = la skill activa (por la herramienta Skill o por /x-…) hasta el próximo prompt humano; un mensaje meta no corta', () => {
    const dir = repo();
    const t = sesion([
      humano(0, 'implementá la línea'),
      asis(1, 'r1', USAGE_C, { skill: 'x-dev', toolId: 'toolu_d' }), // la decisión de ruteo es de la sesión
      resultado(2, 'toolu_d'), meta(2, 'Base directory for this skill: …'),
      asis(3, 'r2', USAGE_B), // ya dentro de x-dev
      humano(10, 'otra cosa'),
      asis(11, 'r3', USAGE_A), // un prompt humano corta: vuelve a la sesión
      humano(20, '<command-message>x-plan</command-message>\n<command-name>/x-plan</command-name>\n<command-args>F-1</command-args>'),
      asis(21, 'r4', USAGE_C),
    ]);
    registrar(dir, evento(dir, t));
    const { fases } = leer(dir)[0];
    assert.equal(fases['x-dev'].tokens.salida, 700);
    assert.equal(fases['x-dev'].mensajes, 1);
    assert.equal(fases['sesión'].tokens.salida, 55);
    assert.equal(fases['x-plan'].tokens.salida, 5);
  });

  test('9 · skill con context: fork: sus tokens vienen del subagente (forked-skill.json), su duración de la llamada en la sesión; lo que sigue en la sesión es de la sesión', () => {
    const dir = repo();
    const t = sesion([
      humano(0, 'revisá la ficha'),
      asis(1, 'r1', USAGE_C, { skill: 'x-review', toolId: 'toolu_f' }),
      resultado(31, 'toolu_f'),
      asis(32, 'r2', USAGE_A),
    ], [{ id: 'f1', skill: 'x-review', toolUseId: 'toolu_f', lineas: [asis(2, 's1', USAGE_B, { model: 'claude-sonnet-5-5' }), asis(30, 's2', USAGE_C, { model: 'claude-sonnet-5-5' })] }]);
    registrar(dir, evento(dir, t));
    const { fases, duracion_s: total } = leer(dir)[0];
    assert.equal(fases['x-review'].tokens.salida, 705);
    assert.deepEqual(Object.keys(fases['x-review'].modelos), ['claude-sonnet-5-5']);
    assert.equal(fases['x-review'].duracion_s, 30, 'la llamada bloquea 30 s; el subagente no se suma dos veces');
    assert.equal(fases['sesión'].tokens.salida, 55);
    assert.equal(fases['sesión'].duracion_s, 2);
    assert.equal(total, 32);
    assert.equal(fases.subagentes, undefined);
  });

  test('10 · duración = tiempo de agente: los intervalos entre entradas, SIN la espera hasta un prompt humano', () => {
    const dir = repo();
    // Como el real: entre los mensajes hay entradas de servicio sin timestamp (last-prompt, data-flow-records…)
    // y adjuntos con el suyo; ninguna corta un intervalo (visto en la corrida C del anexo §8: daba 0 s).
    const ruido = JSON.stringify({ type: 'last-prompt' });
    const adjunto = (s) => JSON.stringify({ type: 'attachment', timestamp: ts(s) });
    const t = sesion([ruido, humano(0, 'a'), adjunto(0), ruido, asis(2, 'r1', USAGE_C), ruido, resultado(3), adjunto(3), asis(5, 'r2', USAGE_C), ruido, humano(1000, 'b'), asis(1004, 'r3', USAGE_C), ruido]);
    registrar(dir, evento(dir, t));
    const f = leer(dir)[0];
    assert.equal(f.duracion_s, 9, '2 + 1 + 2 + 4; los 995 s de espera son de la persona');
    assert.equal(f.fases['sesión'].duracion_s, 9);
  });
});

describe('costo (informe) · por fase', () => {
  test('11 · el informe suma por fase: tokens, modelos y duración', () => {
    const dir = repo();
    registrar(dir, evento(dir, sesion([humano(0, 'x'), asis(1, 'r1', USAGE_C, { skill: 'x-dev', toolId: 'toolu_d' }), resultado(2, 'toolu_d'), asis(4, 'r2', USAGE_B)])));
    const { code, out } = informe(dir);
    assert.equal(code, 0, out);
    assert.match(out, /Por fase/);
    assert.match(out, /x-dev[^\n]*salida 700[^\n]*\b3 s/);
  });
});
