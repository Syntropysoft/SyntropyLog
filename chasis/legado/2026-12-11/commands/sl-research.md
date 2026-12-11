---
description: Investigación con procedencia citable — oficial / empírico / hipótesis, nunca conclusión propia disfrazada de hecho.
argument-hint: "[pregunta falsable: ¿X hace Y bajo Z?]"
---

Invocá la skill `sl-research` sobre: **$ARGUMENTS**.

Pre-flight: la pregunta tiene que ser **falsable** y la **consecuencia** para el repo declarada de
antemano (si no cambia nada, no se investiga). Buscá primero in-repo: `docs/`, `SECURITY.md`,
`CHANGELOG.md` y las notas `DESIGN-*.md` suelen tener la razón ya escrita, con fecha.

Etiquetá cada afirmación (chasis §6.3): `oficial` (doc/spec/fuente, con URL o ruta), `empírico`
(reproducción propia — el test, script o bench **se commitea**), `hipótesis` (`TODO: validar` inline
**más** su fila en `docs/TODO.md`, mismo commit). Decí explícitamente qué **no** pudiste determinar.
