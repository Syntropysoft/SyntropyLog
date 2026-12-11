---
name: sl-docs
description: Gobierna la documentación de SyntropyLog — README (pitch humano), llms.txt (contrato de máquina), docs/ y sus gemelos doc-es/. Dispara con "reescribí el README", "documentá esto", "esto se entiende?", "actualizá los docs".
---

# sl-docs — documentación por audiencia, anclada al código

Cada archivo de doc tiene **un** lector y **un** trabajo. La mayoría de los problemas de docs de este
repo no son de redacción: son de archivo equivocado, o de una afirmación que el código dejó atrás.

## Cuándo usar / Cuándo NO

- ✅ Escribir o reestructurar `README.md`, `docs/*.md`, `doc-es/*.md`.
- ✅ Verificar que un doc no miente sobre el código.
- ✅ Decidir en qué archivo va algo, y qué se borra por duplicado.
- ✅ Revisar si el pitch engancha sin sobre-prometer.
- ❌ NO para mover la superficie pública ni para sincronizar `llms.txt` **tras un cambio de API** →
  `/sl-api` es la dueña de ese sync. Esta skill sí verifica que README y `docs/` no lo contradigan.
- ❌ NO para persistir un aprendizaje de sesión → `/sl-learn` decide el nivel.
- ❌ NO para afirmar un número de performance → `/sl-perf` lo mide primero.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] **Audiencia identificada** con el mapa de abajo. Si no se puede decir en una línea quién lee
      esto y qué decide después de leerlo, todavía no hay qué escribir.
- [ ] **Toda afirmación existente que se vaya a tocar, verificada contra `src/`.** Las docs de este
      repo drift: en una sola sesión (2026-08-22) aparecieron siete afirmaciones de versión de Node
      desactualizadas y un `llms.txt` que enseñaba a leer un campo privado.
- [ ] **Gemelos listados**: si el doc tiene par en `doc-es/`, entra en la misma tarea.
- [ ] Si se va a mover contenido entre archivos, la lista de qué se mueve y qué se borra está escrita
      **antes** de mover — un corte a medias deja el hecho duplicado en dos lugares que divergen.

## Mapa de audiencias

| Archivo | Quién lee | Qué decide | Falla típica |
| --- | --- | --- | --- |
| `README.md` | alguien evaluando en 30 segundos | si la instala o cierra la pestaña | volverse manual de referencia |
| `llms.txt` | un agente generando código contra la librería | qué API llama y cómo | documentar lo que no es público |
| `docs/*.md` | quien ya decidió usarla | cómo se usa X en detalle | quedar atrás del código |
| `doc-es/*.md` | ídem, en español | ídem | divergir de su gemelo |
| `CHANGELOG.md` | quien va a actualizar versión | si el upgrade lo rompe | decir "Unreleased" ya publicado |
| `CONTRIBUTING.md` | quien va a mandar un PR | cómo dejar el repo listo | asumir setup que no ocurre solo |

## Workflow

1. **Ubicar la audiencia y el archivo.** Si el contenido sirve a dos lectores, va **una** vez en el
   archivo de su lector principal, y el otro **linkea**. Nunca las dos.
2. **Verificar antes de escribir.** Cada afirmación que se toca se chequea contra `src/`. Las que no
   se pueden anclar: se corrigen, o se sacan. No se reescriben más lindas.
3. **Escribir**, respetando el registro del repo: preciso, sin superlativos, con el caveat cuando
   existe. La credibilidad de esta doc viene de que admite sus límites.
4. **Gemelos**: si el doc tocado tiene par en `doc-es/`, cambia en el mismo commit.
5. **Coherencia cruzada.** Después de escribir, verificar que README, `llms.txt` y `docs/` digan lo
   mismo sobre el mismo hecho. Una contradicción entre docs es un bug de docs, se reporta.
6. **Cerrar el corte.** Si se movió contenido, confirmar que no quedó duplicado ni link roto.

## Invariantes del repo

- ❌ NEVER afirmar en un doc algo que el código contradice. ✅ ALWAYS ancla en `archivo:línea`, y si
  no se puede anclar, no se escribe (§6.3).
- ❌ NEVER ampliar la categoría del producto para atraer más búsquedas. `## What SyntropyLog is not`
  es un **activo**, no una limitación a esconder: la precisión es lo que hace creíble todo lo demás.
  ✅ ALWAYS vender la profundidad del alcance real.
- ❌ NEVER documentar un miembro privado en `llms.txt`, ni siquiera alcanzable con un cast — el
  agente copia lo que lee. ✅ ALWAYS el accesor público; si no existe, el bug es la API faltante.
- ❌ NEVER crear un gemelo `doc-es/` nuevo "por completitud": un gemelo que nadie mantiene diverge y
  miente. ✅ ALWAYS mantener los que ya existen.
- ❌ NEVER el mismo hecho explicado en README y en `docs/`. ✅ ALWAYS una fuente + link.
- ❌ NEVER un número de performance sin comando, commit y máquina (§6.3) → `/sl-perf`.
- ❌ NEVER borrar un caveat porque "afea el pitch". Los caveats de este repo (el event loop, que
  `retentionUntil` no es un expiry, que `regexTimeoutMs` es inerte) son la razón por la que se le
  cree al resto.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] cada afirmación nueva o tocada, anclada a `src/` o a un doc que sí la ancla
- [ ] audiencia de cada archivo respetada: nada de manual dentro del README, nada de pitch en docs/
- [ ] gemelos doc-es/ actualizados, o declarado explícito que ese doc no tiene gemelo
- [ ] sin duplicados: el hecho vive en un archivo, los demás linkean
- [ ] README, llms.txt y docs/ no se contradicen entre sí
- [ ] links internos verificados (nada apunta a una sección que se movió)
- [ ] alcance del producto sin inflar: coherente con `## What SyntropyLog is not`
- [ ] continuous-learning: ¿el drift encontrado revela un gap de proceso? → /sl-learn
```
