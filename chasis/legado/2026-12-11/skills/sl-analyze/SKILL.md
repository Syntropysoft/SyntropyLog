---
name: sl-analyze
description: Analiza una zona de SyntropyLog (módulo, flujo, entry) y devuelve mapa de impacto, cobertura real y riesgos. Dispara con "analizá", "cómo funciona X", "qué toca este cambio", "mapeá el flujo de".
---

# sl-analyze — análisis de código y mapa de impacto

Lee y explica. **No escribe código.** Su entregable es un mapa que otra skill (`/sl-plan`,
`/sl-dev`, `/sl-qa`) puede consumir sin volver a leer todo.

## Cuándo usar / Cuándo NO

- ✅ Antes de tocar un módulo que no se conoce: qué hace, quién lo llama, qué lo cubre.
- ✅ Para responder "si cambio esto, ¿qué se rompe?" antes de planificar.
- ✅ Para auditar la cobertura **real** de una zona (no el porcentaje: qué caminos).
- ❌ NO para buscar bugs y clasificarlos → `/sl-qa`.
- ❌ NO para auditar masking/PII/ReDoS → `/sl-sec`.
- ❌ NO para investigar comportamiento externo (V8, napi-rs, Node) → `/sl-research`.
- ❌ NO para escribir el plan de ejecución → `/sl-plan`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Alcance nombrado y acotado: módulo, flujo o entry point concreto. Si el pedido es "analizá el
      repo", pedir el recorte antes de leer nada.
- [ ] Invariantes tomadas de la ficha del repo; el filtro Bug vs Sugerencia, de esta skill.
- [ ] Leído `llms.txt` si la zona toca superficie pública — es el contrato que consume un agente.
- [ ] Verificado el estado abierto: `docs/TODO.md` y `KNOWN-ISSUES.md` — un hallazgo ya fichado no
      se re-reporta como nuevo.

## Workflow

1. **Delimitar.** Nombrar los archivos de entrada del análisis. Si la zona cruza el borde
   JS ↔ Rust, incluir `syntropylog-native/src/` en el alcance desde el principio.
2. **Mapear el flujo real**, no el diagramado: seguir la llamada desde el entry público
   (`src/index.ts` → facade → factory → pipeline → transport) y anotar cada punto de decisión.
3. **Marcar los bordes.** Para cada archivo del alcance responder:
   - ¿está en la superficie pública? (`src/index.ts` + `src/type-exports.ts`)
   - ¿tiene gemelo nativo en `syntropylog-native/src/`?
   - ¿su fallo debe salir por hook, y por cuál?
4. **Cobertura real.** Localizar los tests que ejercitan la zona (`tests/<misma ruta>`) y clasificar
   cada camino en: cubierto / cubierto solo happy-path / **sin cubrir**. El porcentaje de coverage
   no responde esto — hay que nombrar los caminos.
5. **Riesgos.** Enumerar qué invariante del §4 podría violar un cambio en esta zona, y qué
   entrada adversarial de §3.2 no está probada hoy.
6. **Entregar el mapa** con el formato de salida de abajo. Un hallazgo con impacto observable se
   clasifica como Bug según §7.1 y se deriva a `/sl-qa` o `/sl-repro`; no se arregla acá.

## Formato de salida

```
## Alcance
<archivos leídos>

## Flujo
<entry → … → salida, con los puntos de decisión numerados>

## Bordes
| Archivo | ¿Público? | ¿Gemelo nativo? | Hook de fallo |

## Cobertura real
| Camino | Test que lo cubre | Estado |
(happy-path / fail-path / SIN CUBRIR)

## Riesgos
- <invariante §4 en juego> → <qué cambio la rompería>

## Hallazgos (si los hay)
- [Bug|Sugerencia] <fail-path concreto o por qué es solo hardening>
```

## Invariantes del repo

- ❌ NEVER afirmar cobertura desde el número de `test:coverage`. ✅ ALWAYS nombrar el test concreto
  que ejercita cada camino; un `describe` que instancia y no asierta no cubre nada.
- ❌ NEVER analizar el pipeline JS ignorando el gemelo Rust. ✅ ALWAYS declarar si el
  comportamiento descrito vale para los dos motores o solo para uno — la divergencia entre motores
  es Bug (§7.1).
- ❌ NEVER llamar "muerto" a un export solo porque no tiene llamadores in-repo: es una librería, su
  consumidor está afuera. ✅ ALWAYS chequear `src/index.ts` / `src/type-exports.ts` antes.
- ❌ NEVER degradar un hallazgo de correctness a Sugerencia porque ningún doc lo mencione (§7.1).

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] cada afirmación del mapa anclada a `archivo:línea`
- [ ] cobertura reportada por camino nombrado, no por porcentaje
- [ ] paridad JS ↔ Rust declarada explícitamente (aplica / no aplica / divergen)
- [ ] hallazgos clasificados Bug vs Sugerencia con fail-path escrito
- [ ] no se escribió ni modificó código
- [ ] continuous-learning: ¿el análisis dejó un gotcha no trivial? → /sl-learn
```
