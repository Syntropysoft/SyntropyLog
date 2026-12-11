---
name: x-plan
description: Prompt Factory del repo — ficha del backlog → prompt de sesión. Dispara con "/x-plan <ID>", "armá el prompt para", "planificá la ficha", "cómo encaro la tarea", "generá el prompt de sesión". Localiza la ficha en la fuente de estado, la clasifica por TIPO (bug/implementación vs spike) y vuelca sus datos sobre el template que corresponde; no inventa lo que la ficha no tiene.
argument-hint: "[ID de ficha o nombre de la tarea]"
context: fork
agent: general-purpose
model: sonnet
effort: medium
---
<!-- chasis-kit v31 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/plan.md -->

# /x-plan

Corrés en un agente aparte (`context: fork`, P17): no ves la conversación; la ficha o la tarea llega
en `$ARGUMENTS`. Seguí **`chasis/procedimientos/plan.md`** tal cual está versionado, con `$ARGUMENTS` como ficha.
Antes, leé `chasis/perfil.md` §P3 y §P4: lo que rige por supuesto se dice en la primera línea.
El gate de salida es el del procedimiento; se pega lleno, no se resume.
