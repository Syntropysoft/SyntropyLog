# SyntropyLog documentation

Every document in the vault is linked from here or from its folder's README: a document nobody links
ages until it describes a system that no longer exists, and `scripts/docs-linkcheck.mjs` flags it as an
orphan. The scheme comes from `chasis/perfil.md` (P7 and P12); the names, from P13. `docs/` is the
canon, in English; `doc-es/` holds Spanish twins of some documents only.

## Any use

- [Processes](PROCESSES/README.md) — how each recurring task is done, who does each step and what
  verifies it. The first run is written concrete; the second generalises it.

## Maintaining the library

- **Work items** — [TODO.md](TODO.md) (design gaps, `[ ]` open / `[x]` done with its resolution) →
  [KNOWN-ISSUES.md](../KNOWN-ISSUES.md) (confirmed code bugs) → `.changeset/*.md` (the pending semver
  bump) → [CHANGELOG.md](../CHANGELOG.md) under `## Unreleased`. This is the state source (P3).
- **Decisions** — accepted structural decisions only, one per `DESIGN-<topic>.md`; an accepted one is
  never rewritten, a new note links it:
  [retention bridge](DESIGN-retention-bridge.md) ·
  [retention resolution API](DESIGN-retention-resolution-api.md) ·
  [native object transports](DESIGN-native-object-transports.md).
- **Incidents** — `BUG-<topic>.md`: [native UTF-8 panic](BUG-native-utf8-panic.md).
- **Gotchas and known bugs** — [KNOWN-ISSUES.md](../KNOWN-ISSUES.md).
- **Unknowns** — [UNKNOWNS.md](UNKNOWNS.md): what is not known yet, with owner and date.

## Reference

- Start here: [getting started](getting-started.md) · [general explanation](GENERAL_EXPLANATION.md) ·
  [fluent API](fluent-api.md) · [lifecycle](lifecycle.md) · [runtime reconfiguration](runtime-reconfiguration.md)
- Behaviour: [context](context.md) · [masking](masking.md) · [transports](transports.md) ·
  [logging matrix](logging-matrix.md) · [compliance](compliance.md) · [stability](stability.md) ·
  [type ownership](type-ownership.md) · [testing mocks](testing-mocks.md)
- Integrations: [NestJS](nestjs.md) · [OpenTelemetry](opentelemetry-integration.md) ·
  [migration from pino](migration-from-pino.md)
- Native addon: [native addon](native-addon.md) · [building it](building-native-addon.md) ·
  [Rust implementation plan](rust-implementation-plan.md) · [Rust pipeline optimisation](rust-pipeline-optimization.md)
- Performance: [benchmark report](benchmark-report.md) · [memory run](benchmark-memory-run.md)
- Plans and analyses: [code improvement](code-improvement-analysis-and-plan.md) ·
  [durable disk persistence](durable-disk-persistence-plan.md) ·
  [inbound/outbound propagation plan](inbound-outbound-propagation-plan.md) ·
  [its implementation checklist](inbound-outbound-implementation-checklist.md)
- Releasing and project hygiene: [releasing](releasing.md) · [OpenSSF badge checklist](openssf-badge-checklist.md) ·
  [Sonar file exception](SONAR_FILE_EXCEPTION.md) · [history](../HISTORY.md) ·
  [code of conduct](../CODE_OF_CONDUCT.md) · [native addon changelog](../syntropylog-native/CHANGELOG.md) ·
  [AppLoggerBridge migration review](../examples/migration/REVISION_AppLoggerBridge.md)

## Spanish twins (`doc-es/`)

[explicación general](../doc-es/EXPLICACION_GENERAL.md) · [TODO](../doc-es/TODO.md) ·
[estabilidad](../doc-es/stability.md) · [mocks de testing](../doc-es/testing-mocks.md) ·
[OpenTelemetry](../doc-es/integracion-opentelemetry.md) · [corrida de memoria](../doc-es/benchmark-memory-run.md) ·
[mejora de código](../doc-es/code-improvement-analysis-and-plan.md) ·
[propagación inbound/outbound](../doc-es/inbound-outbound-propagation-plan.md) ·
[excepción de Sonar](../doc-es/SONAR_EXCEPCION_ARCHIVO.md)

## Debt measured on day one (2026-12-11)

`docs-linkcheck` found five broken links and 29 orphans when the chasis was installed. The orphans got their
line in this index; the links were repointed to the document that took over the content:
`docs/PREPARAR_PUBLICACION.md` (never in git) → [releasing](releasing.md); `docs/SENSITIVE_KEY_ALIASES.md`
→ the `maskEnum` section of [masking](masking.md); `docs/features-and-examples.md` (retired in `c9ac4f8`)
→ the *What's in the box* table of the [README](../README.md); `docs/rust_phase0_design.md` → Phase 0 of
the [Rust implementation plan](rust-implementation-plan.md).

## How it is used

- Something to **do** → a work item. Something to **know** → a gotcha (if it can change, it goes to a
  work item or to the agent's memory). Something **decided and closed** → a decision, and it is what gets
  written least.
- Identifiers are assigned by hand and nothing deduplicates them: number globally or qualify per document,
  and never keep a written "next free ID" (it drifts silently).
