# Security

## Reporting a vulnerability

Report it privately to contact@digitalprojects.dev. Please include the steps to reproduce, the affected commit and the impact you see. Do not open a public issue first. Reports are answered in good faith. There is no bug bounty program.

## Supported versions

Only the latest commit on `main` is maintained.

## Scope

In scope: The code in `src/` and `bin/`.

Out of scope (documented limits, not vulnerabilities):

- Compares shapes, not business meaning: a changed unit or value range is not detected.
- Only JSON bodies are inspected; array shapes are sampled from the first 50 items, 8 levels deep.
- Field names are stored; identifier detection in paths and keys is heuristic, so review a baseline before committing it.
- Replay skips paths that contain identifiers and requests that need a body or a login.

## Design

No third-party packages. The proxy listens on 127.0.0.1 only. Contract files keep shapes, not values; query strings are dropped and identifier-like path segments and keys are replaced. Replay sends only GET and HEAD.
