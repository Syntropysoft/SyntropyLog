#!/usr/bin/env node
/**
 * Continuous-Learning — recordatorio del Stop hook (motor `/sl-learn`).
 *
 * Dispara un nudge de UNA línea para correr `/sl-learn` **solo cuando `HEAD` avanzó**
 * desde el último check (aterrizó un commit = terminó una unidad de trabajo) — nunca en
 * cada turno. Ese gateo por commit es lo que evita el spam (banner blindness): un hook que
 * habla en cada respuesta se ignora y mata su propósito.
 *
 * Contrato: es un hook `Stop` (ver `chasis/legado/2026-12-11/hooks/README.md` para el wiring). Lee `{}` por
 * stdin (no lo usa) y, si corresponde, emite `{"systemMessage": "..."}` por stdout.
 *
 * FAIL-SILENT por diseño: cualquier error (no es repo git, git ausente, FS sin permiso) →
 * `exit 0` sin salida. Un hook nunca debe romper ni frenar la sesión.
 *
 * Estado: `.claude/.continuous-learning.state` (gitignored) guarda el último HEAD visto.
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const STATE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '.continuous-learning.state',
);

function currentHead() {
  try {
    return execSync('git rev-parse HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

const sha = currentHead();
if (!sha) process.exit(0); // no es repo git / git ausente → silencio

let last = null;
try {
  last = readFileSync(STATE, 'utf8').trim();
} catch {
  /* primera corrida: sin baseline */
}

// Persistir el HEAD actual SIEMPRE → así se nudge una sola vez por commit nuevo.
try {
  writeFileSync(STATE, sha);
} catch {
  /* FS sin permiso: seguimos, en el peor caso re-nudge la próxima */
}

// Primera corrida (sin baseline) o HEAD sin cambios → no molestar.
if (last === null || last === sha) process.exit(0);

const message =
  'Check de Continuous Learning: aterrizó un commit nuevo en esta sesión. ' +
  'Si descubriste un gotcha del stack (p. ej. paridad JS↔Rust), una regla aún en maduración o ' +
  'un gap técnico, ejecutá /sl-learn antes de dar por terminada la tarea — clasifica el hallazgo ' +
  'y lo persiste en el nivel correcto (memoria local / gotchas de la ficha / KNOWN-ISSUES / DESIGN / llms.txt). ' +
  'Si no hubo aprendizaje no trivial, ignorá este aviso.';

process.stdout.write(JSON.stringify({ systemMessage: message }));
process.exit(0);
