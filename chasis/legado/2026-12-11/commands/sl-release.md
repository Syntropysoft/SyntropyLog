---
description: Gate de release — changeset, CHANGELOG a mano, suite + coverage + audit verdes, .d.ts completo, llms.txt al día.
argument-hint: "[versión o tipo de release: patch | minor | major | alpha]"
---

Invocá la skill `sl-release` para: **$ARGUMENTS**.

Pre-flight: se trabaja en `develop` y se promueve a `main` por PR (`main` es la `baseBranch` de
changesets), árbol limpio, y estado consultado en orden (§3.3). Todo bug marcado `FIXED on develop`
tiene que estar realmente en la rama.

**El CHANGELOG se escribe a mano**: `.changeset/config.json` tiene `"changelog": false`, changesets
solo bumpea versiones. La entrada va bajo `## Unreleased — X.Y.Z` y explica el **por qué**, en el
estilo que ya tiene el archivo; un breaking lleva nota de migración.

Gate completo, local, no solo CI: `lint` → `build` → `test` → `test:integration` →
`test:coverage` (lines/functions/statements 90, branches 75) → `pnpm audit --audit-level=high` →
benchmark con `native addon (Rust): yes`. Confirmá que `dist/index.d.ts` trae la superficie completa
(el fallo silencioso típico es `type-exports.ts` desincronizado) y que `llms.txt` refleja esta
versión. Publicá por los scripts (`release` / `release:stable` / `scripts/release-alpha.sh`), nunca
`npm publish` a mano.
