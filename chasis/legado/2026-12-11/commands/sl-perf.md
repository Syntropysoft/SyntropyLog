---
description: Benchmark y paridad Rust↔JS — medir con el addon activo, y probar que los dos motores emiten lo mismo.
argument-hint: "[alcance: pipeline, masking, serialización o 'CI falló']"
---

Invocá la skill `sl-perf` sobre: **$ARGUMENTS**.

**Paridad primero, performance después**: un motor rápido que emite distinto no es una optimización,
es un bug. Si el toolchain Rust no está disponible, la skill **se detiene y lo reporta** — sin addon
compilado no hay paridad que verificar ni número representativo, y no se improvisa uno.

Compilá (`cd syntropylog-native && pnpm run build`) y confirmá que el addon está **en uso**
(`isNativeAddonInUse()`, o la línea `SyntropyLog native addon (Rust): yes` que CI grepea). Verificá
paridad con el patrón de `tests/masking/maskSpec.parity.test.ts` y
`tests/serialization/SerializationManager.dualNative.test.ts`, incluyendo circular, depth, string
largo y UTF-8 multibyte (precedente: `docs/BUG-native-utf8-panic.md`). Verificá también el fallback:
con `disableNativeAddon: true` la salida debe ser **idéntica**, solo más lenta.

Todo número va con **comando, commit y máquina**, comparado contra `docs/benchmark-report.md`. Sin
esos tres, es `hipótesis` (§6.3), no medición.
