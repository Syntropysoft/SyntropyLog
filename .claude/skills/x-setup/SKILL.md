---
name: x-setup
description: Instalar el chasis de tooling en este repo, o converger uno que ya tiene chasis previo, con una sola instrucción. Dispara con "/x-setup <ruta al kit>", "instalá el chasis", "instalá el chasis-kit", "convergí el chasis", "actualizá el chasis", "poné el chasis en este repo". Sondea el .gitignore, detecta lo detectable, pregunta de a una sólo lo que falta, genera chasis/perfil.md, copia según las herramientas del perfil, renderiza las reglas y exige los gates en verde y uno visto en rojo.
argument-hint: "[ruta al chasis-kit]"
effort: medium
---
<!-- chasis-kit v31 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/setup.md -->

# /x-setup

Seguí **`chasis/procedimientos/setup.md`** tal cual está versionado, con `$ARGUMENTS` como ruta al
kit. En un repo limpio el procedimiento todavía no está en el repo: leelo del kit, en
`copiar/chasis/procedimientos/setup.md`. Agregar, nunca borrar; preguntar de a una; nada instalado
sin un gate visto en rojo. El gate de salida es el del procedimiento; se pega lleno.
