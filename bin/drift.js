#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { contract, diff, failed, toSarif } from '../src/core.js';
import { language, translator } from '../src/i18n.js';
import { createProxy } from '../src/proxy.js';
import { toHtml } from '../src/report.js';

const USAGE = `Usage:
  drift record --target <url> [--out baseline.json] [--port 8787]
  drift replay <baseline.json> --target <url> [--out current.json]
  drift diff <baseline.json> <current.json> [--fail-on warn|breaking] [--html report.html] [--sarif drift.sarif]
  Common: --lang en|fr`;

export function load(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(data?.contracts) || !data.contracts.every((c) => c && typeof c.method === 'string' && typeof c.path === 'string' && c.keys && c.headers)) {
    throw new Error(`${file}: not a contract file`);
  }
  return data.contracts;
}

// Only plain URL path characters are replayed.
const isAllowedPath = (path) => /^\/[A-Za-z0-9._~!$&'()*+,;=:@%{}[\]|^\/-]*$/.test(path);

const save = (file, contracts) => writeFileSync(file, `${JSON.stringify({ version: 1, contracts }, null, 2)}\n`);

export async function main(argv) {
  let t = translator();
  try {
    const { values, positionals } = parseArgs({
      args: argv, allowPositionals: true,
      options: { target: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, lang: { type: 'string' }, 'fail-on': { type: 'string' }, html: { type: 'string' }, sarif: { type: 'string' } },
    });
    t = translator(values.lang);
    const [command, first, second] = positionals;
    if (command === 'diff' && first && second) {
      const failOn = values['fail-on'] ?? 'breaking';
      if (!['warn', 'breaking'].includes(failOn)) throw new Error('--fail-on must be warn or breaking');
      const findings = diff(load(first), load(second));
      for (const f of findings) console.log(`${f.severity.padEnd(8)} ${f.code.padEnd(17)} ${f.endpoint} ${f.detail}`.replace(/[\x00-\x1f\x7f]/g, '?'));
      if (values.html) writeFileSync(values.html, toHtml(findings, t, language(values.lang)));
      if (values.sarif) writeFileSync(values.sarif, JSON.stringify(toSarif(findings), null, 2));
      const bad = failed(findings, failOn);
      console.log(bad ? t('failed') : findings.length ? t('passed') : t('none'));
      return bad ? 2 : 0;
    }
    if (command === 'replay' && first && values.target) {
      const contracts = [];
      // Only safe methods and literal paths are replayed, so a replay cannot change data.
      for (const c of load(first).filter((x) => ['GET', 'HEAD'].includes(x.method) && x.path.startsWith('/') && !x.path.includes('{id}'))) {
        if (!isAllowedPath(c.path)) throw new Error(`${first}: unsafe path in contract file`);
        const url = new URL(values.target);
        url.pathname = url.pathname.replace(/\/$/, '') + c.path;
        const res = await fetch(url, { method: c.method === 'HEAD' ? 'HEAD' : 'GET', redirect: 'manual', signal: AbortSignal.timeout(30000) });
        contracts.push(contract({ method: c.method, url: c.path, status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() }));
      }
      const out = values.out ?? 'current.json';
      save(out, contracts);
      console.log(`${t('saved')}: ${out} (${contracts.length} ${t('endpoints')})`);
      return 0;
    }
    if (command === 'record' && values.target) {
      const out = values.out ?? 'baseline.json';
      const seen = new Map();
      const server = createProxy(values.target, (c) => { seen.set(`${c.method} ${c.path}`, c); save(out, [...seen.values()]); });
      await new Promise((resolve, reject) => server.once('error', reject).listen(Number(values.port ?? 8787), '127.0.0.1', resolve));
      console.log(`${t('listening')} http://127.0.0.1:${server.address().port} -> ${out}`);
      return new Promise(() => {});
    }
    console.error(USAGE);
    return 1;
  } catch (error) {
    console.error(`${t('error')}: ${error.message}`);
    return 1;
  }
}

if (import.meta.main ?? process.argv[1]?.endsWith('drift.js')) process.exitCode = await main(process.argv.slice(2));
