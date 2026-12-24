# Contract Drift Sentinel

**Documents, English · Português · Français:** [Project brief](contract-drift-sentinel-dec-2026.pdf) · [User manual](docs/contract-drift-sentinel-manual-dec-2026.pdf) · [Quick guide](docs/contract-drift-sentinel-quick-guide-dec-2026.pdf)

**Record the shape of your API responses and fail the build when they change in a breaking way. No dependencies.**

[![CI](https://github.com/lucianodias-eng-suncode/contract-drift-sentinel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lucianodias-eng-suncode/contract-drift-sentinel/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **MVP kit:** [download the zip](https://github.com/lucianodias-eng-suncode/contract-drift-sentinel/releases/latest/download/contract-drift-sentinel.zip) · **[User guide](docs/USER-GUIDE.md)**

## Overview

- **Problem:** An API field is renamed or changes type, the tests of the producer still pass, and the client application breaks in production.
- **Solution:** A local proxy records the shape of responses (key paths, types, status and a few headers), a replay captures it again and a diff classifies each change as SAFE, WARN or BREAKING, with HTML and SARIF output.
- **Evidence:** Tests cover severities, the proxy and replay end to end, hostile bodies, HTML escaping and that values and identifiers never reach a contract file.

## Architecture

```mermaid
flowchart LR
  C[client] --> P[local proxy] --> A[API]
  P --> B[(baseline.json shapes)]
  R[replay] --> A
  R --> N[(current.json)]
  B --> D{diff}
  N --> D
  D --> H[HTML / SARIF / exit code]
```

## Quick start

Requires Node.js 22 or newer.

```bash
node bin/drift.js diff samples/baseline.json samples/current.json
```

## Languages

Messages and HTML report in English (default) and French, picked from the operating system language; `--lang en|fr` overrides. The French text has not been reviewed by a native speaker.

## Tests

```bash
node --test
```

## Limits

- Compares shapes, not business meaning: a changed unit or value range is not detected.
- Only JSON bodies are inspected; array shapes are sampled from the first 50 items, 8 levels deep.
- Field names are stored; identifier detection in paths and keys is heuristic, so review a baseline before committing it.
- Replay skips paths that contain identifiers and requests that need a body or a login.

## Verify the download

```bash
gh attestation verify contract-drift-sentinel.zip --repo lucianodias-eng-suncode/contract-drift-sentinel
```

## About

SUN CODE .dev Solutions. A free, technological and educational project, open to dialogue: contact@digitalprojects.dev. Provided as is, under the MIT license.
