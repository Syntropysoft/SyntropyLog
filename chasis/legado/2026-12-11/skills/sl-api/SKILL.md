---
name: sl-api
description: Gobierna la superficie pública de SyntropyLog — exports, .d.ts, snapshot de API, semver y sync de llms.txt. Dispara con "agregá un export", "esto es breaking?", "actualizá llms.txt", "cambió la API".
---

# sl-api — superficie pública y semver

> **Alcance.** Esta skill asume un paquete con superficie pública declarada y un artefacto de tipos
> (hoy: SyntropyLog, `.d.ts` + `type-exports.ts`). En un repo cuya ficha no declare eso, los pasos de
> snapshot y `.d.ts` no aplican — el resto (clasificar el bump, no romper el contrato) sí.

La superficie pública **es** el contrato (`docs/stability.md`). Esta skill es la única autorizada a
moverla, y lo hace con el semver decidido de antemano.

## Cuándo usar / Cuándo NO

- ✅ Agregar, renombrar o quitar cualquier export de `src/index.ts`.
- ✅ Decidir si un cambio es patch / minor / major.
- ✅ El snapshot de `tests/public-api-surface.test.ts` falló y hay que resolverlo.
- ✅ Sincronizar `llms.txt` con la API real.
- ❌ NO para implementar la lógica detrás del export → `/sl-dev`.
- ❌ NO para publicar → `/sl-release`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Leído `docs/stability.md` (qué es público) y `docs/type-ownership.md` (dónde viven los tipos).
- [ ] Identificado el entry point afectado: core (`syntropylog`), `syntropylog/testing`,
      `syntropylog/testing/mock`, `syntropylog/nestjs`. Cada uno es contrato por separado.
- [ ] Verificado que lo que se va a exportar **no** expone un interno: una vez publicado, sacarlo es
      major.

## Workflow

1. **Clasificar el movimiento** contra `docs/stability.md`:
   - export nuevo → **minor**
   - export quitado o renombrado → **major**
   - firma que acepta más y devuelve lo mismo → **minor**
   - firma que exige más o devuelve menos → **major**
   - campo nuevo en la entry emitida → **minor** (el shape emitido también es contrato)
   - `level`/`message`/`timestamp`/`service` renombrados o retipados → **major**
2. **Tocar los dos archivos**: `src/index.ts` (runtime + tipos) y `src/type-exports.ts` (entrada de
   `rollup-plugin-dts` que genera `dist/index.d.ts`). Mismo nombre, mismo kind.
3. **Correr `pnpm test`** y **leer** el diff del `.snap`:
   `tests/__snapshots__/public-api-surface.test.ts.snap`. El diff es la lista literal de lo que
   entra y sale del contrato.
4. **Aceptar el snapshot a mano**, solo después de haber leído el diff y escrito el bump.
   `tests/index.test.ts` cubre los exports de valor; `public-api-surface.test.ts` parsea el AST y
   además captura los **type-only**, que se borran en runtime y cambiarían invisibles.
5. **Verificar el `.d.ts` real**: `pnpm run build` y confirmar que el símbolo aparece en
   `dist/index.d.ts`. Un export que está en `index.ts` pero no en `type-exports.ts` compila verde y
   desaparece del paquete publicado.
6. **Sincronizar `llms.txt`** (§6.2): tabla del facade, sección temática y, si aplica, "Common
   mistakes". Cada dato debe poder anclarse a una línea de `src/`.
7. **Escribir el changeset** con el bump decidido en el paso 1 y una línea de qué cambia para el
   consumidor.

## Invariantes del repo

- ❌ NEVER `export *` — auto-publica lo que se agregue al módulo re-exportado. ✅ ALWAYS enumerado
  (el test lo verifica contando wildcards).
- ❌ NEVER `vitest -u` a ciegas: el snapshot existe para que el cambio se vea en review.
  ✅ ALWAYS leer el diff y que el changeset lo declare.
- ❌ NEVER definir un tipo público directo en `src/types.ts`. ✅ ALWAYS canónico en
  `src/internal-types.ts` y re-export desde `types.ts` (`docs/type-ownership.md`).
- ❌ NEVER documentar en `llms.txt` un miembro **privado** aunque sea alcanzable con un cast — el
  agente copia lo que lee. ✅ ALWAYS el accesor público; si no existe, el bug es la API faltante.
- ❌ NEVER tratar deep imports (`syntropylog/dist/...`) como contrato: `docs/stability.md` los
  excluye explícitamente.
- ❌ NEVER cambiar el shape emitido (`level`, `message`, `timestamp`, `service`) sin major.
- ❌ NEVER verificar `llms.txt` con una sonda que se tira. ✅ ALWAYS la verificación **queda como
  test**, un caso por afirmación y el nombre del test enunciándola. "Cada dato anclado a `src/`" se
  cumple el día que se escribe y se pudre después; un test falla cuando alguien lo contradice, sin
  que nadie recuerde la conversación. Lo que hay que fijar es lo que un agente saca mal de memoria:
  el nombre exacto de un método (`warn`, no `warning`), qué llamadas fallan antes de `init()`, la
  tabla de salidas tal como está impresa, la forma del payload degradado. Y una **negación** del
  documento ("son las únicas variables de entorno que lee") se asierta sobre todo el paquete, nunca
  se afirma. Precedente: `slpy/tests/test_llms_contract.py`, 44 casos.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] index.ts y type-exports.ts sincronizados (mismo nombre, mismo kind)
- [ ] diff del .snap leído y justificado, no aceptado a ciegas
- [ ] bump semver escrito en `.changeset/` y coherente con docs/stability.md
- [ ] llms.txt sincronizado, cada dato anclado a src/ **y fijado por un test que lo enuncia**
- [ ] si es major: nota de migración en CHANGELOG `## Unreleased`
```
