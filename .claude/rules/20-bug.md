---
paths:
  - "**/*.spec.*"
  - "**/*.test.*"
---
<!-- chasis-kit v23 · GENERADO por node scripts/perfil-check.mjs --render desde chasis/regla/20-bug.md y chasis/perfil.md. No editar a mano: editá la fuente o el perfil y re-renderizá. -->
# Proof-of-Bug — cuando tocás tests o incidencias

→ `.claude/proof-of-bug.md`: el filtro por impacto observable (Bug vs Sugerencia) y la regla de
evidencia ejecutable. Un bug se reproduce en **rojo** antes de cualquier fix; el fix y el test van
en el mismo commit, en verde. Lo que no tiene fail-path escrito es sugerencia, no bug.
