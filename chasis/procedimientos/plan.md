<!-- chasis-kit v24 · PROCEDIMIENTO neutro: lo sigue cualquier IA leyéndolo («leé este archivo y
     seguilo»). La skill /x-plan de Claude es su adaptador: frontmatter + puntero acá. El cuerpo vive
     sólo en este archivo; cambios acá suben vN y VERSION. -->
# plan — ficha del backlog → prompt de sesión

No genera contenido nuevo: **transcribe** el protocolo ya acordado sobre los datos reales de una
ficha, para que abrir una sesión en frío no dependa de que la persona recuerde el molde.
Argumento: el ID de la ficha o el nombre de la tarea.

## Cuándo usar / Cuándo NO
- ✅ Al arrancar una sesión sobre una tarea existente y necesitar el prompt de apertura armado.
- ❌ NO inventa Steps ni criterios que la ficha no tiene: si está incompleta, el prompt sale
  incompleto y se lo advierte.
- ❌ NO ejecuta nada del prompt generado: no abre rama, no corre tests, no toca el backlog.

## Pre-flight (checklist bloqueante)
- [ ] Leer `chasis/perfil.md` §P3 (fuente de estado) y §P4 (marca de bloqueo). Si una rige por
  supuesto, decirlo en la primera línea de la salida; sin fuente de estado, **frenar**: no hay
  dónde buscar la ficha, y se pide el alcance escrito en el prompt.
- [ ] **Normalizar el argumento ANTES de rechazarlo**: un ID a medias se completa y se busca en
  TODAS las series y convenciones del repo (P13). Una sola coincidencia → resolver y **declarar
  cuál se tomó**; cero o varias → recién ahí pedir el ID completo. ❌ NEVER elegir por criterio
  propio ante ambigüedad real.
- [ ] La ficha está en la fuente de estado. Si no está, decirlo y detenerse, sin degradar en
  silencio a otro doc (si está cerrada en el archivo de terminadas, decirlo explícito).
- [ ] **Clasificar el TIPO de la ficha**: ¿implementa código, o es un spike o sugerencia que NO
  implementa? El tipo decide el molde: `task-prompt.md` o `task-prompt-spike.md` (en los
  templates del agente). El molde elegido existe; si falta, detenerse: no fabricar uno ad hoc.
- [ ] **¿La ficha espera a un TERCERO?** (la marca de P4) → NO generar el prompt en silencio:
  decir qué la bloquea, con el estado real si es verificable (o declarando que no lo es, nunca
  inventado), y **qué parte SÍ se puede trabajar igual**. ❌ NEVER generar como si estuviera libre;
  ❌ NEVER negarse si la persona igual lo pide.

## Pasos
1. Localizar el bloque de la ficha.
2. Extraer resumen («por qué», una o dos líneas), archivos clave y modelo o config declarado. Si
   falta un campo, se marca `SIN DECLARAR` y se advierte; nunca se completa a criterio propio.
3. Leer el molde del TIPO **tal cual está versionado** (no parafrasear de memoria).
4. Rellenar los huecos de ejecución `<<…>>` con los datos reales de la ficha.
5. Imprimir el prompt en un bloque de código, listo para copiar.

## Primera línea de la salida (forma fija)
`Tomé: <ficha resuelta> · tipo <bug|implementación|spike> · supuestos vigentes: <P3, P4 o ninguno>`
o `Frené: <por qué, en una línea>`.

## Gate de salida (obligatorio)
```
- [ ] ID normalizado: si vino a medias, se declaró qué se resolvió, o se pidió el completo
- [ ] bloqueo por tercero ADVERTIDO antes del prompt, con estado real o «no verificado»
- [ ] molde elegido por TIPO, leído del archivo versionado
- [ ] huecos con datos reales de la ficha, sin invención; faltantes marcados y advertidos
- [ ] prompt impreso en pantalla; nada ejecutado ni escrito en el repo
```

## Si la herramienta no puede
- Sin skills ni comandos con argumento: la persona pega «leé `chasis/procedimientos/plan.md` y
  seguilo para la ficha <ID>». Es el mismo procedimiento.
- Sin acceso a los templates del agente (herramienta que no instala `.claude/`): el molde es el
  mismo texto; pedirlo a la persona o leerlo del kit. Nunca inventar uno.
