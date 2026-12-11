<!-- chasis-kit v41 · perfil del repo · preguntas: v4 -->
# Perfil de `SyntropyLog`

> Respuestas + supuestos vigentes. Lo que no está respondido rige por su supuesto conservador:
> el chasis funciona el día uno sin responder nada, y se vuelve específico pregunta a pregunta.
> Cada sección tiene UNA de `Respuesta` / `Supuesto`, y una `Fuente` que dice de dónde salió:
> `detectado en <ruta>`, `respondido por <quién>, <fecha>` o `supuesto conservador vigente` (en P1,
> también `detectado: setup corrió en <herramienta>`).
> Lo verifica `node scripts/perfil-check.mjs`. Lo que no se sabe se escribe como Supuesto, nunca
> como hueco. El orden en que se pregunta no es el de los números: P12, P13, P1, P10 y después el resto.
> Lo migrado del chasis anterior (el port informal `sl-*`: dos reglas en `.claude/rules/`, sin versionar,
> y doce skills en `~/.claude/skills/`) vive en `chasis/legado/2026-12-11/`.
> Confirmado por: Gabriel, 2026-12-11.

## P0 · ¿Cómo se llama el repo?

- **Respuesta:** `SyntropyLog` (GitHub `Syntropysoft/SyntropyLog`, público; publicado en npm como `syntropylog`).
- **Fuente:** detectado en `package.json`
- **Habilita:** los títulos de las reglas.

## P1 · ¿Para qué agentes se instala? (Claude Code, Cursor, otro)

- **Respuesta:** Claude Code, y ninguna otra herramienta.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** qué adaptadores se copian y qué reglas se renderizan.

## P2 · ¿Cómo se verifica que una tarea salió bien?

> Comandos (los del CI, un `ffprobe`, un checksum) o, si no hay comando, qué evidencia citada vale
> (URL publicada + fecha, captura, métrica). Se lee del archivo de CI, no se grepea ni se recuerda.

- **Respuesta:** `pnpm run lint:check` → `pnpm run build` → `pnpm test` → `pnpm run test:integration`, y los del chasis desde la raíz.
  - CI agrega `pnpm run test:coverage` (umbrales duros: lines 90, functions 90, statements 90, branches 75), `pnpm audit --audit-level=high` y el job del addon, que compila `syntropylog-native` y exige `native addon (Rust): yes` en la salida del benchmark.
  - `lint` es `eslint . --fix`; el que falla es `lint:check`, y es el que corre el CI.
  - Contra lo que se publica: `node scripts/pack-local.mjs` arma los tarballs del build local (dist + addon) y se instalan en un consumidor real antes de publicar; `scripts/native-smoke.mjs` es el smoke del addon dentro de esa instalación (job `alpine-smoke` de `.github/workflows/build-native.yml`).
  - Los del chasis: `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` · `node scripts/perfil-check.mjs` · `node scripts/docs-linkcheck.mjs` · `node --test scripts/*.spec.mjs`.
  - Corridos el 2026-12-11 en `develop`: los cuatro verdes; integración 12 tests; cobertura 94.1 % statements, 84.8 % branches, 94.3 % functions, 94.9 % lines.
- **Fuente:** detectado en `.github/workflows/ci.yaml`
- **Habilita:** el gate de salida de toda skill; el `verification-loop` de la regla.

## P3 · ¿Dónde viven las fichas? (la fuente de estado)

- **Respuesta:** `docs/TODO.md` (casillas: `[ ]` abierta, `[x]` hecha) → `KNOWN-ISSUES.md` → `.changeset/*.md` → `CHANGELOG.md` bajo `## Unreleased`, en ese orden. La memoria de la sesión no es fuente de estado.
- **Fuente:** detectado en `chasis/legado/2026-12-11/rules/00-syntropylog-gate.md`
- **Habilita:** `x-plan`, el cierre de `x-dev`, `strategic-compact`.

## P4 · ¿Con qué marca se señala una ficha bloqueada?

- **Supuesto:** la palabra `bloqueada` en la ficha.
- **Fuente:** supuesto conservador vigente (sin responder)
- **Habilita:** el pre-flight de `x-plan`.

## P5 · ¿Rama base y flujo de ramas?

- **Respuesta:** rama base `develop`; `main` es la publicada y sólo se mueve por un PR mergeado desde `develop`. El trabajo va en una rama que sale de `develop` y vuelve por PR. Nunca se commitea en `main` ni se reescribe historia publicada.
- **Fuente:** detectado en `git branch -a` y `.github/workflows/ci.yaml`
- **Habilita:** la sección Git de la regla y la guarda del hook.

