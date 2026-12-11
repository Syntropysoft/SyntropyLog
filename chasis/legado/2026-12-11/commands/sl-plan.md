---
description: Plan ejecutable — pasos, archivos, fail-paths, impacto en superficie pública y paridad Rust↔JS.
argument-hint: "[tarea, feature o ficha de docs/TODO.md]"
---

Invocá la skill `sl-plan` para planificar: **$ARGUMENTS**.

Pre-flight bloqueante: leé el chasis completo (la ficha `.claude/rules/00-*-gate.md` del repo) y consultá
el estado en orden (§3.3): `docs/TODO.md` → `KNOWN-ISSUES.md` → `.changeset/*.md` → `CHANGELOG.md`
`## Unreleased`. Si la tarea ya está fichada, **actualizá esa ficha**, no crees una nueva.

El plan no está completo sin: clasificación (`interno` / `aditivo` / `breaking` / `fix`) con su bump
semver justificado por el **contrato**, no por el tamaño del diff; los **fail-paths** enumerados con
su test nombrado (§3.2); y las filas de **superficie pública** y **paridad nativa** declaradas
explícitamente, aunque sea para decir "no aplica". Cada paso tiene que dejar el gate en verde: un
corte rojo bloquea a quien tome la rama, y con husky instalado ni siquiera commitea.
