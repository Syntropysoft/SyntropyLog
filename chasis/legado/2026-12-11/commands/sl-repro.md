---
description: Rojo → fix → verde. Reproduce el bug en un test que falla antes de tocar el código.
argument-hint: "[bug, entrada de KNOWN-ISSUES.md o fail-path reportado]"
---

Invocá la skill `sl-repro` sobre: **$ARGUMENTS**.

Pre-flight: el bug tiene que estar descrito como **fail-path** (entrada/estado → resultado
incorrecto); si solo hay una sospecha, volvé a `/sl-qa`. Elegí el **nivel correcto** antes de
escribir: unit (`tests/`), integración (`test_integration/`), paridad JS↔Rust, o `SpyTransport` para
inspeccionar la entry emitida. Rama de fix desde `develop`.

El test tiene que fallar **por la razón correcta** — un rojo por `undefined is not a function` no
reproduce nada. Si da verde, **no** es falso positivo automático (§7.2): subí de nivel antes de
concluir; recién tras agotar el nivel correcto se reclasifica, se informa y se retira la ficha con
una línea de por qué.

Nunca commitees el rojo suelto — deja el CI en rojo hasta que llegue el fix. El rojo viaja **junto
al fix, en verde**. (`.husky/pre-commit` lo respalda solo si husky está instalado en ese clon.) Cerrá la ficha de `KNOWN-ISSUES.md` con su nota de resolución +
changeset + entrada en `CHANGELOG.md` `## Unreleased`.
