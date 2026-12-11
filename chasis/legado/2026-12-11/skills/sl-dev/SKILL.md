---
name: sl-dev
description: Implementa una tarea en SyntropyLog respetando el contrato público, la paridad JS↔Rust y "logging never throws". Dispara con "implementá", "agregá el transport/regla/método", "codeá el plan".
---

# sl-dev — implementación

Ejecuta un cambio hasta el gate en verde. Asume que el plan existe (`/sl-plan`) o que el cambio es
lo bastante chico como para no necesitarlo.

## Cuándo usar / Cuándo NO

- ✅ Implementar una feature, un fix o un refactor ya acotado.
- ✅ Escribir los tests que el cambio requiere, incluidos sus fail-paths.
- ❌ NO para arreglar un bug reportado sin reproducirlo primero → `/sl-repro`.
- ❌ NO para cambios que solo tocan la superficie pública o el `.d.ts` → `/sl-api`.
- ❌ NO para preparar el release ni escribir el CHANGELOG → `/sl-release`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Invariantes y gate tomados de la ficha del repo, no de memoria ni del manifiesto.
- [ ] Rama correcta: `develop` es la de trabajo; `main` es la publicada (`baseBranch` de changesets).
      ❌ NEVER commitear directo a `main`.
- [ ] `pnpm install --frozen-lockfile` corrió: `packageManager` está pinneado y CI usa el lockfile.
- [ ] Si el cambio toca el pipeline: decidido **antes de escribir** si el gemelo Rust cambia también.
- [ ] Si el cambio agrega un export: `src/type-exports.ts` está en la lista de archivos a tocar.

## Antes de escribir una sola línea

- **La frontera es del usuario, el código es tuyo.** Alcance, límites y fronteras — qué entra y qué
  no, qué se niega a hacer la librería, dónde termina su responsabilidad, qué se borra, qué promete
  el contrato — **se preguntan**. Implementación, nombres, estructura, tests y verificación se
  hacen, no se consultan.
- **El tell, porque una decisión de frontera casi nunca parece una.** Si la respuesta a *"¿por qué
  así?"* es un **principio**, saliste del código y estás moviendo un límite → preguntá. Si es una
  **técnica**, decidí y seguí. *"Uso un Map porque el lookup es O(1)"* → técnica. *"Devuelvo `null`
  porque no adivinamos"* → principio.
- ❌ NEVER meter código sin análisis previo. Si algo no queda claro, **se pregunta** — no se elige
  la interpretación más razonable y se sigue.
- ❌ NEVER shipear contra un diseño que todavía se está moviendo. Si la conversación sigue
  redefiniendo el objetivo, decirlo y frenar — deshacer sale más caro que esperar.

## El contexto que te dan se convierte en test, no en doc

Cuando aparece un hecho de comportamiento — *"esta forma ya está en producción"*, *"esto siempre
funcionó así"*, *"no cambies esto"* — el entregable **no** es una línea en un `.md`.

- ✅ ALWAYS un test cuyo **nombre** enuncia el hecho. Un doc se lee si alguien lo busca; un test
  falla cuando alguien lo contradice, seis meses después, sin que nadie recuerde la conversación.
- ❌ NEVER contestar "anotado" a un hecho de comportamiento sin dejar la barrera que lo fija.
- Límite honesto: el test captura **comportamiento**, no **dirección**. "Vamos a pivotear esto el
  trimestre que viene" no es testeable y sigue siendo palabra.

## Cómo se afirma un hecho

- ❌ NEVER afirmar una negación ("no existe soporte X") sin decir **dónde** se buscó. "En
  `src/middleware/` solo hay express y fastify" es corregible en un segundo; "no hay soporte Koa"
  se descubre tres turnos después.
- ❌ NEVER borrar porque el destino existe. ✅ ALWAYS comparar **contenido**: extraer los
  identificadores de lo que se borra y greppearlos contra el corpus completo — repos hermanos
  incluidos.
- ❌ NEVER una sonda manual como evidencia. ✅ ALWAYS se vuelve test, o se dice "verificado a mano,
  sin test".

## Workflow

1. **Escribir el test primero** cuando el cambio corrige comportamiento (rojo → verde). Cuando es
   aditivo, el test puede ir junto, pero **nunca después del "ya funciona"**.
2. **Implementar el camino feliz** en `src/`, en la capa que corresponde:
   - contrato / tipos → `src/internal-types.ts` (canónico), re-export en `src/types.ts`
   - lógica de logger → `src/logger/`
   - pipeline → `src/serialization/`, `src/masking/`, `src/sanitization/`
   - validación de config → `src/config/` (usa el `Result` de `src/config/Result.ts`, ROP)
3. **Implementar el gemelo Rust** si aplica (`syntropylog-native/src/`) y su test de paridad. Si el
   toolchain Rust no está disponible en la máquina, **decirlo**: el cambio queda incompleto y el
   job de benchmark de CI lo va a exhibir.
4. **Cubrir los fail-paths** (§3.2). Verificar que el fallo sale por hook y por contador de
   `getStats()`, no como excepción al caller.
