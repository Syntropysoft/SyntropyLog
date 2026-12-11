---
description: Análisis de código y mapa de impacto — flujo real, bordes públicos, paridad nativa y cobertura por camino.
argument-hint: "[módulo, flujo o entry point]"
---

Invocá la skill `sl-analyze` sobre: **$ARGUMENTS**.

Read-only: no escribís código. Antes de leer nada, corré el pre-flight de la skill (acotar el
alcance, `llms.txt` si toca superficie pública, `docs/TODO.md` + `KNOWN-ISSUES.md` para no
re-reportar lo ya fichado). Respetá las invariantes del chasis
(la ficha del repo (`.claude/rules/00-*-gate.md`)).

Anclá **cada** afirmación a `archivo:línea`. Reportá cobertura por **camino nombrado**, nunca por el
porcentaje de `test:coverage`. Declará explícitamente si lo descrito vale para el motor JS, para el
nativo, o para ambos — una divergencia entre motores es **Bug** (§7.1), no detalle de
implementación.