## P6 · ¿Cómo se cablean los hooks en este repo?

> Tres formas vistas: `git config core.hooksPath` (config local, no viaja en el clon), husky
> (sólo tras instalar dependencias), o nada (escritos y nunca corridos). Medido, no supuesto.

- **Respuesta:** husky: `core.hooksPath` apunta a la carpeta _ que husky genera dentro de `.husky/` (no se versiona); la escribe el `prepare` (`husky`) al instalar dependencias. `.husky/pre-commit` corre lint-staged, `pnpm test`, `pnpm run test:integration` y `pnpm build`, y llama a `.githooks/chasis-pre-commit` con la guarda de rama, porque husky desplaza el hook global de la máquina. Los hooks de Claude (`PreCompact`, `Stop` y `PreToolUse`) están en `.claude/settings.json` y corren después de aceptar la confianza de la carpeta.
- **Fuente:** detectado en `.husky/pre-commit`
- **Habilita:** la sección de hooks de la regla; la instalación.

## P7 · ¿Dónde vive la documentación y cuál es su esquema?

> Índice, procesos, fichas, incidencias, decisiones, gotchas, incógnitas. Se deriva de P12.

- **Respuesta:** `docs/` es el canon, en inglés, con su índice en `docs/INDEX.md` y los procesos en `docs/PROCESSES/`; `doc-es/` tiene gemelos en español sólo de algunos documentos. Backlog en `docs/TODO.md`, decisiones en `docs/DESIGN-*.md`, incidencias en `docs/BUG-*.md`, gotchas y bugs conocidos en `KNOWN-ISSUES.md`, incógnitas en `docs/UNKNOWNS.md`. `llms.txt` se publica con el paquete y es contrato.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** `x-learn`, la sección de docs de la regla, `docs-linkcheck`, `docs-ratchet`.

## P8 · ¿Qué zonas tiene el espacio de trabajo y qué regla manda en cada una?

> Una línea por zona, con la carpeta entre backticks y la regla al lado:
> `src/` — la forma se lee en los archivos, no se supone. El render escribe una regla por zona.

- **Respuesta:** dos zonas, cada una con su regla ESCRITA A MANO, con `paths:` y fuera del render, porque llevan más que una línea: el código (`src/`, `syntropylog-native/`, `tests/`, `test_integration/`) → `.claude/rules/sl-codigo.md` (alcance de la librería, estilo de comentarios, dueños de los tipos, retención); la documentación (`docs/`, `doc-es/`, `llms.txt`, `README.md`, `CHANGELOG.md`) → `.claude/rules/sl-docs.md` (gemelos, `llms.txt` como contrato). Una regla de zona se lee antes del primer cambio en su carpeta.
- **Fuente:** detectado en `chasis/legado/2026-12-11/rules/01-sl-tooling-chassis.md`
- **Habilita:** las reglas de zona; el pre-flight de `x-dev`.

## P9 · ¿Qué invariantes cuestan caro si se violan?

> Dinero, datos, PII, contrato público, publicar sin revisión, borrar originales, licencias. No se
> inventan: salen de incidentes reales, decisiones cerradas o comentarios de review recurrentes.
> Formato: ❌ NEVER … ✅ ALWAYS … — porqué en una línea, fecha si nace de un incidente.

