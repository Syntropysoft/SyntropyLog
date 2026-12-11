---
name: sl-perf
description: Mide performance de SyntropyLog y verifica la paridad Rust↔JS del pipeline. Dispara con "corré el benchmark", "esto es más lento?", "verificá la paridad nativa", "el addon está activo?".
---

# sl-perf — benchmark y paridad de motores

> **Alcance.** Los pasos de paridad Rust↔JS y del addon nativo aplican solo si la ficha del repo
> declara un segundo motor. En un repo de un solo motor, esta skill es benchmark y comparación
> contra baseline, nada más.

Dos trabajos que van juntos: **medir** (¿cuánto cuesta?) y **verificar paridad** (¿los dos motores
producen lo mismo?). La paridad no es negociable; la performance es el motivo de que exista el
segundo motor.

## Cuándo usar / Cuándo NO

- ✅ Cambios en `src/serialization/`, `src/masking/`, `src/sanitization/` o
  `syntropylog-native/src/`.
- ✅ Antes de un release que toque el pipeline.
- ✅ Cuando hay que afirmar un número en README, `docs/benchmark-report.md` o `llms.txt`.
- ✅ Cuando el job `benchmark-native-addon` de CI falla.
- ❌ NO para correctness general → `/sl-qa`.
- ❌ NO para masking/PII → `/sl-sec`.

## Pre-flight (checklist bloqueante)

- [ ] **Ficha del repo leída.** `.claude/rules/00-*-gate.md` del repo donde corre la skill: define
      stack, gate real, invariantes y fuente de verdad del estado. Si **no existe**, la skill se
      detiene y lo reporta — nunca improvisa un gate ni lo deduce del manifiesto.
- [ ] Toolchain Rust disponible. Si no lo está, **la skill se detiene y lo reporta**: sin addon
      compilado no hay paridad que verificar ni benchmark representativo. No se improvisa un número.
- [ ] Addon compilado: `cd syntropylog-native && pnpm run build` (napi `--release`).
- [ ] Confirmado que el addon **está en uso**: `syntropyLog.isNativeAddonInUse() === true`, o la
      línea `SyntropyLog native addon (Rust): yes` en la salida del bench
      (`benchmark/index.bench.ts:46` — es exactamente la que CI grepea).

## Workflow

1. **Paridad primero, performance después.** Un motor rápido que emite distinto no es una
   optimización, es un bug (§7.1).
2. **Verificar paridad** con el patrón existente: `tests/masking/maskSpec.parity.test.ts` y
   `tests/serialization/SerializationManager.dualNative.test.ts`. El mismo input tiene que producir
   la misma entry por los dos caminos. Casos obligatorios: referencia circular, profundidad >
   `maxDepth`, string > `maxStringLength`, UTF-8 multibyte y sustitutos (precedente:
   `docs/BUG-native-utf8-panic.md`), claves que matchean reglas de masking, valores anidados.
3. **Leer el benchmark antes de correrlo, y confirmar que toca el código que cambió.** Un banco que
   no lo alcanza devuelve un verde que no significa nada, y en un pipeline **asíncrono** puede leer
   **al revés**: si medís al productor y cambiaste al consumidor, un consumidor más lento llena la
   cola, la cola descarta, y el productor se vuelve *más rápido*. Una regresión aparece como mejora.
   Si ningún banco llega al cambio, el entregable de esta skill es **escribir uno**, no correr el que
   hay.
4. **Medir**: `pnpm run bench` y `pnpm run bench:memory` (este corre con `--expose-gc` para que los
   números de memoria sean estables). Registrar contra qué commit y en qué máquina.
5. **Comparar contra la baseline** de `docs/benchmark-report.md` / `docs/benchmark-memory-run.md`.
   Una regresión se reporta con el número viejo y el nuevo, no como impresión.
6. **Verificar el fallback.** Con `init({ logger: { disableNativeAddon: true } })` la salida debe ser
   idéntica, solo más lenta, y `onSerializationFallback` debe disparar una vez distinguiendo "no
   instalado (dependencia opcional)" de "falló al cargar: <detalle>".
7. **Actualizar la baseline** solo cuando el cambio de número es real y explicado. Un número sin
   máquina, commit y comando es folklore.

## Invariantes del repo

- ❌ NEVER afirmar un número sin decir comando, commit y máquina. ✅ ALWAYS los tres, o es `hipótesis`
  (§6.3).
- ❌ NEVER correr un benchmark sin confirmar antes que ejercita el código que cambió. ✅ ALWAYS
  leerlo: medir al productor de una cola cuando el cambio está en el consumidor da un verde falso, y
  con descarte por presión el número puede **mejorar mientras el pipeline empeora**. Reportar ese
  verde es peor que no medir.
- ❌ NEVER reportar una mejora sin un **control**: una fila que NO debería moverse y no se movió. Si
  el control también "mejoró", el banco se está midiendo a sí mismo. El control es lo que vuelve
  creíbles a las demás filas.
- ❌ NEVER dejar una hipótesis de performance sin verificar por no haber baseline: se fabrica.
  `git worktree add --detach <commit-previo>`, portar **el mismo** benchmark, correr los dos y
  comparar. Suponer no es una opción cuando medir cuesta diez minutos.
- ❌ NEVER benchmarkear sin confirmar que el addon está activo: medir el fallback JS creyendo que es
  Rust invalida la comparación entera.
- ❌ NEVER tratar una divergencia de salida entre motores como "detalle de implementación": el addon
  es optimización, **nunca** contrato de comportamiento (`docs/stability.md`) — la salida idéntica
  **sí** es el contrato.
- ❌ NEVER optimizar el camino nativo dejando el JS atrás: el JS es el fallback de todas las
  plataformas sin prebuilt, y tiene que seguir siendo correcto.
- ❌ NEVER agregar una micro-optimización que rompa un fail-path. La promesa es "logging never
  throws", no "logging is fastest".

## Gate de salida

```
- [ ] el gate declarado en la ficha del repo corrió **completo** y en verde (o se dijo qué faltó)
- [ ] addon compilado y confirmado activo (isNativeAddonInUse / línea del bench)
- [ ] tests de paridad verdes, incluyendo circular, depth, string largo y UTF-8 multibyte
- [ ] fallback verificado: misma salida con disableNativeAddon: true + onSerializationFallback dispara
- [ ] confirmado que el benchmark ejercita el código del cambio (leído, no asumido)
- [ ] control declarado: qué medición NO debía moverse, y no se movió
- [ ] números reportados con comando, commit y máquina
- [ ] regresiones comparadas contra docs/benchmark-report.md, no contra la impresión
- [ ] baseline actualizada solo si el cambio es real y explicado
- [ ] si el toolchain Rust faltó: declarado explícito, sin fingir verde (§3.1)
```
