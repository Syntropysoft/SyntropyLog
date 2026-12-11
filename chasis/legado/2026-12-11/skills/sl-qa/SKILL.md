---
name: sl-qa
description: Auditoría adversarial de correctness y cobertura en SyntropyLog — clasifica Bug vs Sugerencia con fail-path escrito. Dispara con "auditá calidad", "esto está bien testeado?", "revisá correctness", "buscá bugs en".
---

# sl-qa — auditoría de calidad y correctness

Audita en **dry-run**: reporta y ficha, no arregla. El fix y su test en rojo son de `/sl-repro`.

## Cuándo usar / Cuándo NO

- ✅ Revisar una zona antes de un release, o después de un cambio grande.
- ✅ Evaluar si la cobertura de un módulo es real o decorativa.
- ✅ Buscar bugs de correctness con criterio adversarial.
- ❌ NO para masking / PII / ReDoS / superficie de seguridad → `/sl-sec`.
- ❌ NO para performance ni paridad de motores medida → `/sl-perf`.
- ❌ NO para arreglar lo que encuentre → `/sl-repro` y `/sl-dev`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Invariantes del repo leídas en su ficha (ítem anterior). El filtro Bug vs Sugerencia está en
      esta skill: sin él la auditoría produce ruido.
- [ ] Leídos `KNOWN-ISSUES.md` y `docs/TODO.md`: un hallazgo ya fichado se referencia, no se
      re-reporta como nuevo.
- [ ] Alcance acotado a una zona nombrada. "Auditá todo" no es un alcance.

## Workflow

1. **Barrer la zona con las entradas adversariales de §3.2**, no con lectura general. Por cada
   entrada: ¿qué hace hoy el código? ¿qué debería hacer? ¿hay test?
2. **Chequear los fail-paths contra los hooks.** Para cada fallo posible, verificar que:
   - no escapa como excepción al caller ("logging never throws")
   - se emite por el hook correcto (`onLogFailure`, `onTransportError`, `onStepError`,
     `onSerializationFallback` — `src/config/config.validator.ts:153-156`)
   - queda contado en `getStats()`
   Un control sin test que ejercite su fail-path **no es un control**.
3. **Buscar tests mentirosos.** Un test que instancia y no asierta, que asierta sobre el mock en vez
   del sujeto, o que fue escrito después del bug para congelarlo, pasa en verde y miente. Se reporta
   como hallazgo propio.
4. **Chequear paridad de motores.** Si la zona toca el pipeline: ¿el comportamiento auditado vale en
   JS y en Rust? Una divergencia es **Bug**, no Sugerencia.
5. **Clasificar cada hallazgo con §7.1**, escribiendo el fail-path concreto (entrada/estado →
   resultado incorrecto) o declarando por qué es solo hardening.
6. **Fichar**: Bug de código → `KNOWN-ISSUES.md` con el formato pegable a issue de GitHub que ya usa
   ese archivo. Gap de diseño → `docs/TODO.md`. Sugerencia → se lista en el reporte, con ficha solo
   si vale la pena hacerla.

## Formato de salida

```
## Alcance auditado
<archivos + entradas adversariales aplicadas>

## Bugs
### B1 — <título>
- Fail-path: <entrada/estado> → <resultado incorrecto>
- Impacto: <cuál de los de §7.1>
- Evidencia: <archivo:línea>
- Invariante violada: <§4 / doc / ninguna documentada — y por qué sigue siendo bug>
- Ficha: KNOWN-ISSUES.md § <título>

## Sugerencias
### S1 — <título>
- Correcto hoy porque: <…>
- Qué mejoraría: <…>

## Cobertura: caminos sin cubrir
| Camino | Por qué importa | Test que faltaría |
```

## Invariantes del repo

- ❌ NEVER degradar un bug de correctness a "Sugerencia" porque ningún doc lo prohíba: la ausencia de
  doc no es evidencia de que el comportamiento sea aceptable (§7.1).
- ❌ NEVER reportar un Bug sin fail-path concreto escrito. ✅ ALWAYS entrada/estado → resultado.
- ❌ NEVER inflar el reporte con hallazgos de estilo: si no cambia comportamiento ni robustez, no
  entra.
- ❌ NEVER commitear un test en rojo desde esta skill: es dry-run (§7.2). La disciplina es la
  garantía — `.husky/pre-commit` solo la respalda si husky está instalado en ese clon (§3.1).
- ❌ NEVER medir cobertura por el porcentaje de `test:coverage`. ✅ ALWAYS por camino nombrado.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] cada Bug con fail-path concreto y `archivo:línea`
- [ ] cada Sugerencia con la razón de por qué el código es correcto hoy
- [ ] hallazgos ya conocidos referenciados a su ficha, no duplicados
- [ ] divergencias JS ↔ Rust reportadas como Bug
- [ ] fichas escritas: KNOWN-ISSUES.md (bugs) / docs/TODO.md (gaps)
- [ ] no se modificó código de producción
- [ ] continuous-learning: ¿la auditoría dejó un gotcha? → /sl-learn
```
