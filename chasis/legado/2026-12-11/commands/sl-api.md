---
description: Gobierno de la superficie pública — exports, .d.ts, snapshot de API, semver y sync de llms.txt.
argument-hint: "[export, entry point o 'snapshot falló']"
---

Invocá la skill `sl-api` sobre: **$ARGUMENTS**.

La superficie pública **es** el contrato (`docs/stability.md`). Decidí el bump **antes** de tocar
nada: export nuevo = minor; export quitado o renombrado = major; campo nuevo en la entry emitida =
minor; `level`/`message`/`timestamp`/`service` retipados = major.

Tocá siempre los dos archivos (`src/index.ts` + `src/type-exports.ts`, mismo nombre y mismo kind) y
**leé** el diff de `tests/__snapshots__/public-api-surface.test.ts.snap` antes de aceptarlo — nunca
`vitest -u` a ciegas. Confirmá con `pnpm run build` que el símbolo llegó a `dist/index.d.ts`: un
export presente en `index.ts` pero ausente de `type-exports.ts` compila verde y desaparece del
paquete publicado. Cerrá sincronizando `llms.txt` (§6.2) y escribiendo el changeset.
