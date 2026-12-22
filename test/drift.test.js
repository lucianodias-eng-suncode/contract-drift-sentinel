import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../bin/drift.js';
import { contract, diff, failed, normalizePath } from '../src/core.js';
import { MESSAGES, language, translator } from '../src/i18n.js';
import { createProxy } from '../src/proxy.js';
import { toHtml } from '../src/report.js';

const cli = fileURLToPath(new URL('../bin/drift.js', import.meta.url));
const sample = (n) => fileURLToPath(new URL(`../samples/${n}`, import.meta.url));
const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));

test('identifiers and query strings never reach a contract', () => {
  assert.equal(normalizePath('/users/123/a%40b.com?token=secret'), '/users/{id}/{id}');
  const c = contract({ method: 'get', url: '/x', status: 200, headers: { Authorization: 'Bearer s3cr3t', 'Set-Cookie': 'a=b' }, body: '{"ana@example.com":{"name":"Ana Secret"}}' });
  assert.doesNotMatch(JSON.stringify(c), /s3cr3t|a=b|ana@|Ana Secret/);
});

test('severities', () => {
  const make = (body, status = 200, origin = '*') => [contract({ method: 'GET', url: '/a', status, headers: { 'access-control-allow-origin': origin }, body })];
  const base = make('{"a":1,"b":"x"}');
  assert.deepEqual(diff(base, base), []);
  assert.equal(failed(diff(base, make('{"a":1,"b":"x","c":true}'))), false);
  for (const next of [make('{"a":1}'), make('{"a":"1","b":"x"}'), make('{"a":1,"b":"x"}', 500), make('{"a":1,"b":"x"}', 200, 'https://other.example')]) {
    assert.equal(failed(diff(base, next)), true);
  }
  assert.equal(failed(diff(base, make('{"a":null,"b":"x"}'))), false);
  assert.equal(failed(diff(base, make('{"a":null,"b":"x"}')), 'warn'), true);
});

test('hostile bodies do not crash', () => {
  for (const body of ['[', 'x'.repeat(100000), `${'['.repeat(5000)}${']'.repeat(5000)}`, '{"__proto__":{"a":1}}']) {
    contract({ method: 'GET', url: '/a', status: 200, body });
  }
});

test('command line exit codes and reports', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-'));
  const html = join(dir, 'r.html');
  const res = spawnSync(process.execPath, [cli, 'diff', sample('baseline.json'), sample('current.json'), '--html', html, '--sarif', join(dir, 's.json'), '--lang', 'fr'], { encoding: 'utf8' });
  assert.equal(res.status, 2);
  assert.match(res.stdout, /ÉCHEC/);
  assert.match(readFileSync(html, 'utf8'), /Gravité/);
  assert.match(execFileSync(process.execPath, [cli, 'diff', sample('baseline.json'), sample('baseline.json'), '--lang', 'en'], { encoding: 'utf8' }), /No drift/);
  writeFileSync(join(dir, 'bad.json'), '{}');
  assert.equal(spawnSync(process.execPath, [cli, 'diff', join(dir, 'bad.json'), sample('current.json')]).status, 1);
});

test('the HTML report escapes content', () => {
  const page = toHtml([{ severity: 'SAFE', code: 'ADDED_FIELD', endpoint: '<script>', detail: '"><img>' }], translator('en'));
  assert.doesNotMatch(page, /<script|<img/i);
});

test('proxy records and replay compares', async () => {
  const api = http.createServer((req, res) => res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}'));
  const seen = [];
  const target = await listen(api);
  const proxy = createProxy(target, (c) => seen.push(c));
  const url = await listen(proxy);
  try {
    assert.deepEqual(await (await fetch(`${url}/health?k=v`)).json(), { ok: true });
    assert.equal(seen[0].path, '/health');
    const dir = mkdtempSync(join(tmpdir(), 'drift-'));
    const base = join(dir, 'b.json');
    const out = join(dir, 'c.json');
    writeFileSync(base, JSON.stringify({ version: 1, contracts: seen }));
    assert.equal(await main(['replay', base, '--target', target, '--out', out, '--lang', 'en']), 0);
    assert.equal(await main(['diff', base, out, '--fail-on', 'warn', '--lang', 'en']), 0);
  } finally {
    proxy.close();
    api.close();
  }
});

test('languages', () => {
  assert.equal(language(undefined, { LANG: 'fr_CA.UTF-8' }), 'fr');
  assert.equal(language(undefined, { LANG: 'pt_BR' }), 'en');
  assert.deepEqual(Object.keys(MESSAGES.fr), Object.keys(MESSAGES.en));
});

test('the proxy forwards a request that sends Expect: 100-continue', async () => {
  const http = await import('node:http');
  const { createProxy } = await import('../src/proxy.js');
  const upstream = http.createServer((req, res) => { req.resume(); req.on('end', () => res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}')); });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  const proxy = createProxy(`http://127.0.0.1:${upstream.address().port}`, () => {});
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
  const status = await new Promise((resolve, reject) => {
    const req = http.request({ port: proxy.address().port, method: 'POST', path: '/x', headers: { expect: '100-continue' } }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end('{}');
  });
  proxy.close(); upstream.close();
  assert.equal(status, 200);
});

test('replay refuses a contract path with unsafe characters', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-'));
  const file = join(dir, 'b.json');
  writeFileSync(file, JSON.stringify({ version: 1, contracts: [{ method: 'GET', path: '/a b\r\n', keys: {}, headers: {} }] }));
  assert.equal(await main(['replay', file, '--target', 'http://127.0.0.1:1', '--out', join(dir, 'c.json'), '--lang', 'en']), 1);
});
