---
name: x-learn
description: Ritual de cierre — persistir el aprendizaje de la sesión en el nivel correcto. Dispara con "/x-learn", "guardá esto", "esto es un gotcha", "anotá el aprendizaje", "cerremos la sesión", o al terminar una tarea que dejó un hallazgo no trivial. Clasifica el hallazgo (memoria local / gotcha versionado / ADR / ficha accionable si es bug o gap). NO todo se guarda; la barrera para un ADR es extremadamente alta. Al invocarla, pasá el hallazgo en una oración como argumento: corre aparte y no ve la conversación.
argument-hint: "[hallazgo en una oración — quien la invoca lo formula: el fork no ve la sesión]"
context: fork
agent: general-purpose
model: sonnet
effort: medium
---
<!-- chasis-kit v31 · adaptador de Claude: el procedimiento vive en chasis/procedimientos/learn.md -->

# /x-learn

Corrés en un agente aparte (`context: fork`, P17): **no ves la conversación**. El hallazgo llega en
`$ARGUMENTS`, formulado por quien te invocó, que tiene el contexto; si vino vacío, frená con «Frené:
pasame el hallazgo en una oración» y no adivines. Seguí **`chasis/procedimientos/learn.md`** tal cual
está versionado, con `$ARGUMENTS` como hallazgo. Antes, leé `chasis/perfil.md` §P3 y §P7. Lo que es del repo va a la bóveda; en la
memoria automática sólo cómo trabajo con esta persona. El gate de salida es el del procedimiento.
