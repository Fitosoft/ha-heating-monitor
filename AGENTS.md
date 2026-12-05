# Development rules

- Monitoring only. Never call HA services, refresh devices or modify heating parameters.
- Public code: no household observations, real room/person mappings, secrets, exports or logs.
- Keep runtime data under /data; tests use synthetic data and temporary databases.
- Before behavior changes write a failing test, implement the smallest complete change, run node --test.
- Preserve optional values, source and capture times, unknown states and correction history.
- Node >=22.13, production container Node 24, built-in SQLite and tests; no added packages without need.
- Verify current remote head before atomic commits; no force pushes. Commit prefix [heating-monitoring].
- Productive installation requires suitable integration checks and a verified backup/restore procedure.
