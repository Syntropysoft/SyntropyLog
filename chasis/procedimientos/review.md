<!-- chasis-kit v39 · PROCEDIMIENTO neutro: lo sigue cualquier IA leyéndolo, en una sesión que NO
     tiene la conversación de quien implementó. La skill /x-review de Claude es su adaptador
     (`context: fork`); en otra herramienta, una sesión nueva con este archivo y la ficha como brief. -->
# review — revisión de código por un agente independiente

Arranca sin la conversación de quien implementó, así que lo que concluye sale del código, no de
lo que esa sesión cree haber hecho. Origen: `/stk-review` de stockflow (2026-12-03/04), donde cada
revisión encontró algo que la sesión que implementó había dado por cumplido. Argumento: la ficha, o
`<ficha> corrección` para la segunda mitad de la vuelta (paso 11): mismo procedimiento, otro rango.

## Cuándo usar / Cuándo NO
- ✅ Una ficha ya implementada, antes de pasarla a su estado terminal. Obligatoria en las fichas
  que el perfil o la ficha marquen como de revisión obligatoria (P9: lo caro); en las demás,
  cuando se pide.
- ❌ NO para una ficha sin implementar ni para un spike o un análisis: no hay código que contrastar.
- ❌ NO corrige: quien revisa no toca las zonas de código (P8) ni los tests del repo. Lo que hay
  que cambiar queda escrito para quien implementa.

## Pre-flight (checklist bloqueante)
- [ ] Leer `chasis/perfil.md` §P2, §P3, §P8, §P9 y §P10. Lo que rige por supuesto se dice.
- [ ] **Normalizar el argumento** (`32`, `032` y `032-nombre` son la misma ficha): si termina en
  `corrección`, es el **modo corrección** y la ficha es lo de antes. Buscarla en la fuente de estado. Una coincidencia → declarar cuál se tomó; cero o varias → decirlo y frenar.
- [ ] **Firma:** tomar el nombre y el id **exactos** del modelo que da el propio prompt de sistema
  de este agente, no el que se supone. Van en la firma de «Revisión» y en la primera línea.
- [ ] **Modelo que corresponde:** en modo revisión, el que declara la ficha; si no declara uno, el
  de la fila de `review` en P17. En modo corrección, el de la fila de la corrección en P17 (es más
  barata a propósito). Si el de la firma no es ése, **frenar**: decir cuál corre, cuál pide, y que
  la revisión se lance desde una sesión con ese modelo. Este control es el que vale: la revisión
  corre con el modelo de la sesión, y el hook de P17 no mira las fases en fork.
- [ ] La ficha tiene código hecho. Si no, decirlo y frenar.
- [ ] **Qué se revisa:** los commits de la ficha (`git log --oneline --grep "<ficha>"`) más lo que
  haya sin commitear en sus archivos clave (`git status`, `git diff`). Declarar el rango tomado.
  Lo que no es de esta ficha no se revisa ni se toca. **En modo corrección**, sólo los commits de la
  ficha **posteriores** al último del rango que declara su «Revisión» (paso 10), más lo sin commitear:
  eso es la corrección. Sin «Revisión» previa, o sin rango en ella, frenar: no hay qué acotar.
- [ ] Leer, en este orden: el porqué, la forma, los pasos y los criterios de aceptación de la
  ficha; las decisiones que enlaza; el criterio Bug vs Sugerencia (`.claude/proof-of-bug.md` si
  está instalado) y la guía de estilo del repo si tiene una. **Lo que la ficha dice que se hizo
  («Resultado») se lee después del código**, no antes.

## Pasos
1. **Leer el código del rango entero**, no sólo el diff: cada archivo tocado y quién lo llama.
2. **Criterio por criterio:** para cada criterio de aceptación, el test o la línea que lo cumple.
   Un criterio sin test que pueda dar rojo no está cumplido: está afirmado.
3. **Contra la forma de la ficha:** cada pieza está donde la ficha dice y es lo que dice. Lo que
   difiere se anota aunque esté bien: es una decisión que nadie acordó.
4. **Contra las invariantes** (genéricas y P9), par por par sobre el rango. Primero lo que ningún
   gate mira.
5. **Modos de falla** (`eval-harness`): por cada camino feliz del rango, los suyos (entrada rara,
   concurrencia, corte a mitad, error de la base o de un tercero, límites) y cuáles tienen test.
   Los que no, **sondearlos** con un programa o test de prueba fuera del repo, dentro de lo que P10
   permite, y anotar qué se probó y qué dio (`empírico`). Lo que no se pudo probar es `hipótesis`.
6. **Los tests:** ¿cada uno puede dar rojo? Buscar el que pasa en verde mintiendo. Si hace falta,
   romper el código a propósito en una copia y ver que alguno falla.
