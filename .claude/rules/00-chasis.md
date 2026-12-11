<!-- chasis-kit v41 · GENERADO por node scripts/perfil-check.mjs --render desde chasis/regla/00-siempre.md y chasis/perfil.md. No editar a mano: editá la fuente o el perfil y re-renderizá. -->
# Chasis de tooling — la única regla que entra en toda sesión

Corta a propósito: lo que sólo aplica a una clase de tarea vive en una regla por ruta o en un
procedimiento, con un puntero desde acá. Qué regla entra cuándo:

| Cuando tocás | Entra |
| :--- | :--- |
| `.claude/`, `.cursor/`, `chasis/` | `10-skills` — cómo se escriben skills y se administra el contexto (sólo Claude) |
| tests e incidencias | `20-bug` — Proof-of-Bug: clasificar Bug vs Sugerencia y reproducir en rojo (sólo Claude) |
| una zona del perfil (P8) | `30-zona-<nombre>` — lo que manda en esa carpeta |

Las fases del trabajo son **procedimientos** en `chasis/procedimientos/` (`plan`, `dev`, `learn`,
`review`, `setup`): texto neutro que cualquier IA sigue leyéndolo. En Claude, las skills `/x-<fase>`
son punteros a ese archivo; en otra herramienta, «leé `chasis/procedimientos/<fase>.md` y seguilo».

Si dos reglas chocan, manda la más específica. Si el conflicto es real, se borra una copia y
queda un puntero: dos copias que envejecen por separado son peor que ninguna.

## Los cuatro bucles

1. **verification-loop** — nada se cierra sin correr el gate real del perfil (P2), no una
   simulación. Y el último gate corre contra **lo que se despliega** (imagen, paquete, build
   servido), no contra lo que compila: syntroAuth 2026-09-15 y 2026-12-04, test verde y el
   servicio roto. Sin gate declarado, se dice: «sin gate en el perfil; corrido a mano: <qué>».
2. **eval-harness** — por cada camino feliz, sus modos de falla (concurrencia, timeouts, shapes
   de error, límites) enumerados y probados. Happy-path solo no es cobertura.
3. **strategic-compact** — el estado vive en la fuente de estado del perfil (P3), no en la
   memoria de la sesión. Compactar es seguro cuando nada de valor vive sólo en la conversación.
4. **continuous-learning** — un gotcha no muere con la sesión: el procedimiento `learn` lo clasifica y persiste
   en el nivel correcto. **Lo que es del repo va a la bóveda** (versionada, con gate); en la
   memoria del agente sólo cómo trabaja con esta persona. Un hecho del repo sólo en memoria no
   viaja, no se revisa y no tiene sello.

## Invariantes genéricas — toda skill las respeta

- ❌ NEVER dar por hecha una tarea porque «compila». ✅ ALWAYS correr el gate y pegar el resultado;
  si no pudo correr, decirlo explícito en vez de fingir verde.
- ❌ NEVER aceptar un test verde sobre el código fuente como prueba del artefacto, ni el «SUCCESS»
  de la plataforma como prueba de que anda. ✅ ALWAYS ejercitar lo desplegado con su config real.
- ❌ NEVER afirmar el comportamiento de una API o servicio externo desde una conclusión propia.
  ✅ ALWAYS procedencia citable: doc oficial (`oficial`) o reproducción in-repo (`empírico`); si no,
  `hipótesis` con `TODO: validar` y su fila en el registro de incógnitas, en el mismo commit.
- ❌ NEVER ejecutar lo que la lista blanca del perfil (P10) no cubre. ✅ ALWAYS «prepara, una
  persona aplica» para ambientes, datos reales, plataformas y remotos.

## Gate de salida — cada skill lo copia y lo pega lleno

- [ ] los gates de P2, verdes, con la salida pegada (o «sin gate declarado en el perfil»)
- [ ] el gate contra lo que se despliega, verde (o «no aplica», con el porqué)
- [ ] `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` · `node scripts/perfil-check.mjs` verdes
- [ ] specs viejos revisados: ninguno pasa en verde mintiendo sobre el comportamiento real
- [ ] estado consolidado en la fuente de estado (P3): la ficha en su lugar terminal, o «falta
  revisión» si es de revisión obligatoria (la cierra `review`)
- [ ] procedimiento `learn` corrido, o «nada que persistir» dicho explícito

## Git

