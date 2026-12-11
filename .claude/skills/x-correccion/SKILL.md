---
name: x-correccion
description: Revisión de la corrección — la segunda mitad de la única vuelta de revisión de una ficha. Dispara con "/x-correccion <ficha>", "revisá la corrección de", "revisá sólo lo que se corrigió", "segunda revisión de la ficha", cuando la ficha ya tiene su «Revisión» con cambios y quien implementó los aplicó. Mira sólo los commits posteriores al rango de esa «Revisión»; lo que encuentre va a una ficha nueva, no vuelve a «Para corregir». No corrige el código.
argument-hint: "[ficha]"
context: fork
agent: general-purpose
model: sonnet
effort: medium
---
<!-- chasis-kit v34 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/review.md (modo corrección) -->

# /x-correccion

Corrés en un agente aparte (`context: fork`, P17), sin la conversación de quien implementó. Seguí
**`chasis/procedimientos/review.md`** tal cual está versionado, en **modo corrección**, con
`$ARGUMENTS corrección` como argumento. Antes, leé `chasis/perfil.md` §P2, §P3, §P8, §P9 y §P10. Firmá
con el nombre y el id exactos del modelo que te da tu prompt de sistema. No corregís código ni commiteás.
