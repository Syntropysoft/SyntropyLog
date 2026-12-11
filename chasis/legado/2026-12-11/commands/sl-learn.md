---
description: Ritual de cierre — clasifica el aprendizaje de la sesión y lo persiste al nivel correcto, sin sobre-documentar.
argument-hint: "[el gotcha, gap o aprendizaje; vacío = revisar la sesión]"
---

Invocá la skill `sl-learn` sobre: **$ARGUMENTS**.

Formulá el aprendizaje en una frase con su **por qué** (*"X se comporta como Y, y lo intuitivo (Z)
está mal porque W"*). Si no se puede, todavía no es un aprendizaje. Chequeá que no esté ya escrito.

Clasificá en **un** nivel (chasis §3.4): ¿hay algo que **hacer**? → `KNOWN-ISSUES.md` (bug de código
con repro) o `docs/TODO.md` (gap de diseño). ¿Es un **hecho** que futuras sesiones deben conocer? →
N1 memoria local (atajos, config de máquina, reglas en discusión) · N2 el doc temático de `docs/`
(+ gemelo en `doc-es/` si existe) · N3 `docs/DESIGN-<tema>.md`, solo decisiones estructurales
**aceptadas**, barrera altísima y nunca se reescribe una existente.

Cruce obligatorio: si cambia lo que un agente consumidor necesita saber, también entra en `llms.txt`
(§6.2) — pero nunca documentes ahí un miembro privado, aunque sea alcanzable con un cast.

Si no había nada que persistir, **decilo explícito**: el ritual se cumple igual.
