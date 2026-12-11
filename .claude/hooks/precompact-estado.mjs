#!/usr/bin/env node
// chasis-kit v28
/**
 * precompact-estado — hook `PreCompact` de Claude Code (corte 1 paso 6c, 2026-12-10).
 *
 * Cuando la conversación se compacta, lo que vive sólo en ella se pierde (strategic-compact, regla
 * §3.3). Este hook imprime por stdout QUÉ tiene que conservar el resumen: Claude Code usa el stdout
 * de un PreCompact como instrucciones para el resumen de compactación (tope 10 000 caracteres por
 * hook; lo que sobra se corta). Fuente: code.claude.com/docs/en/hooks, leído entero el 2026-12-10.
 *
 * Contrato del kit: SIEMPRE exit 0 — nunca bloquea una compactación (Q14: ante un contexto lleno,
 * bloquear es peor que resumir mal). Si algo no se pudo leer (sin repo git, sin perfil, stdin
 * inválido) sale 0 con la salida mínima y un aviso en stderr: «no pude medir» ≠ «bloqueo».
 * Sin ficha activa (sesión de exploración) pide sólo lo verificado / no verificado.
 *
 * Qué NO hace: no lee la ficha ni la fuente de estado (eso necesita el sello del corte 2); dice
 * DÓNDE está la fuente de estado (P3 del perfil) para que el resumen la cite y no la invente.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const avisos = [];
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

let stdin = '';
try { stdin = readFileSync(0, 'utf8'); } catch { /* sin stdin: Claude siempre lo manda, pero el hook no depende de eso */ }
let evento = {};
try { evento = JSON.parse(stdin || '{}'); } catch { avisos.push('stdin no era JSON: no pude leer el evento; sigo con la salida mínima'); }

// ── el repo, si lo hay ──
let rama = null, modificados = null, ultimo = null;
try {
  rama = git(['branch', '--show-current']) || '(detached)';
  modificados = git(['status', '--porcelain']).split('\n').filter(Boolean).length;
  try { ultimo = git(['log', '-1', '--format=%h %s']); } catch { ultimo = '(sin commits)'; }
} catch { avisos.push('no pude leer git (¿fuera de un repo?): el resumen no tendrá rama ni archivos'); }

// ── la fuente de estado (P3) del perfil, si lo hay ──
let fuenteDeEstado = null;
try {
  const perfil = readFileSync(path.join(ROOT, 'chasis', 'perfil.md'), 'utf8');
  const p3 = perfil.match(/^## P3 ·[^\n]*\n([\s\S]*?)(?=^## P\d+ ·|(?![\s\S]))/m)?.[1] ?? '';
  const respuesta = p3.match(/- \*\*Respuesta:\*\*\s*([^\n]+)/)?.[1];
  if (respuesta) fuenteDeEstado = respuesta.trim();
} catch { avisos.push('sin chasis/perfil.md legible: no sé dónde vive la fuente de estado'); }

const lineas = [
  `Instrucciones del chasis para este resumen (${evento.trigger === 'manual' ? 'compactación manual' : 'compactación automática'}). Conservá, textual y en este orden:`,
  '',
  fuenteDeEstado
    ? `1. La ficha activa y su estado tal como lo dice la fuente de estado del perfil (P3): ${fuenteDeEstado}. Si no se trabajó sobre una ficha, decilo: «sin ficha activa».`
    : '1. Sin fuente de estado declarada en el perfil (P3 rige por supuesto): la tarea y su alcance escrito, como se pidieron, sin inventar una ficha.',
  '2. Qué se VERIFICÓ con un gate corrido y su salida (comando y resultado), y qué quedó SIN VERIFICAR o se afirmó sin correr nada. No fusionar las dos listas.',
  '3. Gates pendientes del gate de salida, y la última primera línea «Tomé: … · supuestos vigentes: …» vigente.',
  '4. Decisiones tomadas en la sesión que no están en ningún documento todavía (son las que se pierden).',
  '5. Qué preguntas del perfil rigen por supuesto y se usaron en esta sesión.',
  '',
  'Estado del repo al compactar:',
  rama === null ? '- git: no medido' : `- rama ${rama} · ${modificados} archivo(s) modificado(s) sin commitear · último commit: ${ultimo}`,
  '',
  'Lo que es del repo va a la bóveda, no al resumen: si algo de arriba merece persistir, es trabajo del procedimiento `learn`, no de la compactación.',
];
if (avisos.length) for (const a of avisos) process.stderr.write(`precompact-estado: no pude medir — ${a}\n`);
process.stdout.write(lineas.join('\n').slice(0, 9900) + '\n');
process.exit(0);
