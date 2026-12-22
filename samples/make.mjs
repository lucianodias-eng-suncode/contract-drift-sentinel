// Regenerates the two sample contract files.
import { writeFileSync } from 'node:fs';
import { contract } from '../src/core.js';

const make = (body, headers) => ({ version: 1, contracts: [contract({ method: 'GET', url: '/orders/42', status: 200, headers, body: JSON.stringify(body) })] });
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*' };
writeFileSync(new URL('baseline.json', import.meta.url), `${JSON.stringify(make({ id: 42, total: 10.5, items: [{ sku: 'a' }] }, json), null, 2)}\n`);
writeFileSync(new URL('current.json', import.meta.url), `${JSON.stringify(make({ id: '42', items: [{ sku: 'a' }], note: 'x' }, json), null, 2)}\n`);