5. **Actualizar el contrato**: `src/index.ts` + `src/type-exports.ts` + snapshot revisado a mano +
   `llms.txt` si cambió algo que un agente consumidor necesita saber.
6. **Correr el gate completo** (§5). Nada se cierra sin verificar.
7. **Reflejar el estado**: entrada bajo `## Unreleased` en `CHANGELOG.md` + `.changeset/` con el
   bump. Cerrar la ficha en `docs/TODO.md` / `KNOWN-ISSUES.md` si la había.

## Invariantes del repo

- ❌ NEVER dejar que una excepción del pipeline llegue al caller: rompe la promesa de la librería.
  ✅ ALWAYS capturar → hook (`onLogFailure` / `onTransportError` / `onStepError` /
  `onSerializationFallback`) → contador en `getStats()`.
- ❌ NEVER control de flujo con excepciones en la validación de config. ✅ ALWAYS el `Result` de
  `src/config/Result.ts` (`ok` / `err`, combinadores puros).
- ❌ NEVER cambiar el pipeline en un solo motor. ✅ ALWAYS JS + Rust + test de paridad.
- ❌ NEVER creer que el fixture de paridad cubre más de lo que cubre. Prueba el **primitivo**
  (`applyMask(value, spec)`), no el **mapeo** que lo alimenta (`strategyToSpec`): dos motores pueden
  pasar los 17 casos y aun así discrepar sobre qué spec le corresponde a `PASSWORD`. ✅ ALWAYS ante
  dos copias del mapeo, la corrección es **borrar una**, no agregar tests — el que interpreta
  recibe la decisión ya tomada y deja de poder opinar. En slpy eso significó que el motor Rust
  perdiera su tabla de reglas y su enum de estrategias: Python resuelve todo a `MaskSpec` y le
  empuja hasta los defaults, así que no queda un segundo lugar del que discrepar.
- ❌ NEVER transliterar un primitivo a otro lenguaje asumiendo que el builtin equivalente es
  equivalente. `str.isdigit()` de Python es `True` para `'²'` y `'٣'`; `is_ascii_digit()` de Rust no.
  Todo el fixture compartido es ASCII, así que la deriva pasa los 17 casos. ✅ ALWAYS el chequeo
  explícito, y **un test propio para lo que el fixture no puede ver**.
- ❌ NEVER confiar en una suite verde después de tocar un gemelo compilado sin recompilar: los tests
  de paridad corren contra el binario **anterior** y el cambio queda sin ejecutar por nadie, con
  todo en verde. ✅ ALWAYS que el gate lo detecte — comparar la fecha del artefacto instalado contra
  el fuente, y rechazar. Es el mismo fallo que "compila, luego anda" (§3.1), un nivel más abajo.
- ❌ NEVER `process.env` en el paquete principal (`SECURITY.md`). ✅ ALWAYS el valor entra por `init()`.
- ❌ NEVER un literal sensible (`password`, `token`, `secret`…) fuera de `src/sensitiveKeys.ts`.
  ✅ ALWAYS las constantes `MASK_KEY_*`.
- ❌ NEVER `export *` en `src/index.ts`. ✅ ALWAYS exports enumerados.
- ❌ NEVER `vitest -u` para "arreglar" el snapshot de superficie. ✅ ALWAYS leer el diff y decidir el
  semver.
- ❌ NEVER emitir `retention` como objeto ni inventar una fecha de compliance (§4).
- ❌ NEVER `npm` / `yarn`. ✅ ALWAYS `pnpm`.
- ❌ NEVER historia en un comentario (por qué cambió, qué hacía antes, de qué issue vino): eso es el
  mensaje de commit, y en el archivo se pudre y termina mintiendo. ✅ ALWAYS **una línea** por
  función pura diciendo qué computa; cabecera de archivo = para qué es, y se corta; inline solo
  donde el código correcto **parece** equivocado. Una advertencia va como **test**, no como
  comentario — el test falla cuando alguien la contradice.
- ❌ NEVER dejar de emitir un campo que hoy se emite, ni siquiera para "no adivinar" ante una entrada
  ambigua: eso es breaking y borra en silencio un dato del que alguien depende. ✅ ALWAYS cuando una
  forma existente se vuelve ambigua por una feature nueva, gana la lectura existente y la nueva
  aplica solo donde antes no había nada.

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] superficie: index.ts + type-exports.ts sincronizados, snapshot revisado a mano
- [ ] fail-paths: cada camino feliz nuevo tiene su modo de falla probado, y sale por hook
- [ ] paridad nativa: JS y Rust cambian juntos, con test de paridad (o "no aplica" declarado),
      el gemelo compilado **reconstruido** antes de creerle a la suite, y una sola copia del
      mapeo estrategia→spec
- [ ] docs: doc temático + gemelo doc-es/ si existe + llms.txt si cambió el contrato
- [ ] estado: CHANGELOG `## Unreleased` + `.changeset/` con el bump + ficha cerrada
- [ ] continuous-learning: ¿quedó un gotcha no trivial? → /sl-learn (o "nada que persistir")
```
