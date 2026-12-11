---
name: sl-learn
description: Ritual de cierre — clasifica un aprendizaje/gotcha/gap de la sesión y lo persiste al nivel correcto (KNOWN-ISSUES / docs / DESIGN / llms.txt / memoria). Dispara al cerrar una tarea, o con "guardá esto", "esto es un gotcha".
---

# sl-learn — persistir lo aprendido, al nivel correcto

Motor del bucle §3.4 del chasis. Su valor está en **no guardar todo**: cada nivel tiene una barrera
distinta, y equivocarse de nivel es peor que no escribir nada.

## Cuándo usar / Cuándo NO

- ✅ Al cerrar cualquier tarea, como último paso del gate.
- ✅ Cuando aparece una trampa que costó tiempo y va a volver a costarlo.
- ❌ NO para re-documentar lo que el repo ya registra: estructura, `git log`, docs vigentes.
- ❌ NO para anotar el detalle de una sesión que no aplica a la próxima.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] El aprendizaje está formulado en una frase: *"X se comporta como Y, y lo intuitivo (Z) está
      mal porque W"*. Si no se puede, todavía no es un aprendizaje.
- [ ] Chequeado que no esté ya escrito: `docs/`, `KNOWN-ISSUES.md`, `CHANGELOG.md`, `llms.txt`,
      memoria local. Duplicarlo lo degrada.

## Workflow

1. **Clasificar** con el árbol de decisión de abajo. Un solo nivel, salvo el cruce con `llms.txt`.
2. **Escribir** donde corresponde, en el estilo que ya tiene ese archivo.
3. **Cruzar con `llms.txt`** si el aprendizaje cambia lo que un agente consumidor necesita saber
   para escribir código correcto contra la librería (§6.2).
4. **Confirmar** dónde quedó, en una línea. Si la respuesta es "no había nada que persistir", se
   dice explícito — el ritual se cumple igual.

## Árbol de decisión

```
¿Hay algo que HACER? (bug abierto, gap de diseño)
├─ Bug de código, con repro ....................... KNOWN-ISSUES.md  (formato pegable a issue)
└─ Gap de diseño / decisión pendiente ............. docs/TODO.md      (fila con estado)

¿Es un HECHO que futuras sesiones deben conocer?
├─ Atajo, config de máquina, regla en discusión ... N1: memoria local ~/.claude/.../memory/
├─ Trampa técnica del repo o del dominio .......... N2: el doc temático de docs/
│                                                        (masking.md, transports.md, native-addon.md,
│                                                         testing-mocks.md, context.md, stability.md…)
│                                                        + gemelo en doc-es/ si existe
└─ Decisión estructural ACEPTADA .................. N3: docs/DESIGN-<tema>.md   ← barrera altísima

¿Cambia lo que un agente consumidor necesita saber?
└─ Sí ............................................. + llms.txt (cruce, no reemplaza el nivel)
```

## Reglas por nivel

- **KNOWN-ISSUES.md** — bugs de **código**, no de docs. Cada entrada se escribe para pegarse tal cual
  en un issue de `Syntropysoft/SyntropyLog`: labels, severidad, descripción, repro, estado. Cuando se
  arregla, se anota la **nota de resolución** debajo, no se borra la entrada.
- **docs/TODO.md** — gaps y decisiones pendientes, con `[ ]` / `[x]`. Al cerrarse, se escribe qué se
  hizo **en vez** de lo propuesto si difirió — ahí está el aprendizaje real.
- **N1 memoria local** — todo lo que es de esta máquina o de este momento. ❌ NEVER enlazar memoria
  local desde un archivo versionado: quien clona el repo hereda un puntero muerto. Si el contenido
  hace falta para entender el doc, es señal de que **debía graduar** a N2.
- **N2 doc temático** — va en el doc que ya cubre el tema, no en un archivo nuevo. Si el doc tiene
  gemelo en `doc-es/`, se actualizan los dos en el mismo commit (§6.1). ❌ NEVER crear un gemelo nuevo
  "por completitud".
- **N3 `docs/DESIGN-<tema>.md`** — el ADR de este repo. Solo decisiones **estructurales y aceptadas**
  (precedentes: `DESIGN-retention-bridge.md`, `DESIGN-retention-resolution-api.md`,
  `DESIGN-native-object-transports.md`). Un DESIGN aceptado es registro histórico: ❌ NEVER
  reescribirlo con un aprendizaje nuevo — el aprendizaje nuevo es una nota nueva que lo enlaza. Solo
  se toca para corregir una errata o para marcarlo superado con puntero al sucesor.
- **llms.txt** — cruce obligatorio si cambia el contrato del agente. ❌ NEVER documentar ahí un
  miembro privado, aunque sea alcanzable con un cast.

## Invariantes del repo

- ❌ NEVER guardar todo: la regla de maduración existe porque un doc que nadie lee cuesta más que la
  ausencia del doc.
- ❌ NEVER un gotcha en memoria local cuando aplica a cualquiera que clone el repo → es N2.
- ❌ NEVER un ADR/DESIGN nuevo para algo que todavía se está discutiendo → es N1 o una fila de
  `docs/TODO.md`.
- ❌ NEVER escribir un aprendizaje sin la razón: el "por qué" es lo que evita que se revierta.
- ❌ NEVER duplicar entre niveles. Un hecho vive en un lugar y los demás lo referencian.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] aprendizaje formulado en una frase, con su "por qué"
- [ ] nivel elegido y justificado en una línea
- [ ] escrito en el estilo del archivo destino
- [ ] gemelo doc-es/ actualizado si el doc lo tenía
- [ ] cruce con llms.txt evaluado (aplicado o descartado explícitamente)
- [ ] sin duplicados entre niveles
- [ ] si no había nada que persistir: declarado explícito
```
