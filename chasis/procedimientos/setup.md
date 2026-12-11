<!-- chasis-kit v41 · PROCEDIMIENTO neutro y ÚNICA ENTRADA del chasis: «leé este archivo y seguilo»
     instala el chasis en un repo limpio o converge uno con chasis previo, y llega al mismo lugar. La
     skill /x-setup de Claude es su adaptador. Diseño del corte 1 §7 y anexo 2026-12-10. -->
# setup — instalar o converger el chasis con una instrucción

Criterio de aceptación (diseño §0): «le digo a la IA que instale este chasis y tiene que salir
solo funcionando»: un repo limpio, la sola instrucción, gates en verde, **uno visto en rojo**, y un
procedimiento corrido de punta a punta. Argumento: la ruta al kit (si no la tenés, pedila; el kit
es el repo `chasis-kit`, y lo que se copia está en su carpeta `copiar/`).

## Reglas de todo el procedimiento
- **Agregar, nunca borrar.** Lo que el repo ya tiene se respeta; lo del chasis previo que no se
  pueda mapear se mueve a `chasis/legado/<fecha>/`, no se elimina.
- **Preguntar de a una**, sólo lo que no se detectó, en este orden: P12, P13, P1, P10 y después el
  resto. «No sé» es válido y deja el supuesto. **Nunca elegir por la persona.** Detectar no es
  elegir: lo que el repo o la corrida muestran (P0, P5, la herramienta de P1) se anota como
  detectado y la persona lo confirma.
- **Toda respuesta con su fuente**: `detectado en <ruta>` (lo leíste del repo), `respondido por
  <quién>, <fecha>` (lo dijo la persona) o `supuesto conservador vigente`; sólo en P1, `detectado:
  setup corrió en <herramienta>`. Lo migrado de un chasis
  previo es `detectado en <ruta de la regla o skill vieja>`: es una propuesta, y la persona la
  confirma de a una.
- **Lo que no se vio dar rojo no está instalado.**
- **Idempotente:** correrlo dos veces da el mismo perfil, porque la segunda vez encuentra todo
  respondido y no pregunta nada.

## Pasos
0. **Sonda del `.gitignore` primero**, con rutas de ARCHIVO adentro de cada carpeta, no con la
   carpeta: `git check-ignore -v .claude/rules/00-chasis.md .cursor/rules/00-chasis.mdc
   chasis/perfil.md scripts/chasis-check.mjs .githooks/pre-commit`. Un patrón `.claude/` (sólo
   directorios) no matchea `.claude` mientras la carpeta no existe, y la sonda da limpio en falso
   (visto en el ensayo del 2026-12-10). Si git se va a tragar algo, se arregla antes de copiar
   (una excepción explícita en el `.gitignore`, con el porqué al lado). Es el paso que más
   instalaciones rompió.
1. **Detectar lo detectable** y anotarlo con `Fuente: detectado en <ruta>`: P0 del directorio; **P1
   de la herramienta que está corriendo este procedimiento** (`Fuente: detectado: setup corrió en
   <herramienta>`; el adaptador que te invocó es la que seguro está), y al preguntar P1 sólo se
   pregunta «¿además de <herramienta>, otra?». **Si P1 ya está respondida** (convergencia), no se
   toca ni se re-anota: la idempotencia manda y la detección es sólo para un perfil nuevo; P5
   de `git branch` y del remoto; P6 de `git config --local core.hooksPath` (el global de la máquina no cuenta: no viaja con el clon), `.husky/` o nada; P7 de un
   índice de docs existente; P8 de los directorios de primer nivel con código; P13 de los nombres
   de archivos y carpetas de la bóveda (prefijo-número, fechas, índice; si conviven dos
   convenciones, se pregunta). **P2 se lee del archivo de CI**, no se grepea: un grep devuelve
   `npm ci`, que no es un gate. Y cada gate detectado **se corre y se mira qué contó**: un `npm test`
   que termina con `pass 0` es un gate vacío, verde que no puede dar rojo (ensayo 2026-12-10:
   `node --test` no toma `*.spec.mjs` por defecto). Se anota en P2 como «gate vacío» y se avisa. Lo detectado para P13 se muestra al lado del esquema de referencia
   de P12: qué se adopta tal cual y qué se propone agregar, con el porqué.
2. **Si hay chasis previo** (una regla minada en `.claude/rules/` o `.cursor/rules/`, skills con
   prefijo propio): leerlos y proponer cada respuesta del perfil con su `Fuente: detectado en
   <ruta>`. **Propuesta, no hecho:** la persona confirma cada una. Lo que no se pudo mapear queda
   como Supuesto y se lista.
3. **Preguntar sólo lo que falta, de a una pregunta**, con las respuestas típicas y la invariante
   que cada una habilita (el texto de ayuda de cada pregunta está en la plantilla del perfil).
4. **Generar `chasis/perfil.md`** desde la plantilla del kit (`copiar/chasis/perfil.md`),
   mostrarlo entero, pedir la confirmación y escribir `Confirmado por: <quién>, <fecha>` y el
   nombre del repo en el título.
