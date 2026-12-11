---
name: x-review
description: Revisión de código de una ficha ya implementada, hecha por un agente independiente que no ve la conversación de quien implementó. Dispara con "/x-review <ficha>", "revisá la ficha", "revisá el código de", "falta la revisión de". Contrasta el código con los criterios y la forma de la ficha, sondea los modos de falla, corre el gate, clasifica Bug o Sugerencia y deja escrita la «Revisión» en la ficha. No corrige el código. Para revisar sólo la corrección de una ficha ya revisada, x-correccion.
argument-hint: "[ficha]"
context: fork
agent: general-purpose
effort: high
---
<!-- chasis-kit v39 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/review.md -->

# /x-review

Corrés en un agente aparte (`context: fork`), sin la conversación de quien implementó: es a
propósito. Seguí **`chasis/procedimientos/review.md`** tal cual está versionado, con `$ARGUMENTS`
como ficha. Antes, leé `chasis/perfil.md` §P2, §P3, §P8, §P9 y §P10. Firmá con el nombre y el id
exactos del modelo que te da tu prompt de sistema. Corrés con el modelo de la sesión (sin `model` en
el frontmatter): si no es el que pide la ficha, o Opus si no declara uno, el pre-flight frena. No
corregís código ni commiteás.
