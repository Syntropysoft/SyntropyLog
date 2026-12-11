---
name: sl-release
description: Gate de release de SyntropyLog — changeset, CHANGELOG a mano, gate verde, superficie estable, publicación. Dispara con "preparemos el release", "cerrá la versión", "publicá", "armá el PR a main".
---

# sl-release — gate de release

> **Alcance.** Los ítems de changesets, `llms.txt` y `dist/index.d.ts` son de SyntropyLog. En otro
> repo se reemplazan por lo que su ficha declare como artefacto publicable (nupkg, wheel, jar) — y si
> la ficha dice que el repo no publica (p. ej. `0.1.0-SNAPSHOT`), esta skill no aplica todavía.

Cierra una versión. No implementa nada: verifica, documenta y publica.

## Cuándo usar / Cuándo NO

- ✅ Cerrar una versión (patch / minor / major, o un prerelease alpha/beta/rc).
- ✅ Preparar el PR `develop` → `main`.
- ❌ NO para decidir si un cambio es breaking → `/sl-api`.
- ❌ NO para implementar lo que falta → `/sl-dev`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Rama: se trabaja en `develop` y se promueve a `main` por PR. `main` es la `baseBranch` de
      changesets. ❌ NEVER publicar desde una rama de feature.
- [ ] Árbol limpio: `git status` sin cambios sin commitear.
- [ ] Estado consultado (§3.3): `docs/TODO.md`, `KNOWN-ISSUES.md`, `.changeset/*.md`, `CHANGELOG.md`
      `## Unreleased`. Todo bug marcado `FIXED on develop` tiene que estar realmente en la rama.
- [ ] Gate completo verde **en local**, no solo en CI.

## Workflow

1. **Determinar el bump** desde la superficie pública, no desde el tamaño del diff
   (`docs/stability.md`). Si hay duda: `/sl-api`.
2. **Verificar los changesets pendientes** en `.changeset/`. Cada cambio observable necesita el suyo,
   con el bump correcto. Un cambio observable sin changeset sale publicado sin versión.
3. **Escribir el CHANGELOG a mano.** `.changeset/config.json` tiene `"changelog": false`: changesets
   **solo** bumpea versiones, la prosa la escribe una persona. La entrada va bajo
   `## Unreleased — X.Y.Z` y explica el **por qué**, no solo el qué — es el estilo que ya tiene el
   archivo. Un cambio breaking lleva su nota de migración.
4. **Correr el gate completo** (§5) más lo que agrega CI:
   - `pnpm run lint` / `pnpm run build` / `pnpm test` / `pnpm run test:integration`
   - `pnpm run test:coverage` — umbrales duros: lines 90 / functions 90 / statements 90 / branches 75
   - `pnpm audit --audit-level=high`
   - benchmark con addon: la salida debe contener `native addon (Rust): yes`
5. **Verificar el paquete publicable**: `pnpm run build` y confirmar que `dist/index.d.ts` contiene
   la superficie completa, y que `files` de `package.json` sigue incluyendo `llms.txt`, `README.md`,
   `CHANGELOG.md`, `LICENSE`, `NOTICE`. Un `.d.ts` incompleto es el fallo silencioso típico
   (`type-exports.ts` desincronizado).
6. **Sincronizar docs**: `llms.txt` refleja la API de esta versión; `docs/` y sus gemelos `doc-es/`
   sin divergencia; `KNOWN-ISSUES.md` con el estado real.
7. **Publicar** por el script que corresponda: `pnpm run release` (tag `next`),
   `pnpm run release:stable`, o `./scripts/release-alpha.sh` para prerelease. Verificar después que
   la versión publicada instala y resuelve sus subpaths (`syntropylog/testing`, `syntropylog/nestjs`).

## Invariantes del repo

- ❌ NEVER esperar que changesets genere el CHANGELOG: `"changelog": false`. ✅ ALWAYS changeset para
  el **bump** + entrada a mano para el **por qué**.
- ❌ NEVER publicar con el snapshot de superficie aceptado a ciegas. ✅ ALWAYS el diff leído y
  declarado en el changeset (`/sl-api`).
- ❌ NEVER publicar sin confirmar que el símbolo nuevo está en `dist/index.d.ts`.
- ❌ NEVER un major sin nota de migración en el CHANGELOG.
- ❌ NEVER `npm publish` a mano salteando los scripts: `prepublishOnly` corre el build, y
  `publishConfig` fija `access: public` + `provenance`.
- ❌ NEVER dejar `KNOWN-ISSUES.md` diciendo "FIXED on develop" en una versión ya publicada sin
  actualizar el estado.
- ❌ NEVER publicar si el gate no corrió completo. ✅ ALWAYS decir qué faltó (§3.1).

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] pnpm audit --audit-level=high ....................... sin high/critical
- [ ] benchmark con addon: "native addon (Rust): yes"
- [ ] changeset por cada cambio observable, con el bump correcto
- [ ] CHANGELOG `## Unreleased — X.Y.Z` escrito a mano, con nota de migración si es major
- [ ] dist/index.d.ts contiene la superficie completa
- [ ] llms.txt sincronizado con la API de esta versión
- [ ] docs/ y gemelos doc-es/ sin divergencia; KNOWN-ISSUES.md con estado real
- [ ] continuous-learning: ¿el release dejó un gotcha de proceso? → /sl-learn
```
