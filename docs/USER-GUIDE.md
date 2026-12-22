# Contract Drift Sentinel: user guide

For developers and testers who need to know when an API they depend on changes. Everything runs on your computer.

## Get the kit

1. Download [contract-drift-sentinel.zip](https://github.com/lucianodias-eng-suncode/contract-drift-sentinel/releases/latest/download/contract-drift-sentinel.zip) and unzip it.
2. You need Node.js 22 or newer.

## Try the example

Open a terminal in the unzipped folder:
```bash
node bin/drift.js diff samples/baseline.json samples/current.json --html report.html
```
It prints two BREAKING findings, prints `FAILED` and exits with code 2. Open `report.html` in a browser.

## Record your own API

```bash
node bin/drift.js record --target https://api.example.com --out baseline.json
```
Send your requests to http://127.0.0.1:8787 instead of the API, then press Ctrl+C. Use a test environment and test accounts.

## Check for drift later

```bash
node bin/drift.js replay baseline.json --target https://api.example.com --out current.json
node bin/drift.js diff baseline.json current.json
```
Add `--fail-on warn` to be stricter.

## Help

Open an issue at https://github.com/lucianodias-eng-suncode/contract-drift-sentinel/issues or write to contact@digitalprojects.dev. Do not send personal data.
