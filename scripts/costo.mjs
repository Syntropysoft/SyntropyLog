#!/usr/bin/env node
// chasis-kit v31
/**
 * costo — M-costo: cuánto gasta la IA por sesión, medido, no estimado (corte 1 paso 6d, análisis §13).
 *
 * El kit optimiza el costo de equivocarse; el costo de la IA no lo medía nadie, y lo que no se mide
 * no se optimiza (§4.5). Dos modos:
 *
 *   --registrar   corre como comando del hook `Stop` de Claude Code (ver .claude/settings.json). Lee
 *                 el evento por stdin, abre `transcript_path`, suma el `usage` de cada mensaje del
 *                 asistente (entrada, caché creada, caché leída, salida; por modelo) y escribe UNA
 *                 línea por sesión en `.git/chasis/costo.jsonl` (upsert por session_id). Dedupe por
 *                 `requestId` (o message.id): el streaming repite el mismo mensaje en varias líneas
 *                 con el mismo usage, y sumarlas infla el número. Si P16 del perfil declara un techo
 *                 (`<n>k tokens`, de salida), avisa UNA vez por sesión al superarlo con un
 *                 `systemMessage`; nunca `block` (Q15: bloquear por costo deja trabajo a medias).
 *                 SIEMPRE exit 0; «no pude medir» = aviso en stderr y no escribe nada (H10: el
 *                 formato del transcript no es un contrato publicado; se leyó en 2.1.336).
 *                 v31 (paso 10, anexo §8): suma también los SUBAGENTES (cada uno escribe su transcript en
 *                 `<sesión>/subagents/agent-*.jsonl`; v29 no los veía), y reparte tokens y duración POR
 *                 FASE: la skill activa (herramienta `Skill` o `/x-…`) hasta el próximo prompt humano; un
 *                 fork toma su fase de `forked-skill.json`; un subagente sin skill va a «subagentes».
 *                 Duración = tiempo de agente: intervalos entre entradas, sin la espera hasta un prompt
 *                 humano; la de un fork es la de su llamada en la sesión (bloquea), no se suma dos veces.
 *   (sin args)    informe: tokens por día, por sesión, por commit y por fase. Sale 2 si no hay nada medido.
 *
 * Tokens, no dólares: los precios cambian y Claude Code ya estima el importe en /usage. El kit guarda
 * lo que no cambia. Todo vive en .git/: nunca se versiona y ningún .gitignore se lo traga.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const aviso = (m) => process.stderr.write(`costo: no pude medir — ${m}\n`);

function archivoRegistro() {
  const gitDir = git(['rev-parse', '--git-dir']);
  return path.join(path.isAbsolute(gitDir) ? gitDir : path.join(ROOT, gitDir), 'chasis', 'costo.jsonl');
}
const leerRegistros = (f) => {
  try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; }
};
const fmt = (n) => n.toLocaleString('es-AR');

// ── --registrar ──────────────────────────────────────────────────────────────────────────────
function registrar() {
  try {
    let stdin = '';
    try { stdin = fs.readFileSync(0, 'utf8'); } catch { /* sin stdin */ }
    let evento;
    try { evento = JSON.parse(stdin); } catch { aviso('el evento de stdin no es JSON'); return; }
    const { transcript_path: tp, session_id: sid } = evento ?? {};
    if (!tp || !sid) { aviso('el evento no trae transcript_path o session_id'); return; }
    let lineas;
    try { lineas = fs.readFileSync(tp, 'utf8').split('\n'); } catch { aviso(`no pude leer el transcript ${tp}`); return; }

    const entradas = [];
    for (const l of lineas) { if (!l.trim()) continue; try { entradas.push(JSON.parse(l)); } catch { /* línea rota */ } }

    // Subagentes: <dir del transcript>/<sesión>/subagents/agent-<id>.jsonl (+ .meta.json, + .forked-skill.json)
    const subDir = path.join(path.dirname(tp), path.basename(tp, '.jsonl'), 'subagents');
    const subagentes = [];
    let nombres = [];
    try { nombres = fs.readdirSync(subDir).filter((n) => /^agent-.*\.jsonl$/.test(n)); } catch { /* sin subagentes */ }
    for (const n of nombres) {
      const base = path.join(subDir, n.replace(/\.jsonl$/, ''));
      const json = (suf) => { try { return JSON.parse(fs.readFileSync(`${base}${suf}`, 'utf8')); } catch { return null; } };
      let ls = [];
      try { ls = fs.readFileSync(path.join(subDir, n), 'utf8').split('\n').filter((x) => x.trim()).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean); } catch { continue; }
      subagentes.push({ entradas: ls, skill: json('.forked-skill.json')?.skillName ?? null, toolUseId: json('.meta.json')?.toolUseId ?? null });
    }
    const forks = new Set(subagentes.filter((s) => s.skill && s.toolUseId).map((s) => s.toolUseId));

    const vacio = () => ({ mensajes: 0, tokens: { entrada: 0, cache_creada: 0, cache_leida: 0, salida: 0 }, modelos: {}, duracion_s: 0 });
    const fases = {};
    const fase = (k) => (fases[k] ??= vacio());
    const porId = new Map(); // requestId → { m, fase }: la última línea del mismo mensaje gana
    const anotar = (e, f) => {
      const m = e?.message;
      if (!m?.usage || typeof m.usage !== 'object') return;
      porId.set(e.requestId ?? m.id ?? `${porId.size}`, { m, f });
    };
    const esHumano = (e) => {
      if (e?.type !== 'user' || e.isMeta || e.sourceToolUseID || e.toolUseResult) return false;
      const c = e.message?.content;
      return typeof c === 'string' || (Array.isArray(c) && !c.some((x) => x?.type === 'tool_result'));
    };
    const textoDe = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : '');
    const skillDe = (e) => (e?.type === 'assistant' && Array.isArray(e.message?.content) ? e.message.content.find((x) => x?.type === 'tool_use' && x.name === 'Skill' && x.input?.skill) : null);

    // Sesión principal: fase por tramo y duración por intervalo entre mensajes, sin la espera hasta un
    // prompt humano. Sólo los mensajes con hora marcan el reloj: las entradas de servicio (last-prompt,
    // data-flow-records…) no la traen, y los adjuntos no son trabajo del agente.
    let actual = 'sesión';
    let duracion = 0;
    let previo = null; // { t, fase } del último mensaje con hora
    for (const e of entradas) {
      if (e?.type !== 'user' && e?.type !== 'assistant') continue;
      const humanoAhora = esHumano(e);
      if (humanoAhora) actual = textoDe(e.message.content).match(/<command-name>\/([^<\s]+)<\/command-name>/)?.[1] ?? 'sesión';
      anotar(e, actual);
      const t = Date.parse(e.timestamp);
      if (Number.isFinite(t)) {
        const d = previo && !humanoAhora ? (t - previo.t) / 1000 : 0;
        if (d > 0) { fase(previo.fase).duracion_s += d; duracion += d; }
      }
      let delIntervalo = actual;
      const sk = skillDe(e);
      if (sk) { delIntervalo = sk.input.skill.replace(/^\//, ''); if (!forks.has(sk.id)) actual = delIntervalo; }
      if (Number.isFinite(t)) previo = { t, fase: delIntervalo };
    }
    for (const s of subagentes) for (const e of s.entradas) anotar(e, s.skill ?? 'subagentes');
    if (porId.size === 0) { aviso(`el transcript no trae usage en ningún mensaje (${tp}); ¿cambió el formato? (H10)`); return; }

    const tokens = { entrada: 0, cache_creada: 0, cache_leida: 0, salida: 0 };
    const modelos = {};
    const sumar = (dst, u) => {
      dst.entrada += u.input_tokens ?? 0;
      dst.cache_creada += u.cache_creation_input_tokens ?? 0;
      dst.cache_leida += u.cache_read_input_tokens ?? 0;
      dst.salida += u.output_tokens ?? 0;
    };
    for (const { m, f } of porId.values()) {
      sumar(tokens, m.usage);
      const F = fase(f);
      F.mensajes += 1;
      sumar(F.tokens, m.usage);
      if (m.model) { modelos[m.model] = (modelos[m.model] ?? 0) + 1; F.modelos[m.model] = (F.modelos[m.model] ?? 0) + 1; }
    }
    for (const F of Object.values(fases)) F.duracion_s = Math.round(F.duracion_s);
    let head = null, rama = null;
    try { head = git(['rev-parse', '--short', 'HEAD']); rama = git(['branch', '--show-current']) || '(detached)'; } catch { /* sin commits */ }

    const f = archivoRegistro();
    const previos = leerRegistros(f);
    const anterior = previos.find((r) => r.session_id === sid);
    const fila = { fecha: new Date().toISOString(), session_id: sid, head, rama, mensajes: porId.size, tokens, modelos, duracion_s: Math.round(duracion), fases, aviso_techo: anterior?.aviso_techo ?? false };
    const otros = previos.filter((r) => r.session_id !== sid);

    // P16: el techo, si está respondido como `<n>k tokens` o `<n> tokens`
    let techo = null;
    try {
      const perfil = fs.readFileSync(path.join(ROOT, 'chasis', 'perfil.md'), 'utf8');
      const p16 = perfil.match(/^## P16 ·[^\n]*\n([\s\S]*?)(?=^## P\d+ ·|(?![\s\S]))/m)?.[1] ?? '';
      const resp = p16.match(/- \*\*Respuesta:\*\*\s*([^\n]+)/)?.[1];
      const n = resp?.match(/(\d+(?:[.,]\d+)?)\s*([kKmM])?\s*tokens/);
      if (n) techo = Math.round(parseFloat(n[1].replace(',', '.')) * (n[2]?.toLowerCase() === 'k' ? 1e3 : n[2]?.toLowerCase() === 'm' ? 1e6 : 1));
    } catch { /* sin perfil: sin techo */ }

    let mensaje = null;
    if (techo !== null && tokens.salida > techo && !fila.aviso_techo) {
      fila.aviso_techo = true;
      mensaje = `chasis · costo: esta sesión lleva ${fmt(tokens.salida)} tokens de salida y P16 del perfil pone el techo en ${fmt(techo)}. No bloquea: es la señal de partir la ficha o cerrar lo verificado. Informe: node scripts/costo.mjs`;
    }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, [...otros, fila].map((r) => JSON.stringify(r)).join('\n') + '\n');
    if (mensaje) process.stdout.write(JSON.stringify({ systemMessage: mensaje }));
  } catch (e) {
    aviso(e?.message ?? String(e));
  }
}

