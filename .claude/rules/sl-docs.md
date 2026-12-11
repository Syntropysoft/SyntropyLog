---
paths:
  - "docs/**"
  - "doc-es/**"
  - "llms.txt"
  - "README.md"
  - "CHANGELOG.md"
  - "KNOWN-ISSUES.md"
---
# Zona documentación — `docs/`, `doc-es/`, `llms.txt`, README, CHANGELOG

Regla de zona escrita a mano (P8 del perfil). El índice de la bóveda es `docs/INDEX.md`; todo documento
nuevo lleva su línea ahí. Migrada de las reglas `sl-*` (`chasis/legado/2026-12-11/rules/`).

## Audiencias

`README.md` es el pitch para quien evalúa la librería (se publica en npm); `llms.txt` es el contrato para el
agente que genera código contra ella; `docs/` es la referencia. Un hecho de comportamiento se verifica
contra `src/` antes de escribirse.

## Gemelos en `doc-es/`

`docs/` es el canon en inglés; `doc-es/` tiene gemelos sólo de algunos documentos.

- ✅ ALWAYS si el doc tocado tiene gemelo, los dos cambian en el mismo commit, o se declara que el gemelo
  queda pendiente.
- ❌ NEVER crear un gemelo nuevo «por completitud»: uno que nadie mantiene diverge y miente.

## `llms.txt` es un contrato, no un resumen

Se publica en el paquete (`files` de `package.json`) y está sujeto a las mismas reglas que el `.d.ts`.

- ✅ ALWAYS todo cambio de superficie pública, default o forma de entry se refleja en `llms.txt` en el mismo
  commit que lo introduce.
- ❌ NEVER documentar ahí un campo o método privado, aunque se alcance con un cast: el agente copia lo que
  lee. Si la única forma es un `as any`, el bug es la API faltante.
- ✅ ALWAYS cada dato (default, enum, firma) se ancla a una línea de `src/`; si no se puede, no entra.

## Dónde va lo aprendido (lo que `x-learn` decide en este repo)

- Bug de código con repro → `KNOWN-ISSUES.md`; gap de diseño → `docs/TODO.md`.
- Trampa técnica que una sesión futura debe conocer → el doc temático de `docs/` (`masking.md`,
  `transports.md`, `native-addon.md`, `context.md`…), y su gemelo si lo tiene.
- Decisión estructural **aceptada** → `docs/DESIGN-<tema>.md`, barrera muy alta; uno aceptado no se
  reescribe: lo nuevo es otra nota que lo enlaza.
- Si cambia lo que un agente consumidor debe saber para escribir código correcto → también `llms.txt`.
- Una hipótesis sobre algo externo → su fila en `docs/UNKNOWNS.md`, en el mismo commit.