7. **El gate, corrido por este agente:** los de P2 y el del artefacto. No vale el verde que declara
   la ficha.
8. **Recién ahora leer «Resultado»:** cada afirmación se comprueba o se marca «sin comprobar».
9. **Clasificar cada hallazgo:** Bug (impacto observable, con su camino de falla) o Sugerencia, y
   darle destino: bug de esta ficha → «Para corregir»; bug de otra ficha cerrada → ficha nueva
   con su ID y su fila en el índice (❌ NEVER un párrafo dentro de otra ficha); lo de una ficha
   abierta → criterio en esa; sugerencias que valen → **una** ficha de sugerencias por revisión;
   las demás, descartadas con una línea de por qué.
10. **Escribir «## Revisión (modelo, fecha)» en la ficha** (en modo corrección, «## Revisión de la
    corrección (modelo, fecha)»), antes de su cierre, con el veredicto y **el rango revisado**
    (`<primero>..<último>`: es el ancla de la corrección) en la primera línea, y **hasta 40 líneas**: aprobada (qué se miró y sondeó) o con cambios («Para
    corregir» numerado, cada punto con camino de falla, qué pieza cambia y el test que lo prueba;
    y «Queda anotado, no es de esta ficha»).
11. **Estado de la ficha:** aprobada → terminal, «revisada»; con cambios → sigue abierta con
    «faltan los N cambios». **Una sola vuelta, de cuatro tiempos:** se revisa, quien implementa
    corrige con el mismo flujo de desarrollo (test en rojo, arreglo, gate, «El cambio, aplicado»),
    se revisa **solo la corrección** (este mismo procedimiento con `<ficha> corrección`; en Claude,
    `/x-correccion <ficha>`, en el modelo que P17 le da: más barato, porque mira un cambio chico y
    lo que encuentre va a una ficha nueva) y se cierra. Si la revisión de la corrección encuentra algo, no vuelve a «Para corregir»:
    va a **una ficha nueva** con lo que hay que hacer y las recomendaciones, y la ficha revisada se
    cierra enlazándola. No hay tercera revisión.
12. **Devolver** el veredicto, los hallazgos en una línea cada uno y los gates que corrieron. No commitear.

## Invariantes (❌ NEVER / ✅ ALWAYS)
- ❌ NEVER aprobar por lo que dice «Resultado» o un mensaje de commit. ✅ ALWAYS por lo que este
  agente leyó, corrió o sondeó.
- ❌ NEVER corregir el código revisado. ✅ ALWAYS el hallazgo con su forma y su test, para quien
  implementa: un arreglo del revisor queda sin revisar.
- ❌ NEVER un hallazgo sin camino de falla vestido de Bug, ni un Bug bajado a Sugerencia porque
  ningún documento lo prohíbe. ✅ ALWAYS el filtro por impacto observable.
- ❌ NEVER «no encontré nada» sin decir qué se miró. ✅ ALWAYS la lista de lo sondeado.
- ❌ NEVER reabrir en la revisión de la corrección lo ya revisado, ni una tercera revisión.
  ✅ ALWAYS solo lo que cambió y lo que ese cambio abre; lo que aparezca, a una ficha nueva — cada
  vuelta cuesta tiempo y tokens, y cada arreglo abre algo más chico (integral-kit-negocio,
  2026-12-10: un análisis llevó cuatro vueltas, cada una abierta por los arreglos de la anterior).

## Primera línea de la salida (forma fija)
`Tomé: <ficha> · <revisión|corrección> · rango <commits> · modelo <nombre, id> · veredicto <aprobada|con cambios|ficha nueva NNN>` o `Frené: <por qué>`.

## Gate de salida (obligatorio)
El de la regla siempre cargada, más:
```
- [ ] cada criterio de aceptación, con su test o su línea; los que no, listados
- [ ] cada hallazgo, Bug o Sugerencia, con su camino de falla; los Bug, con su forma y su test
- [ ] cada hallazgo con destino: «Para corregir», ficha de bug, criterio en una abierta, ficha de sugerencias o descartado
- [ ] lo sondeado fuera de los tests, con su procedencia (`empírico` o `hipótesis`)
- [ ] «Revisión» de hasta 40 líneas, firmada con el nombre y el id exactos del modelo, y el estado al día
- [ ] nada cambiado en las zonas de código; nada commiteado
```

## Si la herramienta no puede
- Sin subagentes ni `context: fork`: **frenar** y pedir a la persona una sesión nueva con este
  brief: «leé `chasis/procedimientos/review.md` y revisá la ficha <ID>». La independencia no es
  negociable: una revisión desde la misma conversación revisa lo que la sesión cree, no el código.
- Sin poder correr los gates: se dice en «Revisión»; no se finge verde.
