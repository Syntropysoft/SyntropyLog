#!/usr/bin/env node
// chasis-kit v31
/**
 * stop-learn — hook `Stop` de Claude Code (corte 1 paso 6c, 2026-12-10). Origen: el
 * continuous-learning-reminder de motor-ventas, que vivía cableado en settings.local.json y por eso
 * no viajaba con el clon (K2 del análisis §12).
 *
 * Al terminar cada turno mira si HEAD avanzó desde la última corrida: aterrizó un commit, terminó
 * una unidad de trabajo, y es el momento del procedimiento `learn`. Sólo entonces emite UN
 * `systemMessage` (aviso visible para la persona). Gateado por commit para no hablar en cada turno:
 * un hook que habla siempre se ignora, y muere su propósito.
 *
 * Contrato: SIEMPRE exit 0 y nunca `decision: "block"` — un Stop que bloquea manda a Claude a seguir
 * trabajando, y eso cuesta tokens sin que nadie lo haya pedido. FAIL-SILENT: fuera de un repo git,
 * sin permisos, con stdin raro → exit 0 sin salida. Con `stop_hook_active` (Claude ya sigue por
 * otro hook) → silencio. El estado va en `.git/chasis/stop-learn.state`: adentro de .git/ nunca se
 * versiona y ningún .gitignore se lo traga (el de motor-ventas ensuciaba .claude/).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

try {
  let stdin = '';
  try { stdin = readFileSync(0, 'utf8'); } catch { /* sin stdin */ }
  let evento = {};
  try { evento = JSON.parse(stdin || '{}'); } catch { /* stdin raro: no importa, sólo miramos un flag */ }
  if (evento.stop_hook_active) process.exit(0);

  const gitDir = git(['rev-parse', '--git-dir']);
  const sha = git(['rev-parse', 'HEAD']);
  const estado = path.join(path.isAbsolute(gitDir) ? gitDir : path.join(ROOT, gitDir), 'chasis', 'stop-learn.state');

  let ultimo = null;
  try { ultimo = readFileSync(estado, 'utf8').trim(); } catch { /* primera corrida */ }
  try { mkdirSync(path.dirname(estado), { recursive: true }); writeFileSync(estado, sha); } catch { /* sin permiso: en el peor caso avisa de más la próxima */ }

  if (ultimo === null || ultimo === sha) process.exit(0);

  process.stdout.write(JSON.stringify({
    systemMessage: 'chasis · aterrizó un commit en esta sesión. Si dejó un hallazgo no trivial (gotcha, regla descubierta, modo de falla del tooling), corré el procedimiento learn (/x-learn <el hallazgo en una oración>: corre aparte y no ve la sesión): lo clasifica y lo persiste donde corresponde — lo del repo a la bóveda, nunca sólo a memoria. Si no hubo, «nada que persistir» también es una respuesta.',
  }));
  process.exit(0);
} catch {
  process.exit(0); // fuera de un repo, sin git, sin HEAD: silencio, nunca ruido ni bloqueo
}
