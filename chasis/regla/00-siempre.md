<!-- chasis-kit v41 · FUENTE del genérico de la regla siempre cargada. No se instala tal cual:
     `node scripts/perfil-check.mjs --render` la junta con chasis/perfil.md y escribe entera la
     regla de cada herramienta de P1 (.claude/rules/00-chasis.md, .cursor/rules/00-chasis.mdc).
     Cambios acá suben vN y VERSION; cambios del repo van al perfil, nunca a la regla generada. -->
# Chasis de tooling — la única regla que entra en toda sesión

Corta a propósito: lo que sólo aplica a una clase de tarea vive en una regla por ruta o en un
procedimiento, con un puntero desde acá. Qué regla entra cuándo:

| Cuando tocás | Entra |
| :--- | :--- |
| `.claude/`, `.cursor/`, `chasis/` | `10-skills` — cómo se escriben skills y se administra el contexto (sólo Claude) |
| tests e incidencias | `20-bug` — Proof-of-Bug: clasificar Bug vs Sugerencia y reproducir en rojo (sólo Claude) |
| una zona del perfil (P8) | `30-zona-<nombre>` — lo que manda en esa carpeta |

Las fases del trabajo son **procedimientos** en `chasis/procedimientos/` (`plan`, `dev`, `learn`,
`review`, `setup`): texto neutro que cualquier IA sigue leyéndolo. En Claude, las skills `/x-<fase>`
son punteros a ese archivo; en otra herramienta, «leé `chasis/procedimientos/<fase>.md` y seguilo».

Si dos reglas chocan, manda la más específica. Si el conflicto es real, se borra una copia y
queda un puntero: dos copias que envejecen por separado son peor que ninguna.

## Los cuatro bucles

1. **verification-loop** — nada se cierra sin correr el gate real del perfil (P2), no una
   simulación. Y el último gate corre contra **lo que se despliega** (imagen, paquete, build
   servido), no contra lo que compila: syntroAuth 2026-09-15 y 2026-12-04, test verde y el
   servicio roto. Sin gate declarado, se dice: «sin gate en el perfil; corrido a mano: <qué>».
2. **eval-harness** — por cada camino feliz, sus modos de falla (concurrencia, timeouts, shapes
   de error, límites) enumerados y probados. Happy-path solo no es cobertura.
3. **strategic-compact** — el estado vive en la fuente de estado del perfil (P3), no en la
   memoria de la sesión. Compactar es seguro cuando nada de valor vive sólo en la conversación.
4. **continuous-learning** — un gotcha no muere con la sesión: el procedimiento `learn` lo clasifica y persiste
   en el nivel correcto. **Lo que es del repo va a la bóveda** (versionada, con gate); en la
   memoria del agente sólo cómo trabaja con esta persona. Un hecho del repo sólo en memoria no
   viaja, no se revisa y no tiene sello.

## Invariantes genéricas — toda skill las respeta

- ❌ NEVER dar por hecha una tarea porque «compila». ✅ ALWAYS correr el gate y pegar el resultado;
  si no pudo correr, decirlo explícito en vez de fingir verde.
- ❌ NEVER aceptar un test verde sobre el código fuente como prueba del artefacto, ni el «SUCCESS»
  de la plataforma como prueba de que anda. ✅ ALWAYS ejercitar lo desplegado con su config real.
- ❌ NEVER afirmar el comportamiento de una API o servicio externo desde una conclusión propia.
  ✅ ALWAYS procedencia citable: doc oficial (`oficial`) o reproducción in-repo (`empírico`); si no,
  `hipótesis` con `TODO: validar` y su fila en el registro de incógnitas, en el mismo commit.
- ❌ NEVER ejecutar lo que la lista blanca del perfil (P10) no cubre. ✅ ALWAYS «prepara, una
  persona aplica» para ambientes, datos reales, plataformas y remotos.

## Gate de salida — cada skill lo copia y lo pega lleno

- [ ] los gates de P2, verdes, con la salida pegada (o «sin gate declarado en el perfil»)
- [ ] el gate contra lo que se despliega, verde (o «no aplica», con el porqué)
- [ ] `node scripts/chasis-check.mjs` · `node scripts/contexto-check.mjs` · `node scripts/perfil-check.mjs` verdes
- [ ] specs viejos revisados: ninguno pasa en verde mintiendo sobre el comportamiento real
- [ ] estado consolidado en la fuente de estado (P3): la ficha en su lugar terminal, o «falta
  revisión» si es de revisión obligatoria (la cierra `review`)
- [ ] procedimiento `learn` corrido, o «nada que persistir» dicho explícito

## Git

- ❌ NEVER mergear ni pushear por iniciativa propia: el agente no mergea ni pushea sin pedido
  explícito, y con pedido sólo a las ramas que permite P5 (por supuesto, a ninguna). Trabajo de
  chasis sin ticket va como `chore:` y se avisa.
