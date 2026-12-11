---
name: x-dev
description: Implementar una ficha, módulo o feature del repo con pre-flight y gate de CI real al cierre. Dispara con "/x-dev", "implementá", "codeá el plan", "agregá el endpoint/módulo/feature", "hacé el fix de". Obliga a leer la ficha y ubicar la zona afectada antes de tocar código, y a reescribir los specs que queden mintiendo.
argument-hint: "[ficha | módulo | feature]"
effort: medium
---
<!-- chasis-kit v31 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/dev.md -->

# /x-dev

Seguí **`chasis/procedimientos/dev.md`** tal cual está versionado, con `$ARGUMENTS` como ficha o
alcance. Antes, leé `chasis/perfil.md` §P2, §P3, §P8, §P9 y §P10: lo que rige por supuesto se dice
en la primera línea. No se toca código sin ficha. El gate de salida es el de la regla siempre
cargada más lo específico de la tarea; se pega lleno, no se resume.
