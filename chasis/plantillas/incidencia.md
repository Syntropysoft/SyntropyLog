<!-- chasis-kit v30 · PLANTILLA de una incidencia: algo que falló en producción, en una publicación o en una
     corrida. Huecos de INSTALACIÓN `{{…}}`. Al instanciar, borrá este comentario. -->
# {{ID}} · <qué falló, en una línea>

- **Fecha:** {{FECHA}} · **Detectó:** {{QUIEN}} · **Impacto:** quién lo sufrió y cuánto tiempo

## Línea de tiempo

Hora · qué pasó · quién lo vio. Los hechos primero; la causa, después.

## Causa raíz

La causa real, no el síntoma. Si fue un gate que dio verde mintiendo, decirlo así.

## Qué lo detecta ahora

El cambio concreto: un modo de falla nuevo en el proceso de `{{PROCESOS}}/`, un spec en rojo, un gate. Una
incidencia sin detector nuevo se repite.

## Acciones

Cada una como ficha, con su ID; acá sólo el enlace y el estado.
