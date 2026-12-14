import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { handleApi } from './app';
import { sqliteAdapter } from './sqlite';
mkdirSync('.data', { recursive: true });
const sqlite = new DatabaseSync('.data/catalog.sqlite');
sqlite.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY)');
for (const f of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) if (!sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(f)) { sqlite.exec(readFileSync(path.join('drizzle', f), 'utf8')); sqlite.prepare('INSERT INTO _migrations(name) VALUES (?)').run(f); }
const db = sqliteAdapter(sqlite);
const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
// Development identity exists only in this loopback-only server, never in the Worker.
const env = { ...process.env, DB: db, ALLOW_ADMIN_BOOTSTRAP: 'owner-private', ADMIN_OWNER_EMAIL: 'proprietario@local.test' };
const server = createServer(async (req, res) => {
  if (req.url?.startsWith('/api/')) {
    const data: Buffer[] = []; for await (const chunk of req) data.push(Buffer.from(chunk));
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (v) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    headers.set('oai-authenticated-user-id', 'local-owner'); headers.set('oai-authenticated-user-email', 'proprietario@local.test'); headers.set('oai-authenticated-user-full-name', 'Proprietário');
    const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, ...(req.method !== 'GET' && req.method !== 'HEAD' ? { body: Buffer.concat(data) } : {}) });
    const r = await handleApi(request, env, { waitUntil: p => { p.catch(() => {}); } });
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
  } else vite.middlewares(req, res);
});
server.listen(Number(process.env.PORT) || 4173, '127.0.0.1', () => console.log('Local app: http://127.0.0.1:' + (process.env.PORT || 4173)));
