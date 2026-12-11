---
name: sl-research
description: Investiga un comportamiento externo (V8, Node, napi-rs, NestJS, un backend de ingest) o una alternativa de diseño, y lo entrega con procedencia citable. Dispara con "investigá", "es cierto que", "cómo lo hace Pino/Winston", "validá si Node".
---

# sl-research — investigación con procedencia citable

Produce **hechos anclados**, no conclusiones plausibles. Su entregable es una respuesta donde cada
afirmación viene etiquetada `oficial` / `empírico` / `hipótesis` (chasis §6.3).

## Cuándo usar / Cuándo NO

- ✅ "¿V8 puede interrumpir una regex en curso?" — el tipo de pregunta que decidió que
  `regexTimeoutMs` sea inerte.
- ✅ Comparar contra Pino / Winston / OpenTelemetry antes de afirmar algo en README o `llms.txt`.
- ✅ Validar el contrato de una dependencia (napi-rs, `@nestjs/common`, changesets) antes de
  apoyarse en él.
- ✅ Explorar alternativas de diseño para un gap de `docs/TODO.md`.
- ❌ NO para leer código propio → `/sl-analyze`.
- ❌ NO para medir performance propia → `/sl-perf`.
- ❌ NO para decidir e implementar → `/sl-plan` y `/sl-dev` consumen esta salida.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] La pregunta está formulada como algo **falsable**: "¿X hace Y bajo la condición Z?", no
      "¿qué opinás de X?". Si no lo está, reformularla y confirmarla antes de investigar.
- [ ] Chequeado si ya está respondido in-repo: `docs/`, `KNOWN-ISSUES.md`, `SECURITY.md`,
      `CHANGELOG.md`. Muchas decisiones ya tienen su razón escrita.
- [ ] Declarada de antemano la **consecuencia**: qué cambia en el repo según la respuesta. Si no
      cambia nada, la investigación no se hace.

## Workflow

1. **Formular** la pregunta falsable y la consecuencia.
2. **Buscar in-repo primero.** Un `DESIGN-*.md` o una nota de `CHANGELOG` suele contener la
   respuesta y su fecha.
3. **Fuente oficial.** Documentación del proyecto, spec, código fuente de la dependencia en
   `node_modules/`. Etiqueta `oficial` + URL o ruta exacta.
4. **Reproducción propia** cuando la doc no alcanza o contradice lo observado: un test en `tests/`,
   un script en `scripts/`, o un caso en `benchmark/`. Etiqueta `empírico` + la ruta del artefacto
   que lo demuestra. El artefacto **se commitea**: una reproducción que no queda en el repo no es
   evidencia, es un recuerdo.
5. **Si no se puede validar**: la afirmación es `hipótesis`. Viaja con `TODO: validar` inline **más**
   su fila en `docs/TODO.md`, en el mismo commit (§6.3). No se la usa como base de una decisión
   estructural.
6. **Entregar** con el formato de abajo, y decir explícitamente qué **no** se pudo determinar.

## Formato de salida

```
## Pregunta
<falsable>

## Respuesta
<una línea, directa>

## Evidencia
| Afirmación | Procedencia | Fuente |
| … | oficial \| empírico \| hipótesis | URL / archivo:línea / test que lo demuestra |

## Qué NO se pudo determinar
- <lo que quedó abierto, y qué haría falta para cerrarlo>

## Consecuencia para el repo
<qué cambia: código, doc, llms.txt, nada>
```

## Invariantes del repo

- ❌ NEVER presentar una conclusión propia como comportamiento de un tercero. ✅ ALWAYS etiqueta de
  procedencia en cada afirmación (§6.3).
- ❌ NEVER "lo dice la doc" sin la URL o la ruta. ✅ ALWAYS cita puntual y verificable.
- ❌ NEVER dejar una incógnita solo como `TODO: validar` inline. ✅ ALWAYS su fila en `docs/TODO.md`
  en el mismo commit — el TODO es el ancla, el registro es el índice.
- ❌ NEVER convertir un hallazgo externo en `llms.txt` o README sin poder anclarlo (§6.2).
- ❌ NEVER agregar una dependencia como resultado de la investigación sin declararlo como decisión
  aparte: el paquete publica `optionalDependencies` y `peerDependencies` muy acotadas, sumar una
  runtime dependency es un cambio de contrato.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] toda afirmación etiquetada oficial / empírico / hipótesis
- [ ] cada `empírico` tiene su artefacto commiteado (test, script o bench)
- [ ] cada `hipótesis` tiene fila en docs/TODO.md
- [ ] declarado explícitamente qué quedó sin determinar
- [ ] si el hallazgo cambia el contrato del agente → llms.txt actualizado (§6.2)
- [ ] continuous-learning: ¿la investigación dejó un gotcha? → /sl-learn
```
