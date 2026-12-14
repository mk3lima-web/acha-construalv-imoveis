import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { panelTools } from './panel-tools';
import { dateKey } from '../src/panelData';
import { emptyLibrary } from '../src/library';
import { handleApi } from './app';
import { sqliteAdapter } from './sqlite';
mkdirSync('.data', { recursive: true });
const sqlite = new DatabaseSync('.data/catalog.sqlite');
sqlite.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY)');
for (const f of readdirSync('drizzle')
  .filter((f) => f.endsWith('.sql'))
  .sort())
  if (!sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(f)) {
    sqlite.exec(readFileSync(path.join('drizzle', f), 'utf8'));
    sqlite.prepare('INSERT INTO _migrations(name) VALUES (?)').run(f);
  }
const db = sqliteAdapter(sqlite);
sqlite.exec(
  'CREATE TABLE IF NOT EXISTS panel_music (brand text primary key, library text); CREATE TABLE IF NOT EXISTS panel_views(day text,brand text,page text,views integer,primary key(day,brand,page));',
);
const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
// Development identity exists only in this loopback-only server, never in the Worker.
const env = {
  ...process.env,
  DB: db,
  ALLOW_ADMIN_BOOTSTRAP: 'owner-private',
  ADMIN_OWNER_EMAIL: 'proprietario@local.test',
};
const server = createServer(async (req, res) => {
  if (req.url?.startsWith('/api/')) {
    const data: Buffer[] = [];
    for await (const chunk of req) data.push(Buffer.from(chunk));
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (v) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    headers.set('oai-authenticated-user-id', 'local-owner');
    headers.set('oai-authenticated-user-email', 'proprietario@local.test');
    headers.set('oai-authenticated-user-full-name', 'Proprietário');
    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method,
      headers,
      ...(req.method !== 'GET' && req.method !== 'HEAD' ? { body: Buffer.concat(data) } : {}),
    });
    const ctx = {
      waitUntil: (p: Promise<unknown>) => {
        void p.catch(() => {});
      },
    };
    const r = req.url.startsWith('/api/painel/')
      ? await panelTools(
          new Request(
            'http://' +
              req.headers.host +
              '/api/tools?tool=' +
              new URL(request.url).pathname.split('/').pop() +
              '&' +
              new URL(request.url).search.slice(1),
            request,
          ),
          {
            authorized: async () =>
              !!sqlite.prepare('SELECT 1 FROM admins WHERE user_id=?').get('local-owner'),
            upload: async () => {
              throw new Error('Uploads require Vercel Blob');
            },
            data: async (action, args: any) => {
              if (action === 'visit')
                return sqlite
                  .prepare(
                    'INSERT INTO panel_views VALUES(?,?,?,1) ON CONFLICT(day,brand,page) DO UPDATE SET views=views+1',
                  )
                  .run(dateKey(new Date()), args.brand, args.page);
              if (action === 'stats') return sqlite.prepare('SELECT * FROM panel_views ORDER BY day').all();
              const current = sqlite.prepare('SELECT library FROM panel_music WHERE brand=?').get(args.brand);
              const lib = current ? JSON.parse(String(current.library)) : emptyLibrary;
              if (action === 'save') {
                if (args.version !== lib.version) return { conflict: true };
                const next = { ...args, version: args.version + 1 };
                sqlite
                  .prepare('INSERT OR REPLACE INTO panel_music VALUES (?,?)')
                  .run(args.brand, JSON.stringify(next));
                return next;
              }
              return action === 'music' && !lib.enabled ? emptyLibrary : lib;
            },
          },
        )
      : await handleApi(request, env, ctx);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } else vite.middlewares(req, res);
});
server.listen(Number(process.env.PORT) || 4173, '127.0.0.1', () =>
  console.log('Local app: http://127.0.0.1:' + (process.env.PORT || 4173)),
);
