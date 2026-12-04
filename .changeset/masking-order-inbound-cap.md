---
'syntropylog': minor
---

Custom masking rules are evaluated before the defaults; the default patterns match camelCase twins
(`socialSecurityNumber`, `connectionString`, …); inbound correlation/context headers are capped by the
new `maxInboundLength` option (default 128) — longer values are skipped, never cut.
