---
name: sl-repro
description: Reproduce un bug de SyntropyLog en ROJO (test vitest que falla) y lo lleva a verde junto con el fix. Dispara con "reproducí el bug", "escribí el test en rojo", "arreglá el issue de KNOWN-ISSUES".
---

# sl-repro — rojo → fix → verde

Convierte un bug reportado en evidencia ejecutable, y recién después lo arregla. Sin rojo previo no
hay prueba de que el fix arregle algo.

## Cuándo usar / Cuándo NO

- ✅ Hay un bug fichado en `KNOWN-ISSUES.md` o reportado por `/sl-qa` / `/sl-sec`.
- ✅ Un usuario reporta comportamiento incorrecto y hace falta confirmarlo antes de tocar código.
- ❌ NO para features → `/sl-dev`.
- ❌ NO para buscar bugs → `/sl-qa`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] El bug está descrito como **fail-path**: entrada/estado → resultado incorrecto. Si solo hay
      una sospecha, no hay nada que reproducir: volver a `/sl-qa`.
- [ ] Elegido el **nivel correcto** de test antes de escribirlo:
      - unit (`tests/`) — lógica pura, un módulo
      - integración (`test_integration/`) — lifecycle real, `init()` → `shutdown()`
      - paridad — el mismo caso contra el motor JS y el nativo
      - `SpyTransport` cuando hay que inspeccionar la entry emitida
- [ ] Rama de fix creada desde `develop`. ❌ NEVER trabajar sobre `main`.

## Workflow

1. **Escribir el test en rojo** en el nivel elegido, con el fail-path como nombre del `it(...)`.
2. **Correrlo y confirmar que falla por la razón correcta.** Un rojo por `undefined is not a
   function` no reproduce nada: hay que ver el resultado incorrecto que el reporte describe.
3. **Si da verde**: no es falso positivo automático (§7.2). Subir un nivel (unit → integración →
   paridad → escenario con timing real) antes de concluir nada. Recién tras agotar el nivel correcto
   se reclasifica **Falso Positivo**, se informa y se retira la ficha con una línea de por qué.
4. **Arreglar** en `src/` (y en `syntropylog-native/src/` si el bug está en el motor nativo o si el
   fix cambia el comportamiento del pipeline).
5. **Verde**, y además: agregar el resto de los fail-paths vecinos que el bug expuso. Un bug rara vez
   viene solo.
6. **Cerrar la ficha** en `KNOWN-ISSUES.md` con la nota de resolución al estilo del archivo (qué se
   cambió y cómo se verificó), + `.changeset/` + entrada en `CHANGELOG.md` `## Unreleased`.

## Invariantes del repo

- ❌ NEVER commitear el test en rojo suelto — deja el CI en rojo hasta que llegue el fix.
  ✅ ALWAYS el rojo viaja **junto al fix, en verde**. El hook `.husky/pre-commit` (lint-staged +
  `pnpm test` + `pnpm run test:integration` + `pnpm build`) respalda esto, pero **solo si husky está
  instalado en ese clon**: verificarlo con el pre-flight de §3.1, no asumirlo.
- ❌ NEVER declarar falso positivo tras un unit verde cuando el bug es de concurrencia, lifecycle o
  carga del addon. ✅ ALWAYS agotar el nivel correcto primero (§7.2).
- ❌ NEVER arreglar el síntoma en el caller si la causa está en el pipeline: el fix va donde está la
  causa, y si está en el pipeline va en los dos motores.
- ❌ NEVER un fix que convierta un fallo silencioso en una excepción al caller. ✅ ALWAYS hook +
  contador de `getStats()`.
- ❌ NEVER borrar o relajar un test existente para que el fix pase. Si el test viejo mentía, se
  reporta como hallazgo propio y se corrige explicando qué afirmaba de más.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] el test falló primero, y falló por la razón correcta
- [ ] fail-paths vecinos que el bug expuso, también cubiertos
- [ ] si el bug era del motor nativo o del pipeline: fix + test de paridad en ambos motores
- [ ] ficha de KNOWN-ISSUES.md cerrada con nota de resolución + changeset + CHANGELOG Unreleased
- [ ] continuous-learning: ¿por qué no se detectó antes? → /sl-learn
```
