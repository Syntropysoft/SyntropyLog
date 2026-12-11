---
name: sl-sec
description: Auditoría de la superficie de seguridad de SyntropyLog — masking/PII, exentos, ReDoS, fail-safe del pipeline, superficie del addon nativo. Dispara con "auditá seguridad", "esto filtra PII?", "revisá el masking", "es fail-safe?".
---

# sl-sec — auditoría de seguridad

La superficie de riesgo de esta librería no es "auth": es **qué dato sale por un transport**, **qué
puede colgar el proceso** y **qué puede tumbar la app del consumidor**.

## Cuándo usar / Cuándo NO

- ✅ Cambios en `src/masking/`, `src/sanitization/`, `src/serialization/`, `src/sensitiveKeys.ts`.
- ✅ Cualquier cambio en `masking.exemptTransports` o en el routing de transports.
- ✅ Revisar el borde JS ↔ Rust: qué cruza a `syntropylog-native` y qué vuelve.
- ✅ Antes de un release que toque el pipeline.
- ❌ NO para correctness general → `/sl-qa`.
- ❌ NO para performance → `/sl-perf`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Leídos `SECURITY.md` (cero env vars, uso de `fs`, `PATH`), `docs/masking.md`,
      `docs/compliance.md` si el repo los tiene, más las invariantes de su ficha.
- [ ] Identificado si el cambio afecta a un **transport exento** de masking: es el único camino por
      el que un dato sin enmascarar sale del framework a propósito.
- [ ] Determinado si el caso corre por el motor nativo, el JS, o ambos: una auditoría que solo mira
      JS no cubre el default en la mayoría de las plataformas.

## Workflow

1. **Masking y PII.** Por cada campo nuevo o ruta nueva de datos:
   - ¿queda cubierto por `getDefaultMaskingRules()` o hace falta una regla?
   - ¿la regla usa `spec` (declarativa, corre en ambos motores) o `customMask` (función JS, **fuerza
     el camino JS** para ese logger)? Elegir `spec` salvo razón escrita.
   - ¿aparece el literal sensible fuera de `src/sensitiveKeys.ts`?
2. **Exentos.** `masking.exemptTransports` es la puerta de salida del dato en claro. Verificar:
   lo declara la app (nunca el transport sobre sí mismo), un nombre desconocido revienta en `init()`
   con `UnknownExemptTransportError`, y sobre la salida exenta **igual** corren ANSI stripping,
   truncado y cap de profundidad.
3. **ReDoS.** Todo patrón de clave custom pasa por la guarda estática de `src/masking/regexSafety.ts`
   en `init()`. Recordar que `masking.regexTimeoutMs` es **inerte**: V8 no interrumpe una regex en
   curso, así que no hay red de contención en runtime — la guarda estática es la única defensa.
4. **Fail-safe.** Confirmar que ningún camino puede lanzar al caller: transport que rompe, serializer
   que se pasa de `serializerTimeoutMs`, addon que no carga, executor durable que rechaza. Cada uno
   → hook + contador de `getStats()`.
5. **Límites de recurso.** `maxDepth` (10), `maxStringLength` (300), `maxLoggerPoolSize` (1000),
   `bufferSize` del durable y su `dropStrategy`: verificar que una entrada hostil no crece sin techo
   ni descarta en silencio (`onDrop` existe por eso).
6. **Superficie nativa.** Lo que cruza a Rust: ¿input no confiable con tamaño acotado? ¿un panic del
   addon degrada a JS en vez de matar el proceso? (`docs/BUG-native-utf8-panic.md` es el precedente.)
7. **Clasificar con §7.1** y fichar en `KNOWN-ISSUES.md`. Fuga de PII, excepción que escapa o
   divergencia de masking entre motores son **Bug**, siempre.

## Invariantes del repo

- ❌ NEVER un dato sin enmascarar en un transport que no está en `exemptTransports`. ✅ ALWAYS el
  masking corre una vez, antes del loop de transports.
- ❌ NEVER que un transport se declare exento a sí mismo. ✅ ALWAYS lo declara la config de la app.
- ❌ NEVER confiar en `regexTimeoutMs`: es inerte por diseño. ✅ ALWAYS la guarda estática en `init()`.
- ❌ NEVER `process.env` en el paquete principal (`SECURITY.md`). ✅ ALWAYS por `init()`.
- ❌ NEVER un literal sensible fuera de `src/sensitiveKeys.ts` (Sonar S2068).
- ❌ NEVER que un fallo de masking/serialización escape como excepción: rompe "logging never throws"
  y tumba la app del consumidor. ✅ ALWAYS hook + `getStats()`.
- ❌ NEVER auditar solo el motor JS cuando el default en producción es el nativo. ✅ ALWAYS declarar
  qué motor se auditó.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] cada hallazgo clasificado Bug vs Sugerencia con fail-path escrito (§7.1)
- [ ] declarado explícitamente qué motor se auditó (JS / nativo / ambos)
- [ ] reglas de masking nuevas: `spec` declarativa, y con test de paridad en ambos motores
- [ ] ningún literal sensible fuera de src/sensitiveKeys.ts
- [ ] fail-safe verificado: transport que lanza, serializer que expira, addon ausente, durable que agota retries
- [ ] fichas en KNOWN-ISSUES.md
- [ ] continuous-learning: ¿la auditoría dejó un gotcha de seguridad? → /sl-learn
```
