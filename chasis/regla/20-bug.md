<!-- chasis-kit v23 · FUENTE de la regla por ruta de bugs. El render la copia a
     .claude/rules/20-bug.md sólo si alguno de sus `paths` matchea un archivo en git (tests o
     incidencias): una regla que nunca entra es una regla muerta. Sólo Claude. -->
# Proof-of-Bug — cuando tocás tests o incidencias

→ `.claude/proof-of-bug.md`: el filtro por impacto observable (Bug vs Sugerencia) y la regla de
evidencia ejecutable. Un bug se reproduce en **rojo** antes de cualquier fix; el fix y el test van
en el mismo commit, en verde. Lo que no tiene fail-path escrito es sugerencia, no bug.