- ❌ NEVER mergear ni pushear por iniciativa propia: el agente no mergea ni pushea sin pedido
  explícito, y con pedido sólo a las ramas que permite P5 (por supuesto, a ninguna). Trabajo de
  chasis sin ticket va como `chore:` y se avisa.

<!-- perfil:inicio · generado desde chasis/perfil.md (preguntas: v4) — no editar a mano: editá el perfil y corré node scripts/perfil-check.mjs --render -->
## Lo que este repo responde — perfil de `SyntropyLog`

Confirmado por: Gabriel, 2026-12-11. Lo que «rige supuesto» no lo respondió nadie: el agente lo dice en la primera línea cuando lo usa.

- **Uso del espacio (P12):** mantener una aplicación: la librería `syntropylog` (Node >= 22, TypeScript, addon nativo Rust opcional vía napi-rs), publicada en npm. _(respondido por Gabriel, 2026-12-11)_
- **Convención de nombres (P13):** lo existente tal cual: `docs/` en inglés, prefijo en mayúscula por tipo (`DESIGN-<tema>.md`, `BUG-<tema>.md`), sin número ni fecha en el nombre; `docs/TODO.md` y `KNOWN-ISSUES.md` como archivos únicos; gemelos en `doc-es/` con el mismo nombre (o `.es.md`). Lo que faltaba se crea en inglés: `docs/INDEX.md`, `docs/PROCESSES/`, `docs/UNKNOWNS.md`. _(respondido por Gabriel, 2026-12-11)_
- **Agentes (P1):** Claude Code, y ninguna otra herramienta. _(respondido por Gabriel, 2026-12-11)_
- **Gates (P2):** `pnpm run lint:check` → `pnpm run build` → `pnpm test` → `pnpm run test:integration`, y los del chasis desde la raíz. _(detectado en `.github/workflows/ci.yaml`)_
  - CI agrega `pnpm run test:coverage` (umbrales duros: lines 90, functions 90, statements 90, branches 75), `pnpm audit --audit-level=high` y el job del addon, que compila `syntropylog-native` y exige `native addon (Rust): yes` en la salida del benchmark.
  - `lint` es `eslint . --fix`; el que falla es `lint:check`, y es el que corre el CI.
  - Contra lo que se publica: `node scripts/pack-local.mjs` arma los tarballs del build local (dist + addon) y se instalan en un consumidor real antes de publicar; `scripts/native-smoke.mjs` es el smoke del addon dentro de esa instalación (job `alpine-smoke` de `.github/workflows/build-native.yml`).
  - Los del chasis: `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` · `node scripts/perfil-check.mjs` · `node scripts/docs-linkcheck.mjs` · `node --test scripts/*.spec.mjs`.
  - Corridos el 2026-12-11 en `develop`: los cuatro verdes; integración 12 tests; cobertura 94.1 % statements, 84.8 % branches, 94.3 % functions, 94.9 % lines.
