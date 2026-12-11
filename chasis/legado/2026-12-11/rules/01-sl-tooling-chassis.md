# Chasis de tooling SL (estándar de autoría)

> Estándar de redacción para toda skill/command `/sl-*` de SyntropyLog. Adaptado del chasis
> `mvc-*` de motor-ventas (minado de worldflowai/everything-claude-code): **el molde de redacción
> y los 4 bucles de valor**, con las invariantes de dominio re-escritas para el stack de este repo
> (Node >= 22 + TypeScript, pnpm, vitest, rollup, addon nativo Rust vía napi-rs, changesets).
> Este archivo NO es una skill ejecutable: es la regla que define cómo se escribe una.

---

## 1. Anatomía de una skill `/sl-*`

Cada skill vive en `.claude/skills/<nombre>/SKILL.md` con este esqueleto fijo:

```markdown
---
name: <nombre>                # kebab-case, == carpeta
description: <cuándo dispara> # una línea; menciona triggers concretos
---

# <Título>

## Cuándo usar / Cuándo NO
## Pre-flight (checklist bloqueante)
## Workflow (pasos numerados)
## Invariantes del repo (❌ NEVER / ✅ ALWAYS)
## Gate de salida (obligatorio)
```

El **command** homónimo en `.claude/commands/<nombre>.md` es un lanzador delgado: recibe
`$ARGUMENTS`, fija el alcance y delega en la skill. La lógica vive en la skill, no se duplica.

## 2. Formato de redacción (obligatorio)

- **`❌ NEVER` / `✅ ALWAYS`**: toda invariante se expresa como par contrastado, no como prosa.
  El "por qué" va en una línea, no en un párrafo.
- **Pre-flight bloqueante**: una skill arranca listando qué leer/verificar ANTES de tocar código.
  Si un ítem del pre-flight no se cumple, la skill se detiene y lo reporta — no improvisa.
- **Pasos numerados**: el workflow es una secuencia `1. → 2. → 3.`, no una descripción.
- **Checklists accionables**: casillas verificables (`[ ]`), no objetivos difusos.
- **Cero bloatware**: si una línea no cambia una decisión del agente, se borra.

### Ejemplo de invariante bien escrita

```
❌ NEVER: agregar un export a `src/index.ts` sin su gemelo en `src/type-exports.ts` — el `.d.ts`
   publicado sale incompleto y el consumidor pierde el tipo sin que nada falle en build.
✅ ALWAYS: mismo nombre y mismo kind (value/type) en ambos archivos, y actualizar el snapshot de
   `tests/public-api-surface.test.ts` como decisión semver deliberada, nunca con `-u` automático.
```

## 3. Los 4 bucles de valor (modelos lógicos, no su implementación)

### 3.1 `verification-loop` — nada se cierra sin verificar

El **gate real** es el mismo que corre `.github/workflows/ci.yaml`:

```
pnpm run lint → pnpm run build → pnpm test → pnpm run test:integration
```

`.husky/pre-commit` corre lo mismo antes de cada commit, **pero solo si husky está instalado en ese
clon**. No es una garantía del repo: `prepare: husky` no corre con `--ignore-scripts`, y un clon sin
`core.hooksPath` commitea cualquier cosa en silencio (2026-08-22).
❌ NEVER apoyar una invariante en "el hook lo impide". ✅ ALWAYS verificarlo —
`git config core.hooksPath` debe devolver `.husky/_`; si no, `pnpm run prepare`.

Cobertura con umbral duro en `vitest.config.mjs` (lines 90 / functions 90 / statements 90 /
branches 75), se mide con `pnpm run test:coverage`. CI además corre `pnpm audit --audit-level=high`
y un job que compila el addon y **exige** `native addon (Rust): yes` en la salida del benchmark.

❌ NEVER dar por hecha una tarea porque "tipa": `pnpm run build` es `tsc -p src/tsconfig.json` +
rollup — un build verde no prueba comportamiento, y `dist/` puede quedar stale.
✅ ALWAYS si el gate no corrió completo (toolchain Rust ausente, addon sin compilar, infra de
integración caída), decirlo explícito y nombrar qué faltó — no fingir verde.

### 3.2 `eval-harness` — el fail-path ES el producto

En una librería de observabilidad el fail-path no es un extra: **"logging never throws"** es la
promesa vendida (README, `docs/stability.md`). Un test que solo cubre el happy-path no cuenta.

