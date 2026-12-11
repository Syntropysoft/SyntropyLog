<!-- chasis-kit v30 · PROCEDIMIENTO neutro: lo sigue cualquier IA leyéndolo. La skill /x-learn de
     Claude es su adaptador: frontmatter + puntero acá. El cuerpo vive sólo en este archivo. -->
# learn — persistir el aprendizaje en el nivel correcto

Encarna el bucle `continuous-learning`: un gotcha no trivial **no muere con la sesión**. Convierte
«aprendí algo» en un registro persistido en el nivel adecuado, sin sobre-documentar. Es el primer
procedimiento que se porta a un repo nuevo: sin él el chasis no crece con el repo.
Argumento (opcional): el hallazgo en una oración.

## Cuándo usar / Cuándo NO
- ✅ Al cerrar una tarea que dejó un aprendizaje no trivial: gotcha de dominio, regla recién
  descubierta, modo de falla del CI o del tooling, trampa de plataforma.
- ❌ NO para lo que el repo **ya registra** solo (estructura, git log, historial de fixes, docs
  vigentes). Si ya está, no se re-documenta.
- ❌ NO para lo que **sólo importa a esta conversación**. El recall vive entre sesiones.
- ❌ NO fuerza un ADR: casi nada califica para el nivel 3.

## Pre-flight (checklist bloqueante)
- [ ] Leer `chasis/perfil.md` §P3 (fuente de estado) y §P7 (esquema de docs: dónde van gotchas,
  decisiones, incógnitas). Lo que rige por supuesto se dice; sin bóveda declarada, lo del repo
  queda como ficha o se propone crear la bóveda mínima, nunca se guarda sólo en memoria.
- [ ] Formular el hallazgo en **una oración** con su impacto observable o su regla accionable. Si
  no se puede, no hay nada que persistir: detenerse y decirlo.
- [ ] Dedup: buscar el término en los destinos (docs del repo + índice de memoria). Si ya existe
  un nodo, **se actualiza ese**, no se crea un duplicado.

## Clasificación — decidir ANTES de escribir
Primer corte: **¿es accionable o es un saber?** Si hay algo que *hacer* (código a arreglar,
cobertura a sumar) → **ficha en la fuente de estado**, clasificada Bug o Sugerencia; NO va a
memoria. Si es un *saber*, elegir nivel por durabilidad:

| Nivel | Destino | Para qué | Editable |
| :---: | :--- | :--- | :--- |
| 1 | memoria del agente (de esta máquina) | **sólo cómo trabajo con esta persona**: preferencias, correcciones de forma, reglas aún en discusión | sí, libre |
| 2 | gotchas de la bóveda (P7) | trampa técnica estable que **hay** que conocer | sí |
| 3 | decisiones de la bóveda (P7) | SOLO decisiones **cerradas e inmutables** | ❌ nunca |

**Segundo corte, el que falla más:** ¿lo necesita otra persona u otra máquina? → **bóveda**
(versionada, con gate), nunca memoria. Un hecho del repo sólo en memoria no viaja, no se revisa y
no tiene sello. Heurística para el nivel: *¿puede cambiar la semana que viene?* → 1; *¿trampa
técnica estable?* → 2; *¿decisión tomada, discutida y cerrada?* → 3, y aun así proponer y
confirmar con la persona antes de escribirla.

## Procedencia — comportamiento de terceros
Un claim sobre una API o servicio externo NO se persiste como hecho sin procedencia citable:
`oficial` (doc o SDK: URL + fecha, o `símbolo@versión`) / `empírico` (reproducción propia in-repo)
/ `hipótesis` (etiquetada + `TODO: validar` **+ su fila en el registro de incógnitas de P7 en el
mismo commit**). La procedencia se guarda junto al hecho.

## Pasos
1. Formular. 2. Clasificar con los dos cortes y la tabla. 3. Dedup. 4. Escribir en el destino,
enlazado a sus nodos relacionados: nunca un nodo huérfano, y nunca un link desde un doc versionado
hacia la memoria de una máquina. 5. Reportar en una línea qué nivel se eligió y por qué, o «nada
que persistir», que es un resultado válido y mejor que un registro de más.

## Primera línea de la salida (forma fija)
`Tomé: <hallazgo en una oración> → nivel <1|2|3|ficha> porque <una línea>` o `Nada que persistir: <por qué>`.

## ¿Qué proceso seguiste?
El proceso documentado es el artefacto central de la bóveda (P7); la tarea fue una corrida de alguno.
Si existe en la carpeta de procesos, se agrega la fila al **Historial de corridas** y, si un paso cambió,
se cambia el paso (y si falló, el modo de falla con fecha). Si no existe, se escribe **concreto, como
pasó**, desde `chasis/plantillas/proceso.md`: la segunda corrida lo generaliza, no la primera. «Ninguno
aplica» también es una respuesta, dicha explícita. Un cierre sin proceso citado, creado o descartado es
rojo del ritual, igual que un gate que no corrió.

## Gate de salida (obligatorio)
```
- [ ] hallazgo en 1 oración (o reportado «nada que persistir»)
- [ ] proceso seguido: corrida agregada al historial, o escrito concreto, o «ninguno aplica»
- [ ] clasificado con justificación de 1 línea; accionable → ficha, no memoria; del repo → bóveda, no memoria
- [ ] dedup verificado; si existía, se actualizó el nodo
- [ ] escrito + enlazado; claim externo con tier de procedencia + cita
- [ ] ADR SOLO confirmado con la persona y con la decisión cerrada
```

## Si la herramienta no puede
- Sin memoria persistente propia: el nivel 1 no existe; lo que sea de la persona se le dice en la
  salida, y lo del repo va a la bóveda igual.
- Sin hook de fin de sesión que lo recuerde (M5): el gate de salida de `dev` lo pide; se cumple a mano.
