---
paths:
  - ".claude/**"
  - "chasis/**"
---
<!-- chasis-kit v24 · GENERADO por node scripts/perfil-check.mjs --render desde chasis/regla/10-skills.md y chasis/perfil.md. No editar a mano: editá la fuente o el perfil y re-renderizá. -->
# Capa del agente — cuando tocás `.claude/`, `.cursor/` o `chasis/`

- **Anatomía y formato de skills** → `.claude/authoring-skills.md`. Leerlo antes de crear o editar
  una skill. Los modos de falla con fecha (§4) son la lista de lo que ya salió mal.
- **Ingeniería de contexto** → `.claude/contexto-agente.md`. Los cuatro criterios de auditoría, el
  filtro de restricciones, caché y compactación. Para auditar o reestructurar capas de contexto.
- **El perfil manda** → `chasis/perfil.md`. Nada del repo se escribe a mano en una regla generada:
  se responde la pregunta y se corre `node scripts/perfil-check.mjs --render`.
- **Los procedimientos** → `chasis/procedimientos/`. El cuerpo de cada fase vive ahí, neutro; una skill
  `x-*` es frontmatter (la `description` es el código de ruteo) + un puntero. Cambiar el cuerpo es
  cambiar el procedimiento; cambiar el ruteo es cambiar la `description`. Nunca el cuerpo en la skill.
- Huecos: las llaves dobles son de instalación y ningún gate las deja pasar; `<<…>>` es de ejecución y lo
  rellena `x-plan` en cada corrida.