Entradas adversariales obligatorias cuando se toca el pipeline: referencia circular, profundidad
> `maxDepth` (10), string > `maxStringLength` (300), transport cuyo `log()` lanza, `DurableExecutor`
que rechaza hasta agotar `maxRetries`, addon nativo ausente / que falla al cargar, patrón de masking
con cuantificador anidado (ReDoS), `years` no entero / cero / negativo, `Date` inválida, nombre de
política no registrado, `init()` con shape malformado.

✅ ALWAYS por cada camino feliz nuevo, enumerar y probar sus modos de falla — y verificar que el
fallo **salga por hook** (`onLogFailure` / `onTransportError` / `onStepError` /
`onSerializationFallback`) y por contador de `getStats()`, no como excepción al caller.

### 3.3 `strategic-compact` — comprimir sin perder el hilo

En tareas largas: consolidar el estado (qué se hizo, qué falta, decisiones) antes de que el
contexto se sature. La fuente de verdad del estado, en este orden:

1. `docs/TODO.md` — gaps de diseño, con `[x]`/`[ ]` y la resolución escrita cuando se cerró.
2. `KNOWN-ISSUES.md` — bugs de código confirmados, con repro y estado (`✅ FIXED on develop`).
3. `.changeset/*.md` — qué bump semver viaja sin publicar.
4. `CHANGELOG.md`, sección `## Unreleased` — la prosa del release en curso.

❌ NEVER la memoria de la sesión como fuente de estado.

### 3.4 `continuous-learning` — lo aprendido se persiste

Un gotcha no trivial no muere con la sesión. El motor es `/sl-learn`, que clasifica al **nivel
correcto** (regla de maduración: NO todo se guarda):

- **Bug / Gap accionable** (hay algo que *hacer*) → **`KNOWN-ISSUES.md`** si es un bug de código con
  repro, o **`docs/TODO.md`** si es un gap de diseño. No memoria.
- **Nivel 1 — memoria local** (`~/.claude/.../memory/`): atajos, config de máquina, reglas aún en
  discusión. Editable/borrable.
- **Nivel 2 — gotcha en el doc temático de `docs/`** (`masking.md`, `transports.md`,
  `native-addon.md`, `testing-mocks.md`, `context.md`, `type-ownership.md`…): trampa técnica que
  futuras sesiones **deben** conocer. Si el doc tiene gemelo en `doc-es/`, se actualizan los dos.
- **Nivel 3 — nota de diseño `docs/DESIGN-<tema>.md`**: SOLO decisiones estructurales **aceptadas**.
  Es el ADR de este repo (`DESIGN-retention-bridge.md`, `DESIGN-retention-resolution-api.md`,
  `DESIGN-native-object-transports.md`). Barrera **extremadamente alta**; un DESIGN aceptado no se
  reescribe: el aprendizaje nuevo es una nota nueva que lo enlaza.
- **Cruce obligatorio**: si el aprendizaje cambia lo que un agente consumidor debe saber para
  escribir código correcto → también entra en `llms.txt` (§6.2).

Lo que ya registra el repo (estructura, git log, docs vigentes) NO se re-documenta.

## 4. Invariantes de SyntropyLog que TODA skill debe respetar

Contexto compartido — cualquier `/sl-*` las asume sin re-explicarlas.

**Contrato público**

- ❌ NEVER `export *` en `src/index.ts` — auto-publica cualquier cosa que se agregue al módulo
  re-exportado, o sea un breaking change accidental. ✅ ALWAYS exports enumerados uno por uno
  (`tests/public-api-surface.test.ts` lo verifica parseando el AST).
- ❌ NEVER un export en `src/index.ts` sin su gemelo en `src/type-exports.ts` (mismo nombre, mismo
  kind). ✅ ALWAYS los dos: `type-exports.ts` es la entrada de `rollup-plugin-dts` que genera
  `dist/index.d.ts`; lo que falte ahí desaparece del `.d.ts` publicado sin romper el build.
- ❌ NEVER definir o redefinir un tipo compartido en `src/types.ts`. ✅ ALWAYS canónico en
  `src/internal-types.ts`; `types.ts` solo re-exporta (`docs/type-ownership.md`).
- ❌ NEVER actualizar el snapshot de superficie con `vitest -u` "para que pase". ✅ ALWAYS tratar
  el diff del `.snap` como la decisión semver que es, y declararla en el changeset.

