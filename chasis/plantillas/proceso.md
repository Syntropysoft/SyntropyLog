<!-- chasis-kit v30 · PLANTILLA de un proceso del espacio de trabajo. Al instanciar, borrá ESTE comentario y
     dejá el de abajo: es la marca por la que `docs-linkcheck` E verifica que las siete secciones sigan.
     Huecos de INSTALACIÓN `{{…}}`: los rellena quien escribe la primera corrida. -->
<!-- chasis: proceso -->
# {{NOMBRE}}

> **Generalizar es repetir, no diseñar.** La primera corrida se escribe concreta, como pasó. En la segunda,
> lo que cambió entre las dos pasa a *Entradas* y los pasos se parametrizan; lo que no cambió es el
> proceso. Un procedimiento genérico escrito el día uno es un molde relleno con el ejemplo.

## Propósito y disparador

Para qué se corre y qué lo dispara: una fecha, un pedido, una incidencia.

## Entradas

Lo que varía entre corridas, con nombre: el cliente, la versión, el archivo.

## Pasos

Numerados. Cada uno dice **quién lo hace** (el agente dentro de su lista blanca P10, o una persona) y el
comando o la acción exacta. Lo que el agente no puede ejecutar queda como «prepara, una persona aplica».

1. …

## Verificación

El comando o la evidencia citada (P2) que dice que salió bien. Sin esto, la corrida no se cierra.

## Salidas

Lo que queda y dónde.

## Modos de falla

Cada uno con fecha y qué paso lo detecta ahora. La regla del kit: un paso nuevo nace de una falla real.

| Fecha | Qué falló | Qué paso lo detecta hoy |
| :--- | :--- | :--- |

## Historial de corridas

| Fecha | Quién | Resultado | Qué cambió en el proceso a raíz de esta corrida |
| :--- | :--- | :--- | :--- |
| {{FECHA}} | {{QUIEN}} | primera corrida, escrita concreta | — |