- **Respuesta:** las de todo el repo van acá; las de cada zona, en su regla (P8). SyntropyLog es la referencia de paridad de la familia: `sl4n`, `syntropylog-java` y `syntropylog.py` se miden contra este repo.
  - ❌ NEVER decidir una frontera (qué entra, qué se niega a hacer la librería, qué se borra, qué promete el contrato). ✅ ALWAYS preguntarla: si el «¿por qué así?» es un principio, es de Gabriel; si es una técnica, es del agente.
  - ❌ NEVER `export *` en `src/index.ts`, ni un export sin su gemelo en `src/type-exports.ts` (mismo nombre, mismo kind). ✅ ALWAYS exports enumerados y los dos archivos juntos: lo que falta en `type-exports.ts` desaparece del `.d.ts` publicado sin romper el build.
  - ❌ NEVER `vitest -u` sobre el snapshot de superficie para que pase. ✅ ALWAYS leer el diff del `.snap` como la decisión semver que es y declararla en el changeset.
  - ❌ NEVER dejar de emitir un campo que hoy se emite, ni «por no adivinar». ✅ ALWAYS tratarlo como breaking (`docs/stability.md`).
  - ❌ NEVER que un fallo del pipeline llegue como excepción al caller. ✅ ALWAYS capturarlo, emitirlo por su hook y contarlo en `getStats()`: logging never throws.
  - ❌ NEVER cambiar serialización, masking o sanitización en un solo motor. ✅ ALWAYS JS y Rust juntos, con test de paridad: el addon es optimización, nunca contrato.
  - ❌ NEVER leer `process.env` desde el paquete principal (`SECURITY.md` declara cero variables de entorno). ✅ ALWAYS que el valor entre por `init()`.
  - ❌ NEVER un literal sensible fuera de `src/sensitiveKeys.ts`. ✅ ALWAYS las constantes `MASK_KEY_*` / `MASK_KEYS_*` (Sonar S2068 excluye exactamente ese archivo).
  - ❌ NEVER `npm install` ni `yarn`. ✅ ALWAYS `pnpm`: está pinneado en `packageManager` y el CI usa `--frozen-lockfile`.
  - ❌ NEVER esperar que changesets escriba el CHANGELOG (`"changelog": false`). ✅ ALWAYS changeset para el bump y la prosa a mano bajo `## Unreleased`.
  - ❌ NEVER una sonda manual como evidencia. ✅ ALWAYS volverla test, o decir «verificado a mano, sin test»; y el contexto que aporta Gabriel («esto ya está en producción», «no cambies esto») se fija con un test cuyo nombre lo enuncia.
- **Fuente:** detectado en `chasis/legado/2026-12-11/rules/00-syntropylog-gate.md`
- **Habilita:** la sección de invariantes de la regla; `x-dev`.

## P10 · ¿Qué puede ejecutar el agente?

- **Respuesta:** los gates de P2 y los scripts de `package.json` que no publican (lint, build, tests, cobertura, bench, ejemplos); git local, commit en una rama de trabajo, push de ramas de trabajo y abrir PRs a `develop`. Merge a `develop` o `main`, `changeset publish`, `npm publish` y los scripts `release*` / `publish:*`: prepara, Gabriel aplica.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** toda skill, antes de correr algo que no esté en la lista.

## P11 · ¿Qué se versiona y dónde viven los archivos grandes?

- **Respuesta:** git sólo guarda texto. Los binarios del addon (`*.node`, `addon-artifacts/*.node`) se construyen por plataforma en CI y nunca se commitean; las imágenes (`assets/`) viven fuera del repo y el README usa URLs externas. Un binario stageado > 10 MB es rojo del hook.
- **Fuente:** detectado en `.gitignore`
- **Habilita:** `chasis-check`, el hook, `x-dev` al producir un archivo.

## P12 · ¿Para qué se va a usar este espacio?

> Mantener una o N aplicaciones · producir y publicar contenido · automatizaciones y scripts · un
> proceso por computadora que hoy se hace a mano · mixto. Es la primera pregunta: cada respuesta
> trae su esquema de documentación y los packs que habilita.

- **Respuesta:** mantener una aplicación: la librería `syntropylog` (Node >= 22, TypeScript, addon nativo Rust opcional vía napi-rs), publicada en npm.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** P7, P8, qué packs, qué plantillas, qué gates.

## P13 · ¿Qué convención de organización y numeración ya usás?

> Cómo se nombran y numeran documentos y carpetas (ADR-001, INC-2026-…, claves de Jira, fechas en
> el nombre, nada), dónde está el índice, qué carpetas existen. El kit se adapta antes de proponer:
> no renombra ni renumera nada existente.

- **Respuesta:** lo existente tal cual: `docs/` en inglés, prefijo en mayúscula por tipo (`DESIGN-<tema>.md`, `BUG-<tema>.md`), sin número ni fecha en el nombre; `docs/TODO.md` y `KNOWN-ISSUES.md` como archivos únicos; gemelos en `doc-es/` con el mismo nombre (o `.es.md`). Lo que faltaba se crea en inglés: `docs/INDEX.md`, `docs/PROCESSES/`, `docs/UNKNOWNS.md`.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** P7 y P12 (el esquema se instancia con estos nombres), las plantillas, `x-learn`.

## P14 · ¿Dónde corre la red final?