**Comportamiento**

- ❌ NEVER dejar que un fallo del pipeline llegue como excepción al caller: rompe "logging never
  throws". ✅ ALWAYS capturar, emitir por el hook correspondiente y contar en `getStats()`.
- ❌ NEVER cambiar serialización / masking / sanitización solo en un motor. ✅ ALWAYS implementarlo
  en el pipeline JS **y** en el addon Rust, con test de paridad (patrón:
  `tests/masking/maskSpec.parity.test.ts`, `tests/serialization/SerializationManager.dualNative.test.ts`).
  El addon es optimización, **nunca** contrato de comportamiento (`docs/stability.md`).
- ❌ NEVER leer `process.env` desde el paquete principal — `SECURITY.md` declara cero variables de
  entorno. ✅ ALWAYS que el valor entre por `init()` (el patrón `NO_COLOR` es del consumidor, no de
  la librería).
- ❌ NEVER emitir `retention` como objeto: un campo polimórfico es conflicto de mapping en ingest.
  ✅ ALWAYS `retention` = nombre de clase (string); las reglas van a `retentionRules` (opt-in).
- ❌ NEVER adivinar una fecha para una columna de compliance. ✅ ALWAYS `null` cuando la política no
  declara `years` entero positivo — terminar la ventana antes es el fallo que castiga un auditor.
- ❌ NEVER confiar en un timeout de regex: `masking.regexTimeoutMs` es **inerte** (V8 no interrumpe
  una regex en curso). ✅ ALWAYS la guarda estática anti-ReDoS en `init()` (`src/masking/regexSafety.ts`).

**Higiene**

- ❌ NEVER escribir literales sensibles (`password`, `token`, `secret`…) fuera de
  `src/sensitiveKeys.ts` — Sonar S2068 y `sonar-project.properties` excluyen exactamente ese archivo.
  ✅ ALWAYS usar las constantes `MASK_KEY_*` / `MASK_KEYS_*`.
- ❌ NEVER `npm install` / `yarn`: el `packageManager` está pinneado a pnpm y CI usa
  `--frozen-lockfile`. ✅ ALWAYS `pnpm`.
- ❌ NEVER editar `CHANGELOG.md` esperando que lo genere changesets: `.changeset/config.json` tiene
  `"changelog": false` — la prosa la escribe una persona. ✅ ALWAYS changeset para el **bump** +
  entrada a mano bajo `## Unreleased` para el **qué y el por qué**.
- ❌ NEVER dejar `docs/` y `doc-es/` divergentes cuando el doc tiene gemelo. ✅ ALWAYS actualizar
  ambos en el mismo commit, o declarar explícito que el gemelo queda pendiente.

## 5. Gate de salida (copiar en cada skill)

```
- [ ] pnpm run lint ............... verde
- [ ] pnpm run build .............. verde   (tsc + rollup; NO lo reemplaza test)
- [ ] pnpm test ................... verde
- [ ] pnpm run test:integration ... verde
- [ ] superficie pública: si cambió, `type-exports.ts` al día + snapshot revisado a mano + changeset
- [ ] specs viejos revisados: ningún test pasa en verde mintiendo sobre el comportamiento real
- [ ] fail-path cubierto: por cada camino feliz nuevo, su(s) modo(s) de falla tienen test
- [ ] paridad nativa: si se tocó el pipeline, JS y Rust cambian juntos y hay test de paridad
- [ ] estado reflejado donde corresponde: KNOWN-ISSUES.md / docs/TODO.md / CHANGELOG (Unreleased)
- [ ] continuous-learning: ¿la sesión dejó un aprendizaje no trivial, un gotcha o un gap? →
      ejecutar /sl-learn antes de cerrar (o declarar "nada que persistir")
```

> **Ritual de cierre (obligatorio, §3.4):** el último ítem NO es opcional. Antes de dar por
> terminado: *"¿esta sesión dejó un aprendizaje no trivial, un gotcha o un gap técnico?"* → si sí,
> `/sl-learn`; si no, declararlo explícito.

## 6. Convenciones de documentación

> El motor de esta sección es `/sl-docs`: decide audiencia, verifica contra `src/` antes de escribir
> y cierra los cortes cuando se mueve contenido entre archivos.

### 6.1 Bilingüe con gemelo, no traducción automática