- **Fuente de estado (P3):** `docs/TODO.md` (casillas: `[ ]` abierta, `[x]` hecha) → `KNOWN-ISSUES.md` → `.changeset/*.md` → `CHANGELOG.md` bajo `## Unreleased`, en ese orden. La memoria de la sesión no es fuente de estado. _(detectado en `chasis/legado/2026-12-11/rules/00-syntropylog-gate.md`)_ · **marca de bloqueo (P4):** rige supuesto: la palabra `bloqueada` en la ficha.
- **Git (P5):** rama base `develop`; `main` es la publicada y sólo se mueve por un PR mergeado desde `develop`. El trabajo va en una rama que sale de `develop` y vuelve por PR. Nunca se commitea en `main` ni se reescribe historia publicada. _(detectado en `git branch -a` y `.github/workflows/ci.yaml`)_
- **Hooks (P6):** husky: `core.hooksPath` apunta a la carpeta _ que husky genera dentro de `.husky/` (no se versiona); la escribe el `prepare` (`husky`) al instalar dependencias. `.husky/pre-commit` corre lint-staged, `pnpm test`, `pnpm run test:integration` y `pnpm build`, y llama a `.githooks/chasis-pre-commit` con la guarda de rama, porque husky desplaza el hook global de la máquina. Los hooks de Claude (`PreCompact`, `Stop` y `PreToolUse`) están en `.claude/settings.json` y corren después de aceptar la confianza de la carpeta. _(detectado en `.husky/pre-commit`)_
- **Docs (P7):** `docs/` es el canon, en inglés, con su índice en `docs/INDEX.md` y los procesos en `docs/PROCESSES/`; `doc-es/` tiene gemelos en español sólo de algunos documentos. Backlog en `docs/TODO.md`, decisiones en `docs/DESIGN-*.md`, incidencias en `docs/BUG-*.md`, gotchas y bugs conocidos en `KNOWN-ISSUES.md`, incógnitas en `docs/UNKNOWNS.md`. `llms.txt` se publica con el paquete y es contrato. _(respondido por Gabriel, 2026-12-11)_
- **Zonas (P8):** dos zonas, cada una con su regla ESCRITA A MANO, con `paths:` y fuera del render, porque llevan más que una línea: el código (`src/`, `syntropylog-native/`, `tests/`, `test_integration/`) → `.claude/rules/sl-codigo.md` (alcance de la librería, estilo de comentarios, dueños de los tipos, retención); la documentación (`docs/`, `doc-es/`, `llms.txt`, `README.md`, `CHANGELOG.md`) → `.claude/rules/sl-docs.md` (gemelos, `llms.txt` como contrato). Una regla de zona se lee antes del primer cambio en su carpeta. _(detectado en `chasis/legado/2026-12-11/rules/01-sl-tooling-chassis.md`)_
- **Invariantes del repo (P9):** las de todo el repo van acá; las de cada zona, en su regla (P8). SyntropyLog es la referencia de paridad de la familia: `sl4n`, `syntropylog-java` y `syntropylog.py` se miden contra este repo. _(detectado en `chasis/legado/2026-12-11/rules/00-syntropylog-gate.md`)_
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
- **Qué puedo ejecutar (P10):** los gates de P2 y los scripts de `package.json` que no publican (lint, build, tests, cobertura, bench, ejemplos); git local, commit en una rama de trabajo, push de ramas de trabajo y abrir PRs a `develop`. Merge a `develop` o `main`, `changeset publish`, `npm publish` y los scripts `release*` / `publish:*`: prepara, Gabriel aplica. _(respondido por Gabriel, 2026-12-11)_
- **Versionado y binarios (P11):** git sólo guarda texto. Los binarios del addon (`*.node`, `addon-artifacts/*.node`) se construyen por plataforma en CI y nunca se commitean; las imágenes (`assets/`) viven fuera del repo y el README usa URLs externas. Un binario stageado > 10 MB es rojo del hook. _(detectado en `.gitignore`)_
- **Red final (P14):** GitHub Actions, en cada push y en cada PR a `main` o `develop` (`.github/workflows/ci.yaml`, job `chasis`). _(respondido por Gabriel, 2026-12-11)_
- **Costo (P16):** sin techo — se mide y se informa, nunca avisa ni bloquea. _(respondido por Gabriel, 2026-12-11)_
- **Modelo y esfuerzo por fase (P17):** rige supuesto: la tabla de esta sección de `chasis/perfil.md` (hipótesis, 2026-12-10): análisis y diseño en Fable `high`, en sesión propia; `dev` y `setup` en una sesión principal Opus con `effort: medium`; `plan` y `learn` en fork con Sonnet `medium`; `review` en fork con el modelo de la sesión `high` (Opus, o el que declare la ficha: el pre-flight de `review` frena si no coincide) y la revisión de la corrección (`x-correccion`) en fork con Sonnet `medium`; las lecturas largas (más de dos o tres archivos, o documentación larga), en un subagente Haiku `low` que devuelve punteros y citas, nunca conclusiones (en Claude, el agente `x-lector`). Si la fase no corre así, frená y avisá antes de empezar (en Claude, el hook `p17-fase` lo hace en las fases con skill).

### Capas y huecos conscientes

Un hueco escrito es una decisión; uno sin escribir es un verde que miente (stockflow, 2026-12-03).

| Capa | Gate que la mira |
| :--- | :--- |
| la raíz (una sola zona) | `pnpm run lint:check` → `pnpm run build` → `pnpm test` → `pnpm run test:integration`, y los del chasis desde la raíz. |
| `.claude/`, `.cursor/`, `.githooks/` | `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` |
| `chasis/` | `node scripts/perfil-check.mjs` |
| el commit y la rama base | hook: las redes de `.githooks/chasis-pre-commit` (P6) · CI: `node scripts/chasis-ci.mjs` en GitHub Actions, en cada push y en cada PR a `main` o `develop` (`.github/workflows/ci.yaml`, job `chasis`). |

- **Huecos:** ninguno declarado por supuesto; los que haya van acá, con fecha.
<!-- perfil:fin -->
