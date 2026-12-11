---
description: Implementación con gate obligatorio — contrato público, paridad JS↔Rust y "logging never throws".
argument-hint: "[tarea, plan o ficha]"
---

Invocá la skill `sl-dev` para implementar: **$ARGUMENTS**.

Pre-flight: rama `develop` (nunca `main`), `pnpm install --frozen-lockfile`, y decidido **antes de
escribir** si el cambio necesita gemelo en `syntropylog-native/src/` y si agrega un export (entonces
`src/type-exports.ts` va en la lista de archivos).

Invariantes duras del chasis (§4): ningún fallo escapa como excepción al caller — va por hook
(`onLogFailure` / `onTransportError` / `onStepError` / `onSerializationFallback`) + contador de
`getStats()`; validación de config con el `Result` de `src/config/Result.ts`; cero `process.env`;
literales sensibles solo en `src/sensitiveKeys.ts`; sin `export *`; `pnpm`, no npm.

No cierres sin el gate: `pnpm run lint` → `pnpm run build` → `pnpm test` → `pnpm run test:integration`.
Si algo no corrió, decilo — no finjas verde.
