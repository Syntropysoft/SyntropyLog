---
name: sl-plan
description: Planifica una tarea de SyntropyLog — pasos, archivos, fail-paths a cubrir, impacto en superficie pública y paridad nativa. Dispara con "planificá", "cómo encaro", "armá el plan para", "qué pasos".
---

# sl-plan — planificación de una tarea

Convierte un pedido en un plan ejecutable con el riesgo ya identificado. **No escribe código de
producción.** Su salida la consume `/sl-dev`.

## Cuándo usar / Cuándo NO

- ✅ Feature nueva, refactor, o fix que toca más de un archivo.
- ✅ Cualquier cambio que roce la superficie pública o el pipeline (JS + Rust).
- ❌ NO para un cambio de una línea evidente → directo a `/sl-dev`.
- ❌ NO para entender código antes de planificar → `/sl-analyze` primero.
- ❌ NO para preparar el release → `/sl-release`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Ficha del repo leída completa, incluida su sección de estado conocido / deuda abierta.
- [ ] Estado consultado en orden (§3.3): `docs/TODO.md` → `KNOWN-ISSUES.md` → `.changeset/*.md` →
      `CHANGELOG.md` `## Unreleased`. Si la tarea ya está fichada, el plan **actualiza** esa ficha,
      no crea una nueva.
- [ ] Determinado si el cambio toca **superficie pública**. Si toca, `/sl-api` es un paso
      obligatorio del plan, no un opcional.
- [ ] Determinado si el cambio toca **serialización / masking / sanitización**. Si toca, el plan
      incluye el gemelo Rust y su test de paridad — o declara por qué no aplica.

## Workflow

1. **Reformular el pedido** en una frase de resultado observable ("después de esto, X hace Y").
   Si no se puede, falta información: pedirla antes de planificar. ❌ NEVER completar el hueco con
   la interpretación más razonable — se pregunta. Y si la conversación todavía está redefiniendo el
   objetivo, decirlo y frenar: no se planifica contra un blanco móvil.
2. **Clasificar el cambio** en uno de estos, porque cada uno tiene un plan distinto:
   - `interno` — no cambia superficie ni salida. Patch.
   - `aditivo` — export nuevo o campo nuevo backwards-compatible. Minor.
   - `breaking` — cambia o quita algo del contrato (§4). Major + nota de migración.
   - `fix` — corrige comportamiento incorrecto. Patch, salvo que el fix mismo sea breaking.
3. **Listar los archivos** que se tocan, agrupados: `src/` · `syntropylog-native/src/` · `tests/` ·
   `test_integration/` · `docs/` + `doc-es/` · `llms.txt` · `.changeset/` · `CHANGELOG.md`.
4. **Enumerar los fail-paths** que el cambio introduce, tomándolos de la lista de §3.2. Cada uno
   sale como un test a escribir, nombrado. Un plan sin fail-paths listados está incompleto.
5. **Ordenar los pasos** de modo que el gate pueda correr en cada corte: nunca un paso que deje la
   suite en rojo esperando al siguiente — un corte rojo bloquea a quien tome la rama, y si husky
   está instalado ni siquiera commitea.
6. **Declarar los riesgos** y, por cada uno, cómo se detectaría si sale mal.
7. **Entregar el plan** con el formato de abajo y esperar confirmación antes de derivar a `/sl-dev`.

## Formato de salida

```
## Resultado observable
<una frase>

## Clasificación
interno | aditivo | breaking | fix   → bump semver: patch | minor | major

## Pasos
1. <paso> — archivos: <…> — gate corre verde al terminar: sí/no
2. …

## Fail-paths a cubrir
| Entrada adversarial | Comportamiento esperado | Test a escribir |

## Superficie pública
<sin cambios | exports que entran/salen + type-exports + snapshot + changeset>

## Paridad nativa
<no aplica | qué cambia en syntropylog-native/src y qué test de paridad lo prueba>

## Docs
<docs/ · doc-es/ gemelo · llms.txt · CHANGELOG Unreleased — cuáles y por qué>

## Riesgos
- <riesgo> → detectado por <test / gate / métrica>
```

## Invariantes del repo

- ❌ NEVER un plan que toque el pipeline sin fila de paridad nativa. ✅ ALWAYS declararla, aunque sea
  para decir "no aplica: es solo routing de transports".
- ❌ NEVER un plan aditivo que olvide `src/type-exports.ts`: el export sale del `.d.ts` publicado sin
  que nada falle en build. ✅ ALWAYS ambos archivos en el mismo paso.
- ❌ NEVER planificar contra la memoria de la sesión. ✅ ALWAYS contra `docs/TODO.md` /
  `KNOWN-ISSUES.md` (§3.3).
- ❌ NEVER un paso que deja la suite en rojo "hasta el paso siguiente" (§7.2).
- ❌ NEVER decidir el bump semver por el tamaño del diff. ✅ ALWAYS por lo que le pasa a la superficie
  pública y a la salida emitida (`docs/stability.md`).

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] resultado observable en una frase
- [ ] clasificación + bump semver justificados por el contrato, no por el tamaño del cambio
- [ ] fail-paths enumerados con su test nombrado
- [ ] superficie pública y paridad nativa declaradas explícitamente (aunque sea "no aplica")
- [ ] cada paso deja el gate en verde
- [ ] ficha de docs/TODO.md o KNOWN-ISSUES.md actualizada si la tarea ya existía
```