> El hook corre en la máquina de quien commitea y se saltea con `--no-verify`; la red final es
> la que corre en otra máquina sobre lo que entra a la rama base: GitHub Actions, GitLab CI, un
> runner propio. Respuestas típicas: `GitHub Actions, en cada PR a main`, `GitLab CI`, `no hay`.
> Con CI, `node scripts/chasis-ci.mjs --base origin/<rama base>` corre los gates del chasis con
> trinquete: rojo sólo por lo que la rama rompe, no por lo que ya estaba.

- **Respuesta:** GitHub Actions, en cada push y en cada PR a `main` o `develop` (`.github/workflows/ci.yaml`, job `chasis`).
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** `chasis-ci`, la fila «el commit y la rama base» de la tabla de capas, la red contra `--no-verify`.

## P16 · ¿Cuánto puede costar una ficha?

> El gasto de IA se mide por sesión en tokens (`scripts/costo.mjs`, lo registra el hook `Stop` de
> Claude Code en `.git/chasis/costo.jsonl`; `node scripts/costo.mjs` imprime el informe). El techo
> se escribe en tokens DE SALIDA, que son los caros: `200k tokens`, `1M tokens`. Al superarlo el hook
> avisa una vez por sesión; no bloquea (Q15): la señal es partir la ficha o cerrar lo verificado.
> P15 está reservada para la junta directiva (corte 3).

- **Respuesta:** sin techo — se mide y se informa, nunca avisa ni bloquea.
- **Fuente:** respondido por Gabriel, 2026-12-11
- **Habilita:** el aviso de `costo --registrar`; la línea «Costo» del bloque del perfil.

## P17 · ¿Qué modelo y esfuerzo usa cada fase?

> Lo que decide el modelo no es cuán difícil es la tarea sino **quién atrapa el error**: donde un gate lo
> atrapa, un modelo barato cuesta un reintento; donde nada lo atrapa, cuesta un verde que miente. El
> modelo se cambia entre sesiones o en un fork, nunca a mitad de una conversación: la caché es por
> modelo. Respondela si tu plan o el riesgo del repo (P9) piden otro reparto.

- **Supuesto:** la tabla de esta sección de `chasis/perfil.md` (hipótesis, 2026-12-10): análisis y diseño en Fable `high`, en sesión propia; `dev` y `setup` en una sesión principal Opus con `effort: medium`; `plan` y `learn` en fork con Sonnet `medium`; `review` en fork con el modelo de la sesión `high` (Opus, o el que declare la ficha: el pre-flight de `review` frena si no coincide) y la revisión de la corrección (`x-correccion`) en fork con Sonnet `medium`; las lecturas largas (más de dos o tres archivos, o documentación larga), en un subagente Haiku `low` que devuelve punteros y citas, nunca conclusiones (en Claude, el agente `x-lector`).
- **Fuente:** supuesto conservador vigente (sin responder)
- **Habilita:** el frontmatter de las skills `x-*` (el supuesto hecho ejecutable; si respondés distinto, `perfil-check` F da rojo hasta que edites el frontmatter: no lo reescribe nadie), el agente `x-lector` (la fila «subagente»; F lo compara igual), el inventario de lo que corre aparte (una skill con `context: fork` o un agente sin fila en esta tabla es rojo F: sin fila, nadie controla con qué modelo corre), la línea «Modelo y esfuerzo» del bloque del perfil, el hook `p17-fase` (frena una vez por fase y sesión si la fase corre con otro modelo o esfuerzo; «(sesión)» = el modelo de la sesión, sin `model` en el frontmatter), el informe por fase de `scripts/costo.mjs`.

| Fase | Skill o agente | Modelo | Esfuerzo | Cómo corre |
| :-- | :-- | :-- | :-- | :-- |
| análisis, diseño, la contra de la junta | — | `fable` | `high` | sesión propia |
| implementar | `x-dev` | `opus` (sesión) | `medium` | sesión principal |
| instalar o converger | `x-setup` | `opus` (sesión) | `medium` | sesión principal |
| ficha → prompt de sesión | `x-plan` | `sonnet` | `medium` | fork |
| persistir un hallazgo | `x-learn` | `sonnet` | `medium` | fork |
| revisión independiente | `x-review` | `opus` (sesión) | `high` | fork |
| revisión de la corrección (la segunda mitad de la vuelta) | `x-correccion` | `sonnet` | `medium` | fork |
| leer documentación, explorar | `x-lector` | `haiku` | `low` | subagente |
