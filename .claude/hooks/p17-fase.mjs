#!/usr/bin/env node
// chasis-kit v41
/**
 * p17-fase — hook PreToolUse de Claude Code: frena cuando la fase no corre con el modelo o el esfuerzo que
 * P17 del perfil le da (anexo §8, v36; pedido de Gabriel, 2026-12-10).
 *
 * Lo medido en 2.1.336: el evento PreToolUse trae `effort.level` (adentro de una skill, el de la skill); el
 * modelo no viene en ningún evento, pero está en el transcript: en `params.model` de cada `api-request`, que se
 * escribe antes de la respuesta, y en `message.model` de cada respuesta. Por eso no mira la llamada misma a `Skill`: ahí el modelo todavía no se sabe.
 *
 * Fase = la skill activa: desde su llamada (herramienta `Skill` o `/x-…`) hasta el próximo prompt humano, como
 * en costo.mjs. Sólo mira las filas de P17 que corren en la sesión principal: las de fork tienen el modelo fijado
 * por su frontmatter, y eso lo vigila perfil-check F. «`opus` (sesión)» = el modelo de la sesión tiene que ser ése.
 *
 * Si no corresponde: exit 2 con el aviso en stderr (la herramienta no corre y el agente lo recibe para frenar y
 * preguntar). UNA vez por fase y sesión (estado en .git/chasis/p17-avisos.json): si la persona decide seguir,
 * esa fase no vuelve a frenar. «No pude medir» (sin perfil, sin tabla, transcript ilegible) = exit 0.
 *
 * v39: con una fase de P17 activa y sin modelo en el transcript (o sin `effort` en el evento), la red no corre
 * y lo dice: exit 0 con un `systemMessage` para la persona, UNA vez por sesión. Es la señal de que Claude Code
 * cambió el formato medido en 2.1.336; callar ahí era una red apagada que se cree prendida (revisión del
 * 2026-12-11, hallazgo 6).
 *
 * v41: no mira adentro de un subagente ni las filas «subagente». Doc oficial de hooks (2026-12-11): una
 * herramienta llamada adentro de un subagente dispara este mismo hook, con `agent_id` y `agent_type`, y
 * `effort.level` es el del subagente; la doc no dice a qué transcript apunta `transcript_path` ahí. Sin
 * este corte, `x-lector` en `low` frenaba a la sesión en `x-dev` (`medium`) que lo llamó. Su modelo y su
 * esfuerzo los fija su frontmatter y los vigila perfil-check F, igual que a un fork.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const sigue = () => process.exit(0);

let ev;
try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { sigue(); }
if (!ev || ev.tool_name === 'Skill' || ev.agent_id || !ev.transcript_path || !ev.session_id) sigue();

// La tabla de P17: | fase | `skill` | modelo | `esfuerzo` | cómo corre |
let filas;
try {
  const perfil = fs.readFileSync(path.join(ROOT, 'chasis', 'perfil.md'), 'utf8');
  const p17 = perfil.match(/^## P17 ·[^\n]*\n([\s\S]*?)(?=^## P\d+ ·|(?![\s\S]))/m)?.[1] ?? '';
  filas = new Map([...p17.matchAll(/^\| [^|]+ \| `([a-z0-9-]+)` \| ([^|]+) \| `([a-z]+)` \| ([^|]+) \|$/gm)]
    .map(([, skill, modelo, esfuerzo, corre]) => [skill, { modelo: modelo.trim().match(/^`([^`]+)`/)?.[1] ?? null, esfuerzo, fork: ['fork', 'subagente'].includes(corre.trim()) }]));
} catch { sigue(); }
if (!filas.size) sigue();

// La fase activa y el último modelo, del transcript
let fase = null;
let modelo = null;
try {
  for (const l of fs.readFileSync(ev.transcript_path, 'utf8').split('\n')) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    const c = e?.message?.content;
    if (e?.type === 'user' && !e.isMeta && !e.sourceToolUseID && !e.toolUseResult
      && (typeof c === 'string' || (Array.isArray(c) && !c.some((x) => x?.type === 'tool_result')))) {
      const texto = typeof c === 'string' ? c : c.map((x) => x?.text ?? '').join('\n');
      fase = texto.match(/<command-name>\/([^<\s]+)<\/command-name>/)?.[1] ?? null;
    }
    // El pedido a la API se escribe ANTES de la respuesta: en la primera acción de la sesión es lo único que
    // dice el modelo (medido con /x-dev en Sonnet, 2026-12-10). `api-request-shape` no: lista modelos de herramientas.
    if (e?.type === 'api-request' && typeof e.params?.model === 'string') modelo = e.params.model;
    if (e?.type === 'assistant') {
      if (e.message?.model) modelo = e.message.model;
      const sk = Array.isArray(c) ? c.find((x) => x?.type === 'tool_use' && x.name === 'Skill' && x.input?.skill) : null;
      if (sk) fase = sk.input.skill.replace(/^\//, '');
    }
  }
} catch { sigue(); }

const fila = fase && filas.get(fase);
if (!fila || fila.fork) sigue();
const esfuerzo = ev.effort?.level ?? null;
const malModelo = modelo && fila.modelo && !modelo.toLowerCase().includes(fila.modelo.toLowerCase());
const malEsfuerzo = esfuerzo && esfuerzo !== fila.esfuerzo;
const faltan = [!modelo && 'el modelo (en el transcript)', !esfuerzo && 'el esfuerzo (en el evento)'].filter(Boolean);
if (!malModelo && !malEsfuerzo && !faltan.length) sigue();

// Una vez por clave: «sesión:fase» para frenar, «sesión:sin-medir» para el aviso de que no pudo medir
let archivo;
try {
  const gitDir = execFileSync('git', ['rev-parse', '--git-dir'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  archivo = path.join(path.isAbsolute(gitDir) ? gitDir : path.join(ROOT, gitDir), 'chasis', 'p17-avisos.json');
} catch { sigue(); }
let avisos = {};
try { avisos = JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { /* primera vez */ }
const clave = malModelo || malEsfuerzo ? `${ev.session_id}:${fase}` : `${ev.session_id}:sin-medir`;
if (avisos[clave]) sigue();
avisos[clave] = new Date().toISOString();
try { fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(archivo, JSON.stringify(avisos, null, 1)); } catch { sigue(); }

if (!malModelo && !malEsfuerzo) {
  // No frena a ciegas, pero no calla: la persona sabe que P17 no se está vigilando en esta sesión.
  process.stdout.write(JSON.stringify({ systemMessage: `chasis · P17: la fase ${fase} está activa y p17-fase no pudo leer ${faltan.join(' ni ')}: la red no corre en esta sesión. Probablemente cambió el formato de Claude Code (medido en 2.1.336); revisá .claude/hooks/p17-fase.mjs. Hasta entonces, P17 se mira a mano.` }));
  sigue();
}

const pide = [fila.modelo && `modelo ${fila.modelo}`, `esfuerzo ${fila.esfuerzo}`].filter(Boolean).join(' · ');
const corre = [modelo && `modelo ${modelo}`, esfuerzo && `esfuerzo ${esfuerzo}`].filter(Boolean).join(' · ');
process.stderr.write(`chasis · P17: la fase ${fase} pide ${pide} y esta sesión corre con ${corre}. Frená y avisale a la persona antes de seguir: puede abrir una sesión con lo que pide P17 (o cambiar /model, /effort), o decidir seguir igual; si sigue, esta fase no vuelve a frenar en la sesión.\n`);
process.exit(2);
