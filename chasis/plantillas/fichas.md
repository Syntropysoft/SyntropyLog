<!-- chasis-kit v30 · PLANTILLA de las fichas (la fuente de estado P3 del esquema de referencia). Huecos de
     INSTALACIÓN `{{…}}`: los rellena `setup.md`. Al instanciar, borrá este comentario. -->
# Fichas de `{{REPO}}`

Una ficha por tarea. El procedimiento `plan` la convierte en el prompt de una sesión y el `dev` la cierra:
sin ficha en esta fuente, `plan` y `dev` frenan y piden el alcance escrito. La ficha dice **qué tipo** es
(código, o spike/sugerencia que no toca código: moldes distintos), si **espera a un tercero** (la marca de
bloqueo, P4) y la **config declarada** (modelo o esfuerzo), porque la elige el análisis que vio el
problema, no la sesión que implementa.

Identificadores: `{{ID}}` es el formato (P13). Se asignan a mano y nada los deduplica: antes de crear
una, buscá el ID. No mantengas acá un «próximo ID»: deriva en silencio.

## Estados

`pendiente` → `en curso` → `hecha` (con el gate pegado) · `bloqueada` (P4: por quién y hasta cuándo).

## Fichas

### {{ID}} · <título en una línea>

- **Tipo:** código | spike | sugerencia · **Estado:** pendiente · **Config:** <modelo/esfuerzo, o «la del repo»>
- **Problema:** qué falla o qué falta, con la evidencia (fecha, salida, incidencia).
- **Steps:** 1. … 2. … (lo que `dev` va a seguir; sin Steps, `plan` no inventa).
- **Archivos clave:** …
- **Hecha cuando:** el criterio verificable: qué gate, qué salida.
- **Proceso que sigue:** el de `{{PROCESOS}}/` si existe, o «ninguno todavía: la primera corrida lo escribe».
