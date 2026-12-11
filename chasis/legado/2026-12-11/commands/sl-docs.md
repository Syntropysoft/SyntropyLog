---
description: Documentación por audiencia — README (pitch), llms.txt (contrato), docs/ + gemelos doc-es/, todo anclado al código.
argument-hint: "[archivo, sección o 'el README no engancha']"
---

Invocá la skill `sl-docs` sobre: **$ARGUMENTS**.

Pre-flight bloqueante: identificá **quién lee** el archivo y **qué decide** después de leerlo (mapa
de audiencias de la skill). Y verificá contra `src/` toda afirmación existente que vayas a tocar —
las docs de este repo driftan: en una sola sesión aparecieron siete claims de versión de Node viejos
y un `llms.txt` que enseñaba a leer un campo privado.

Reglas duras: un hecho vive en **un** archivo y los demás linkean; el gemelo `doc-es/` cambia en el
mismo commit; ningún número de performance sin comando, commit y máquina (eso es `/sl-perf`).

❌ NEVER inflar la categoría del producto para captar más búsquedas — `## What SyntropyLog is not`
es un activo, y la precisión de esta prosa es lo que hace creíble el resto. ❌ NEVER borrar un caveat
porque afea el pitch.

Si el cambio mueve la superficie pública o hay que resincronizar `llms.txt` tras tocar la API, eso
es `/sl-api`, no esta skill.
