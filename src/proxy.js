// Local recording proxy. Listens on 127.0.0.1 only and stores shapes, never bodies.
import http from 'node:http';
import { contract } from './core.js';

const LIMIT = 2 * 1024 * 1024;
const HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'expect', 'content-length'];

export function createProxy(target, onContract) {
  const base = new URL(target);
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('target must be http or https');
  return http.createServer(async (req, res) => {
    try {
      const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !HOP.includes(k)));
      headers['accept-encoding'] = 'identity';
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > LIMIT) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const path = req.url.startsWith('/') ? req.url : '/';
      const upstream = await fetch(base.origin + base.pathname.replace(/\/$/, '') + path, {
        method: req.method, headers, redirect: 'manual', body: chunks.length ? Buffer.concat(chunks) : undefined, signal: AbortSignal.timeout(30000),
      });
      const body = Buffer.from(await upstream.arrayBuffer());
      const out = Object.fromEntries([...upstream.headers].filter(([k]) => !HOP.includes(k) && k !== 'content-encoding' && k !== 'content-length' && k !== 'set-cookie'));
      const cookies = upstream.headers.getSetCookie();
      if (cookies.length) out['set-cookie'] = cookies;
      res.writeHead(upstream.status, out).end(body);
      onContract(contract({ method: req.method, url: path, status: upstream.status, headers: out, body: body.length <= LIMIT ? body.toString('utf8') : '' }));
    } catch {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    }
  });
}
