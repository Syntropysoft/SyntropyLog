---
paths:
  - "src/**"
  - "syntropylog-native/**"
  - "tests/**"
  - "test_integration/**"
---
# Zona código — `src/`, `syntropylog-native/`, `tests/`, `test_integration/`

Regla de zona escrita a mano (P8 del perfil): lo que manda al tocar código de SyntropyLog, además de las
invariantes del repo (P9) que ya trae la regla siempre cargada. Migrada de las reglas `sl-*`
(`chasis/legado/2026-12-11/rules/`).

## Alcance: dónde termina el trabajo de la librería

Calcula la fecha, la estampa, la entrega. **No barre, no archiva, no borra, y no verifica que alguien lo
haya hecho.** La retención se hace cumplir por contenedor y sólo la capa de storage puede actuar ahí
(`docs/compliance.md` § *Where this framework's job ends*).

- ❌ NEVER justificar un cambio razonando desde consecuencias río abajo («sin fecha el barrido no los
  encuentra»): lleva a validar, avisar y romper cosas que no son nuestras. ✅ ALWAYS la pregunta: *¿estamos
  calculando bien lo que nos toca?*
- ❌ NEVER emitir `retention` como objeto: un campo polimórfico es conflicto de mapping en ingest.
  ✅ ALWAYS `retention` = nombre de clase (string); las reglas van a `retentionRules` (opt-in).
- ❌ NEVER adivinar una fecha para una columna de compliance. ✅ ALWAYS `null` cuando la política no declara
  `years` entero positivo: terminar la ventana antes es el fallo que castiga un auditor.

## Tipos y superficie

- ❌ NEVER definir o redefinir un tipo compartido en `src/types.ts`. ✅ ALWAYS canónico en
  `src/internal-types.ts`; `types.ts` sólo re-exporta (`docs/type-ownership.md`).
- `tests/public-api-surface.test.ts` verifica los exports parseando el AST; su snapshot es la decisión semver.

## El fail-path es el producto

«Logging never throws» es la promesa vendida (README, `docs/stability.md`). Al tocar el pipeline, las
entradas adversariales obligatorias: referencia circular, profundidad > `maxDepth` (10), string >
`maxStringLength` (300), transport cuyo `log()` lanza, `DurableExecutor` que rechaza hasta agotar
`maxRetries`, addon nativo ausente o que falla al cargar, patrón de masking con cuantificador anidado
(ReDoS), `years` no entero / cero / negativo, `Date` inválida, política no registrada, `init()` malformado.

- ✅ ALWAYS verificar que el fallo salga por hook (`onLogFailure` / `onTransportError` / `onStepError` /
  `onSerializationFallback`) y por contador de `getStats()`.
- ❌ NEVER confiar en un timeout de regex: `masking.regexTimeoutMs` es inerte (V8 no interrumpe una regex
  en curso). ✅ ALWAYS la guarda estática anti-ReDoS en `init()` (`src/masking/regexSafety.ts`).
- Paridad: el patrón está en `tests/masking/maskSpec.parity.test.ts` y
  `tests/serialization/SerializationManager.dualNative.test.ts`.

## Qué es un Bug acá (el filtro de `.claude/proof-of-bug.md`, con los impactos de esta librería)

Excepción que escapa al caller, PII sin enmascarar en un transport no exento, divergencia de salida entre
el motor nativo y el JS, pérdida silenciosa de entries, `retention` con el tipo equivocado, fecha de
compliance incorrecta, superficie pública rota sin major, cuelgue o consumo ilimitado. Una condición de
carrera se prueba con integración real, no con un unit naive que da verde y esconde el bug.

## Verificar, no suponer

- `pnpm run build` es `tsc` + rollup: un build verde no prueba comportamiento, y `dist/` puede quedar stale.
- El hook de husky sólo corre si `git config core.hooksPath` devuelve la carpeta _ de husky (dentro de
  `.husky/`); si no, `pnpm run prepare`
  (`prepare` no corre con `--ignore-scripts`: 2026-08-22, un clon sin hook commiteó en silencio).
- Si el gate no corrió completo (toolchain Rust ausente, addon sin compilar), se dice qué faltó.

## Estilo de comentarios

El código explica el **cómo**; un comentario existe para lo único que el código no puede decir de sí mismo.

- ❌ NEVER historia en un comentario (por qué cambió, qué hacía antes, de qué issue vino): eso es el commit,
  y en el archivo miente la primera vez que alguien cambia el comportamiento.
- ✅ ALWAYS una línea por función pura, diciendo qué computa, sin `@param` / `@returns` que repitan la firma;
  la cabecera de archivo dice para qué es y se corta.
- ✅ ALWAYS un comentario inline sólo donde el código correcto parece equivocado (`setUTCMonth` desbordando
  un mes corto: parece off-by-one y es deliberado).
- ❌ NEVER una advertencia como comentario. ✅ ALWAYS como test cuyo nombre la enuncia.
