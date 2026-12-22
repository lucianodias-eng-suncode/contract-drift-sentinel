# ADR 0001: key architecture decisions

Status: accepted (December 2026)

## Context

An API field is renamed or changes type, the tests of the producer still pass, and the client application breaks in production.

## Decisions

- **Shapes only.** A baseline can be committed without copying customer data.
- **Safe replay.** Only GET and HEAD, so a check cannot change data.
- **SARIF and exit codes.** Any CI can gate on the result.

## Consequences

- Compares shapes, not business meaning: a changed unit or value range is not detected.
- Only JSON bodies are inspected; array shapes are sampled from the first 50 items, 8 levels deep.
- Field names are stored; identifier detection in paths and keys is heuristic, so review a baseline before committing it.
- Replay skips paths that contain identifiers and requests that need a body or a login.
