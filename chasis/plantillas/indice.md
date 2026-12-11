<!-- chasis-kit v30 · PLANTILLA del índice de la bóveda. Los `{{…}}` son huecos de INSTALACIÓN: los rellena
     `setup.md` con los nombres que el repo ya usa (P13); ningún nombre viene hardcodeado. Al instanciar,
     BORRÁ este comentario entero: el documento pasa a ser del repo y no se re-sincroniza con el kit.
     Lo de «cualquier uso» queda siempre; el bloque del esquema de referencia sólo si P12 lo dice. -->
# Documentación de `{{REPO}}`

Todo documento de la bóveda se enlaza desde acá o desde el índice de su carpeta: lo que nadie enlaza
envejece hasta describir un sistema que no existe, y `scripts/docs-linkcheck.mjs` lo marca como
huérfano. El esquema sale de `chasis/perfil.md` (P7 y P12); los nombres, de P13.

## Cualquier uso

- [Procesos]({{PROCESOS}}/README.md) — el proceso documentado es el artefacto central: cómo se hace
  cada cosa que se repite, con quién hace cada paso y qué lo verifica. La primera corrida se escribe
  concreta; la segunda la generaliza.

## Mantener aplicaciones (esquema de referencia)

- [Fichas]({{FICHAS}}) — el trabajo pendiente y en curso: una ficha por tarea, con su tipo, estado y
  criterio de hecho. Es la fuente de estado (P3) si el perfil no declara otra.
- [Decisiones]({{DECISIONES}}/README.md) — sólo decisiones **cerradas**; una por archivo, inmutable.
- [Gotchas]({{GOTCHAS}}) — trampas técnicas estables que hay que conocer, con fecha y qué las detecta hoy.
- [Incógnitas]({{INCOGNITAS}}) — lo que no se sabe, con dueño y fecha; nada se afirma sin procedencia.
- [Incidencias]({{INCIDENCIAS}}/README.md) — lo que falló en producción o en una corrida, y qué cambió.

## Cómo se usa

- Algo que **hacer** → ficha. Algo que **saber** → gotcha (si puede cambiar, va a una ficha o a la memoria
  del agente). Algo **decidido y cerrado** → decisión, y es lo que menos se escribe.
- Los identificadores se asignan a mano y nada los deduplica solo: numerá global o calificá por documento,
  y nunca mantengas un «próximo ID disponible» escrito (deriva en silencio; `CONTRATO-CHECKER.md` del kit).
