---
description: Auditoría de seguridad — masking/PII, transports exentos, ReDoS, fail-safe del pipeline y superficie del addon nativo.
argument-hint: "[alcance: masking, transport, pipeline o borde nativo]"
---

Invocá la skill `sl-sec` sobre: **$ARGUMENTS**.

La superficie de riesgo acá es **qué dato sale por un transport**, **qué puede colgar el proceso** y
**qué puede tumbar la app del consumidor**. Leé `SECURITY.md`, `docs/masking.md` y `docs/compliance.md`
en el pre-flight.

Puntos obligatorios: `masking.exemptTransports` es la única puerta de salida del dato en claro y la
declara la app, nunca el transport sobre sí mismo; `masking.regexTimeoutMs` es **inerte** (V8 no
interrumpe una regex en curso) — la guarda estática de `src/masking/regexSafety.ts` en `init()` es la
única defensa anti-ReDoS; una regla custom con `customMask` (función JS) **fuerza el camino JS**,
preferí `spec`; ningún literal sensible fuera de `src/sensitiveKeys.ts`.

Declará explícitamente **qué motor auditaste** (JS / nativo / ambos): auditar solo JS cuando el
default en producción es el nativo no cubre nada. Fuga de PII, excepción que escapa al caller o
divergencia de masking entre motores son **Bug**, siempre (§7.1). Fichá en `KNOWN-ISSUES.md`.
