# Hooks

## `continuous-learning-reminder.mjs` (Stop hook)

Recuerda correr `/sl-learn` cuando aterrizó un commit nuevo en la sesión (gateo por avance de
`HEAD`, para no spamear en cada turno). Es el motor determinístico del bucle del bucle de continuous-learning del chasis
(`chasis/legado/2026-12-11/rules/01-sl-tooling-chassis.md`).

### Activación (local por máquina)

El script está versionado, pero el **wiring** es per-máquina para no imponerlo a todo el que clone
(y porque requiere Node en el PATH). Agregá esto a tu `.claude/settings.local.json`:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "node .claude/hooks/continuous-learning-reminder.mjs" }
        ]
      }
    ]
  }
}
```

### Notas
- **Fail-silent**: si no hay git, o Node no está, o el FS no deja escribir el state → `exit 0` sin
  salida. Nunca rompe la sesión.
- **Estado**: `.claude/.continuous-learning.state` guarda el último HEAD visto. Está gitignored.
- No dispara en la primera corrida (sin baseline) ni si `HEAD` no cambió.