5. **Copiar selectivamente** desde `copiar/` del kit, según P1 (agregar, nunca borrar):
   - siempre: `chasis/` (perfil, `regla/`, `procedimientos/`), `scripts/*.mjs` (gates y specs),
     `.githooks/chasis-pre-commit`;
   - si P1 incluye Claude: `.claude/` (skills `x-*`, **`agents/`** (el agente `x-lector`, la fila
     «leer documentación» de P17), templates, `authoring-skills.md`,
     `proof-of-bug.md`, `contexto-agente.md`, **`hooks/` y `settings.json`**: los hooks `PreCompact` y
     `Stop` del chasis). Si el repo ya tiene un `.claude/settings.json`, se **fusiona** (se suman las
     entradas de `hooks`, no se pisa nada) y se muestra el resultado antes de escribir. Y se avisa:
     en una sesión interactiva Claude Code retiene los hooks de todo `settings.json` hasta que la
     persona acepta el diálogo de confianza de la carpeta; en `claude -p` corren sin preguntar
     (doc oficial de hooks, 2026-12-10). Lo verifica `scripts/claude-hooks.spec.mjs` si se copia;
     las skills minadas previas **y la regla minada** van a
     `chasis/legado/<fecha>/` antes del render: si la regla vieja queda al lado de la generada, son dos
     fuentes de verdad y `contexto-check` D lo marca (visto al converger syntroAuth en seco, 2026-12-10);
   - **bóveda:** si P7 no detectó una, se crea la mínima desde `chasis/plantillas/` **con los nombres
     de P13** (los `{{…}}` de cada plantilla son esos nombres; en un espacio sin convención, los del
     esquema de referencia: `INDICE.md`, `PROCESOS/`, `BACKLOG.md`, `DECISIONES/`, `GOTCHAS.md`,
     `INCOGNITAS.md`, `INCIDENCIAS/`). Siempre el índice y la carpeta de procesos; el resto del esquema
     según P12 (hoy sólo «mantener aplicaciones» trae plantillas; los otros usos nacen `experimental` y
     se escriben con su primera instalación real). Al instanciar se **borra la cabecera con la marca**
     (`proceso.md` conserva `<!-- chasis: proceso -->`): el documento es del repo desde ese momento. El
     README de cada carpeta enlaza lo que entra. Si P7 detectó una bóveda, no se crea nada: se muestra
     lo detectado al lado del esquema de referencia y se propone lo que falta, de a uno (P13). Después,
     `node scripts/docs-linkcheck.mjs` tiene que dar 0: un `{{` que quedó es rojo (D) y un proceso sin
     sus siete secciones también (E);
   - hooks según lo que P6 detectó: `core.hooksPath` → `.githooks/pre-commit` del kit; husky →
     injerto de una línea que invoque `chasis-pre-commit`; nada → se copia y se **avisa** que no
     están activos y cómo activarlos;
   - **render:** `node scripts/perfil-check.mjs --render` escribe las reglas de cada herramienta
     de P1 enteras. P1 nunca sale de setup como supuesto (paso 1), así que acá no hace falta
     `--para`. Nunca se edita una regla generada a mano.
   - **el inventario de P17, antes de los gates:** listar lo que el repo ya tiene y corre aparte
     (`git ls-files '.claude/agents/*.md' '.claude/skills/*/SKILL.md'`, y de las skills, las que
     llevan `context: fork`) y comparar con la tabla de P17 del perfil. Por cada uno sin fila,
     **proponer** su fila con el modelo y el esfuerzo que su frontmatter ya dice (o, si no dice
     modelo, preguntar cuál: hoy hereda el de la sesión que lo llama) y esperar la confirmación.
     Sin este paso, el primer `perfil-check` de un repo con agentes propios da rojo F y la
     persona no sabe por qué;
6. **Gates en verde, y uno visto en rojo:** `node scripts/chasis-check.mjs`, `contexto-check`,
   `perfil-check`, y si hay bóveda `docs-linkcheck` y `docs-ratchet`. Después, **inyectar una
   falla**: editar a mano una línea de la regla generada y ver a `perfil-check` dar rojo en D;
   re-renderizar y verlo volver a verde. Sin ese rojo, no está instalado.
7. **Ensayo en seco:** seguir `chasis/procedimientos/dev.md` sobre una tarea trivial (una línea
   en un doc) y ver que corre en modo conservador declarando qué supuestos rigen. Si la
   herramienta tiene skills, además: pedir «implementá <la tarea>» **sin nombrar la skill** y ver
   que `x-dev` se dispara sola. Lo que el agente no pudo hacer o saber es la lista de preguntas que
   faltan responder, y se imprime al final.

## Primera línea de la salida (forma fija)
`Tomé: instalación|convergencia de <repo> · herramientas <P1> · preguntas respondidas <n>/<total del catálogo>` o `Frené: <por qué>`.

## Gate de salida (obligatorio)
```
- [ ] .gitignore sondeado antes de copiar; excepciones escritas con porqué
- [ ] perfil generado, mostrado entero y confirmado por la persona, con fuente en cada respuesta
- [ ] copiado según P1, sin borrar nada; legado movido con fecha; hooks según P6, o avisado
- [ ] reglas renderizadas, no editadas a mano
- [ ] bóveda: índice y procesos existen (creados con los nombres de P13, o detectados); linkcheck 0
- [ ] gates en verde Y uno visto en rojo (perfil-check D) y de vuelta en verde
- [ ] ensayo en seco de dev.md corrido; en Claude, x-dev disparó sin nombrarla
- [ ] lista de preguntas que rigen por supuesto, impresa al final
```

## Si la herramienta no puede
- Sin skills: este archivo **es** la entrada. «Leé `chasis/procedimientos/setup.md` y seguilo con el
  kit en <ruta>» alcanza.
- Sin poder correr `node`: se copia igual y se dice que los gates no se verificaron; la persona los
  corre. No se marca instalado.
- Sin poder preguntar (modo no interactivo): todo queda como Supuesto y se imprime la lista; el
  chasis funciona el día uno así, y se vuelve específico cuando alguien responda.
