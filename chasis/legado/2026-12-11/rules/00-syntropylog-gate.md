# SyntropyLog — gate e invariantes del repo

> Ficha que consumen las skills `/sl-*` (nivel usuario). El **estándar de autoría** de este tooling
> vive aparte, en [`01-sl-tooling-chassis.md`](01-sl-tooling-chassis.md); acá está solo lo que una
> skill necesita saber de **este** repo para no improvisar.

## Cómo se trabaja acá (aplica antes que cualquier otra cosa)

- **La frontera es tuya, el código es mío.** Alcance, límites y fronteras — qué entra y qué no, qué
  se niega a hacer la librería, dónde termina su responsabilidad, qué se borra, qué promete el
  contrato — son decisiones del usuario y **se preguntan**. La implementación, los nombres, la
  estructura, los tests y la verificación son del agente: se hacen, no se consultan.
- **El tell, porque una decisión de frontera casi nunca parece una.** Si la respuesta a *"¿por qué
  así?"* es un **principio**, saliste del código y estás moviendo un límite → preguntá. Si es una
  **técnica**, decidí y seguí.
  *"Uso un Map porque el lookup es O(1)"* → técnica, mío.
  *"Devuelvo `null` porque no adivinamos"* → principio, tuyo.
- ❌ NEVER meter código sin análisis previo. Si algo no queda claro, **se pregunta** — no se elige
  la interpretación más razonable y se sigue.
- ✅ ALWAYS **el contexto que aporta el usuario se convierte en test**, no en doc. Un hecho de
  comportamiento — *"esto ya está en producción"*, *"siempre funcionó así"*, *"no cambies esto"* —
  se fija con un test cuyo **nombre** lo enuncia. Un doc se lee si alguien lo busca; un test falla
  cuando alguien lo contradice, sin que nadie recuerde la conversación.
- ❌ NEVER afirmar una negación ("no existe X") sin decir **dónde** se buscó.
- ❌ NEVER borrar porque el archivo destino existe. ✅ ALWAYS comparar **contenido**.
- ❌ NEVER una sonda manual como evidencia: o se vuelve test, o se dice "verificado a mano, sin test".

## Qué es

La implementación de referencia de la familia: framework de observabilidad para Node **>= 22**,
TypeScript, con addon nativo Rust opcional (`syntropylog-native`, napi-rs). pnpm pinneado
(`packageManager`). Publicado en npm como `syntropylog`.

Es la **referencia de paridad**: los ports (`sl4n`, `syntropylog-java`, `syntropylog.py`) se miden
contra este repo, no al revés.

## Gate (`.github/workflows/ci.yaml` + `.husky/pre-commit`)

```
pnpm run lint:check → pnpm run build → pnpm test → pnpm run test:integration
```

CI agrega: `pnpm run test:coverage` (umbrales duros lines 90 / functions 90 / statements 90 /
branches 75), `pnpm audit --audit-level=high`, y un job que compila el addon y **exige**
`native addon (Rust): yes` en la salida del benchmark.

- `lint` es `eslint . --fix`; **`lint:check` es el que falla**. CI usa `lint:check`.
- `.husky/pre-commit` corre lo mismo, **pero solo si husky está instalado en ese clon**:
  `git config core.hooksPath` debe devolver `.husky/_`; si no, `pnpm run prepare`.

## Invariantes

Lista completa en el chasis §4. Las que más se rompen:

- ❌ NEVER `export *` en `src/index.ts`, ni un export sin su gemelo en `src/type-exports.ts`
  (mismo nombre, mismo kind) — sin él, el símbolo desaparece del `.d.ts` publicado sin romper el build.
- ❌ NEVER cambiar serialización/masking/sanitización en un solo motor. ✅ ALWAYS JS **y** Rust, con
  test de paridad.
- ❌ NEVER que un fallo del pipeline escape al caller. ✅ ALWAYS hook + contador de `getStats()`.
- ❌ NEVER `process.env` en el paquete principal (`SECURITY.md` declara cero variables de entorno).
- ❌ NEVER un literal sensible fuera de `src/sensitiveKeys.ts`.
- ❌ NEVER esperar que changesets escriba el CHANGELOG: `"changelog": false`, la prosa es a mano.

## Estilo de comentarios

El código explica el **cómo**. Un comentario existe para lo único que el código no puede decir de
sí mismo.

- ❌ NEVER historia en un comentario — por qué cambió, qué hacía antes, de qué issue vino. Eso es el
  mensaje de commit; en el archivo se pudre la primera vez que alguien cambia el comportamiento sin
  reescribir el párrafo, y a partir de ahí miente.
- ✅ ALWAYS **una línea** por función pura, diciendo qué computa. Sin `@param`/`@returns` repitiendo
  la firma.
- ✅ ALWAYS cabecera de archivo = para qué es el archivo, en general, y se corta.
- ✅ ALWAYS un comentario inline **solo donde el código correcto parece equivocado** (ej.
  `setUTCMonth` desbordando un mes corto: parece off-by-one y es deliberado).
- ❌ NEVER una advertencia como comentario. ✅ ALWAYS como **test**: "no cambies esto" en un
  comentario es una súplica; el mismo contenido como nombre de test falla cuando alguien lo
  contradice.

## Alcance: dónde termina el trabajo de la librería

Calcula la fecha, la estampa, la entrega. **No barre, no archiva, no borra, y no verifica que
alguien lo haya hecho.** La retención se hace cumplir por contenedor y solo la capa de storage puede
actuar ahí (`docs/compliance.md` § *Where this framework's job ends*).

❌ NEVER justificar un cambio de la librería razonando desde consecuencias río abajo ("sin fecha el
barrido no los encuentra"). Ese razonamiento lleva a validar, avisar y romper cosas que no son
nuestras. ✅ ALWAYS la pregunta correcta: *¿estamos calculando bien lo que nos toca?*

❌ NEVER dejar de emitir un campo que hoy se emite, ni siquiera "por no adivinar" — es breaking, y en
un campo de compliance borra en silencio algo de lo que alguien depende (`docs/stability.md`).

## Fuente de verdad del estado

`docs/TODO.md` → `KNOWN-ISSUES.md` → `.changeset/*.md` → `CHANGELOG.md` `## Unreleased`.