// ── informe ──────────────────────────────────────────────────────────────────────────────────
function informe() {
  let f;
  try { f = archivoRegistro(); } catch { console.error('costo: no estás dentro de un repo git. Nada que medir.'); process.exit(2); }
  const regs = leerRegistros(f);
  if (regs.length === 0) {
    console.error(`costo: nada medido todavía en ${f}. Lo escribe el hook Stop de Claude Code (.claude/settings.json → scripts/costo.mjs --registrar); en una sesión interactiva hace falta aceptar la confianza de la carpeta para que corra.`);
    process.exit(2);
  }
  const suma = (rs) => rs.reduce((a, r) => ({ entrada: a.entrada + r.tokens.entrada, cache_creada: a.cache_creada + r.tokens.cache_creada, cache_leida: a.cache_leida + r.tokens.cache_leida, salida: a.salida + r.tokens.salida }), { entrada: 0, cache_creada: 0, cache_leida: 0, salida: 0 });
  const linea = (t) => `entrada ${fmt(t.entrada)} · caché creada ${fmt(t.cache_creada)} · caché leída ${fmt(t.cache_leida)} · salida ${fmt(t.salida)}`;
  const agrupar = (clave) => { const g = new Map(); for (const r of regs) { const k = clave(r); g.set(k, [...(g.get(k) ?? []), r]); } return g; };

  console.log(`costo · ${ROOT} · ${regs.length} sesión(es) medida(s) · tokens, no dólares (el importe lo estima Claude en /usage)`);
  console.log(`\nTotal: ${linea(suma(regs))}`);
  console.log('\nPor día:');
  for (const [d, rs] of [...agrupar((r) => r.fecha.slice(0, 10))].sort()) console.log(`   ${d} · ${rs.length} sesión(es) · ${linea(suma(rs))}`);
  console.log('\nPor commit (HEAD al cerrar cada turno):');
  for (const [h, rs] of agrupar((r) => `${r.head ?? '(sin commit)'} ${r.rama ?? ''}`)) console.log(`   ${h} · ${rs.length} sesión(es) · ${linea(suma(rs))}`);
  console.log('\nPor fase (la skill activa; «sesión» = sin skill; duración = tiempo de agente, sin esperas a una persona):');
  const porFase = new Map();
  for (const r of regs) for (const [k, F] of Object.entries(r.fases ?? {})) {
    const a = porFase.get(k) ?? { sesiones: 0, mensajes: 0, tokens: { entrada: 0, cache_creada: 0, cache_leida: 0, salida: 0 }, modelos: new Set(), duracion_s: 0 };
    a.sesiones += 1; a.mensajes += F.mensajes; a.duracion_s += F.duracion_s ?? 0;
    for (const c of Object.keys(a.tokens)) a.tokens[c] += F.tokens?.[c] ?? 0;
    for (const mo of Object.keys(F.modelos ?? {})) a.modelos.add(mo);
    porFase.set(k, a);
  }
  if (porFase.size === 0) console.log('   (sin fases: registros anteriores a v31)');
  for (const [k, a] of [...porFase].sort((x, y) => y[1].tokens.salida - x[1].tokens.salida)) console.log(`   ${k} · ${a.mensajes} mensaje(s) · ${linea(a.tokens)} · ${a.duracion_s} s · ${[...a.modelos].join(', ') || 'modelo no registrado'}`);
  console.log('\nPor sesión:');
  for (const r of regs) console.log(`   ${r.fecha.slice(0, 16)} ${r.session_id.slice(0, 8)} · ${r.mensajes} mensaje(s) · ${linea(r.tokens)} · ${r.duracion_s ?? '?'} s · ${Object.keys(r.modelos).join(', ') || 'modelo no registrado'}${r.aviso_techo ? ' · superó P16' : ''}`);
  process.exit(0);
}

const args = process.argv.slice(2);
if (args[0] === '--registrar') { registrar(); process.exit(0); }
if (args.length) { console.error(`costo: argumento desconocido '${args[0]}'. Uso: node scripts/costo.mjs [--registrar]`); process.exit(2); }
informe();
