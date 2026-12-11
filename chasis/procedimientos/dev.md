<!-- chasis-kit v39 · PROCEDIMIENTO neutro: lo sigue cualquier IA leyéndolo. La skill /x-dev de
     Claude es su adaptador: frontmatter + puntero acá. El cuerpo vive sólo en este archivo. -->
# dev — implementar con pre-flight y gate real

Argumento: la ficha, el módulo o la feature.

## Cuándo usar / Cuándo NO
- ✅ Al implementar una ficha o feature con alcance definido.
- ❌ NO para spikes o sugerencias que declaran que no implementan: su entregable es documental.
- ❌ NO arranca sin ficha o alcance escrito: «hacé que ande» no es un alcance. Y **no se toca
  código sin documentación respaldatoria**: la ficha (y, si el repo usa Jira u otra fuente externa,
  el ticket alineado) va antes que el código, siempre.

## Pre-flight (checklist bloqueante)
- [ ] Leer `chasis/perfil.md` §P2 (gates), §P3 (fuente de estado), §P8 (zonas), §P9
  (invariantes del repo) y §P10 (qué puedo ejecutar). Lo que rige por supuesto se dice en la
  primera línea de la salida. Sin fuente de estado: frenar y pedir el alcance escrito.
- [ ] Leer la ficha completa en la fuente de estado: Steps, criterios, archivos clave.
- [ ] Ubicar la zona afectada (P8) **leyendo el código**, no suponiendo: la forma se lee en los
  archivos vecinos.
- [ ] Si la ficha es un BUG: el test en rojo va PRIMERO, por su causa real, antes de tocar el fix
  (procedimiento Proof-of-Bug: `.claude/proof-of-bug.md` si está instalado; si no, el criterio es
  el mismo: un bug tiene impacto observable y un camino de falla reproducible).
- [ ] Verificar el estado del árbol (`git status`, rama correcta, P5) antes de afirmar nada sobre él.

## Pasos
1. Test en rojo (si es bug) o spec del comportamiento nuevo.
2. Implementación mínima que respeta las invariantes genéricas de la regla y las del repo (P9).
   Ante conflicto entre la ficha y una invariante, se FRENA y se reporta; no se improvisa una
   excepción.
3. Gate completo: los comandos de P2, en orden, y el gate contra **lo que se despliega**. Si un
   gate no puede correr (falta infra), decirlo explícito: no fingir verde. Lo que P10 no permite
   ejecutar queda como «prepara, una persona aplica».
4. Revisar los specs viejos tocados: ninguno puede quedar en verde mintiendo sobre el
   comportamiento real.
5. Commit con test + fix juntos, en verde. Nunca un rojo suelto al tronco. Sin push salvo que P5
   lo permita y la persona lo pida.
6. Cierre: ficha movida a su estado terminal + procedimiento `learn` (o «nada que persistir»).
   **Salvo revisión obligatoria:** si el perfil (P9) o la ficha la marcan como de revisión
   obligatoria, `dev` no la cierra: queda en curso con «falta revisión» y la salida termina
   pidiendo el procedimiento `review` (en Claude, `/x-review <ficha>`), que es quien la pasa a su
   estado terminal. Cerrarla acá saltea el control de lo caro sin que nadie lo vea.

## Invariantes (❌ NEVER / ✅ ALWAYS)
- Las genéricas de la regla siempre cargada y las del repo (P9), sin re-explicarlas acá.
- ❌ NEVER declarar «listo» sin que el gate haya corrido. ✅ ALWAYS el gate es la prueba.

## Primera línea de la salida (forma fija)
`Tomé: <ficha> · zona <P8> · gates <P2 o «sin gate declarado»> · supuestos vigentes: <…>`
o `Frené: <por qué, en una línea>` (sin ficha, sin alcance, conflicto con una invariante).

## Gate de salida (obligatorio)
El de la regla siempre cargada, copiado entero y pegado lleno, más lo específico de la tarea.

## Si la herramienta no puede
- Sin skills: «leé `chasis/procedimientos/dev.md` y seguilo para <ficha>».
- Sin poder ejecutar los gates (sin `node`, sin permisos): se dice en la primera línea y en el gate
  de salida; el `pre-commit` y el CI son la red que no depende de la IA.
- Sin hook de fin de sesión (M5): el gate de salida ya pide `learn`; se cumple a mano.
