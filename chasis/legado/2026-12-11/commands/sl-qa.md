---
description: Auditoría adversarial de correctness y cobertura — Bug vs Sugerencia con fail-path escrito.
argument-hint: "[alcance: módulo, pipeline, transport o flujo]"
---

Invocá la skill `sl-qa` en modo adversarial sobre: **$ARGUMENTS**.

Barré con las entradas adversariales del chasis §3.2, no con lectura general: referencia circular,
profundidad > `maxDepth`, string > `maxStringLength`, transport cuyo `log()` lanza, `DurableExecutor`
que agota `maxRetries`, addon nativo ausente, patrón ReDoS, `years` inválido, política no registrada.
Por cada fallo verificá que **no escapa al caller**, que sale por su hook y que queda contado en
`getStats()` — un control sin test que ejercite su fail-path **no es un control**.

**Clasificá cada hallazgo antes de fichar (§7.1):** por **impacto observable** → **Bug** (excepción
que escapa, PII sin enmascarar, divergencia JS↔Rust, pérdida silenciosa de entries, superficie rota
sin major) vs **Sugerencia** (correcto hoy, solo más robusto). El criterio es el impacto, **no** si
un doc lo prohíbe: citá la línea o el doc violado cuando exista, pero no degrades un bug de
correctness a Sugerencia por falta de doc. Bug de código → ficha en `KNOWN-ISSUES.md`; gap de diseño
→ `docs/TODO.md`.

**Evidencia en rojo → `/sl-repro`, en la sesión de fix, no acá.** Si el alcance dice **read-only** /
**dry-run**: no escribís código ni fichas, solo el reporte con la clasificación.