`docs/` es el canon en inglés; `doc-es/` tiene gemelos en español **solo de algunos** documentos
(`stability.md`, `type-ownership.md`, `testing-mocks.md`, `rust-*`, `benchmark-*`, `TODO.md`…).

- ✅ ALWAYS: si el doc tocado tiene gemelo en `doc-es/`, ambos cambian en el mismo commit.
- ❌ NEVER crear un gemelo nuevo "por completitud": un gemelo que nadie mantiene diverge y miente.

### 6.2 `llms.txt` es un contrato, no un resumen

`llms.txt` se publica en el paquete (`files` de `package.json`) y es lo que lee un agente para
generar código contra la librería. Está sujeto a las mismas reglas que el `.d.ts`.

- ✅ ALWAYS: todo cambio de superficie pública, default o forma de entry se refleja en `llms.txt` en
  el mismo commit que lo introduce.
- ❌ NEVER documentar en `llms.txt` un campo o método **privado** (aunque sea accesible con un cast):
  el agente copia lo que lee. Si la única forma de hacer algo es un `as any`, el bug es la API
  faltante, no la doc.
- ✅ ALWAYS: cada dato de `llms.txt` (default, enum, firma) debe poder anclarse a una línea de `src/`.
  Si no se puede, no entra.

### 6.3 Procedencia citable para todo hecho externo

- ❌ NEVER afirmar el comportamiento de algo externo (V8, napi-rs, Node, NestJS, un backend de
  ingest) como hecho a partir de una conclusión propia.
- ✅ ALWAYS anclarlo a **procedencia citable**: doc oficial (`oficial`), o reproducción propia
  in-repo — test, benchmark, script en `scripts/` (`empírico`). Si no se puede validar, es
  `hipótesis` y viaja con `TODO: validar` **más** su fila en `docs/TODO.md`, en el mismo commit.

## 7. Proof-of-Bug — clasificar Bug vs Sugerencia

Aplica a toda skill que **reporta hallazgos** (`/sl-qa`, `/sl-sec`, `/sl-analyze`, `/sl-perf`) y a
la que los **reproduce** (`/sl-repro`).

### 7.1 El filtro (por IMPACTO observable, no por existencia de doc)

- **Bug** = impacto observable: excepción que escapa al caller (rompe "logging never throws"), PII
  que llega sin enmascarar a un transport no exento, divergencia de salida entre el motor nativo y
  el JS, pérdida silenciosa de entries, `retention` con el tipo equivocado en la entry, fecha de
  compliance incorrecta, superficie pública rota sin major, cuelgue / consumo ilimitado. Se describe
  el **fail-path concreto**: entrada/estado → resultado incorrecto.
- **Sugerencia / hardening** = el código es **correcto hoy**; el cambio lo hace más robusto o más
  limpio, pero no hay fallo demostrable. Va etiquetada como Sugerencia, nunca vestida de Bug.

**El criterio es el impacto, no si un doc lo prohíbe.**

- ✅ ALWAYS citar la línea de `src/`, el doc o la invariante violada **cuando existe** — hace el
  reporte verificable.
- ❌ NEVER degradar un bug de correctness/seguridad a "Sugerencia" porque ningún doc lo mencione.
  Los docs capturan decisiones, no enumeran cada comportamiento incorrecto posible. **La ausencia de
  un doc NO es evidencia de que el comportamiento sea aceptable.** El default de una auditoría
  adversarial es exhibir, no minimizar.

### 7.2 Evidencia ejecutable — dónde y cuándo

- La **auditoría** (`/sl-qa`, `/sl-sec` en dry-run) **reporta y deja ficha**; NO exige un test
  ejecutable por hallazgo. El dry-run se preserva.
- La **evidencia en rojo** se produce en la sesión de fix vía `/sl-repro` (rojo → fix → verde).
  ❌ NEVER commitear un test en rojo suelto — deja el CI en rojo hasta que llegue el fix, y no hay
  branch protection en `develop`. ✅ ALWAYS el rojo viaja **junto al fix, en verde**. El hook lo
  respalda solo si husky está instalado (§3.1); la disciplina es la garantía.
- **Verde tras intentar reproducir ≠ falso positivo automático.** Solo tras agotar el **nivel
  correcto** de test (una condición de carrera se prueba con integración real, no con un unit naive
  que da verde y esconde el bug) se reclasifica **Falso Positivo**, se informa y se retira la ficha
  con una línea de por qué.
