import { rentalListing } from '../src/rentals';
import { rentalMessage } from './rental-lead';
import { initialProperties, defaultSettings } from './catalog';
import { InputError, cleanText, isBrand, validateProperty, validateSettings } from './validation';
import type { Brand, Property } from '../src/types';
import { panelAuth, type PanelAuthEnv } from './panel-auth';

export type Statement = { bind(...args: any[]): Statement; first<T = any>(): Promise<T | null>; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> };
export type DB = { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<any[]> };
export type Env = PanelAuthEnv & { PUBLIC_SITE_ORIGIN?: string; DB?: DB; ALLOW_ADMIN_BOOTSTRAP?: string; ADMIN_OWNER_EMAIL?: string; DESKCOMM_ACHA_URL?: string; DESKCOMM_ACHA_SECRET?: string; DESKCOMM_CONSTRUALV_URL?: string; DESKCOMM_CONSTRUALV_SECRET?: string; ASSETS?: { fetch(r: Request): Promise<Response> } };
type Context = { waitUntil(p: Promise<unknown>): void };
type Row = { id: string; data: string; price_cents: number | null; price_visibility: Property['priceVisibility']; status: Property['status']; version: number; updated_at: string };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const hydrate = (r: Row): Property => ({ ...JSON.parse(r.data), id: r.id, priceCents: r.price_cents, priceVisibility: r.price_visibility, status: r.status, version: r.version, updatedAt: r.updated_at });
function identity(req: Request) {
  const userId = req.headers.get('oai-authenticated-user-id');
  const email = req.headers.get('oai-authenticated-user-email') || '';
  let name = req.headers.get('oai-authenticated-user-full-name') || email || 'Proprietário';
  if (req.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') { try { name = decodeURIComponent(name); } catch { /* email remains available */ } }
  return { userId, email, name };
}
function checkOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || origin !== new URL(req.url).origin) throw new InputError('Origem da solicitação inválida.', 403);
}
async function body(req: Request) {
  if (!req.headers.get('content-type')?.includes('application/json')) throw new InputError('Envie dados em JSON.', 415);
  const raw = await req.text(); if (raw.length > 60_000) throw new InputError('Solicitação muito grande.', 413);
  try { const v = JSON.parse(raw); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(); return v; } catch { throw new InputError('Dados inválidos.'); }
}
function insertProperty(db: DB, p: Property) {
  return db.prepare('INSERT OR IGNORE INTO properties (id,data,price_cents,price_visibility,status,version,updated_at) VALUES (?,?,?,?,?,?,?)').bind(p.id, JSON.stringify(p), p.priceCents, p.priceVisibility, p.status, p.version, p.updatedAt);
}
async function seed(db: DB) {
  const mark = await db.prepare('SELECT key FROM settings WHERE key=?').bind('catalog_initialized').first();
  if (!mark) await db.batch([...initialProperties.map(p => insertProperty(db, p)), ...(['acha', 'construalv'] as Brand[]).map(b => db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)').bind(`brand:${b}`, JSON.stringify(defaultSettings(b)))), db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)').bind('catalog_initialized', 'true')]);
}
async function passwordIdentity(req: Request, db: DB, env: Env) {
  const auth = panelAuth(db, env);
  if (!auth) return null;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session || session.user.email.toLowerCase() !== env.PANEL_OWNER_EMAIL?.trim().toLowerCase()) return null;
  return { userId: session.user.id, email: session.user.email, name: session.user.name };
}
async function authorize(req: Request, db: DB, env: Env) {
  const passwordUser = await passwordIdentity(req, db, env);
  if (passwordUser) return passwordUser;
  const u = identity(req); if (!u.userId) throw new InputError('Entre para acessar o painel.', 401);
  const row = await db.prepare('SELECT user_id FROM admins WHERE user_id=?').bind(u.userId).first();
  if (!row) throw new InputError('Esta conta não tem acesso ao painel.', 403);
  return u;
}
function publicSiteOrigin(requestUrl: URL, configured?: string) {
  if (!configured) return requestUrl.origin;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password && parsed.pathname === '/' && !parsed.search && !parsed.hash) return parsed.origin;
  } catch { /* fall back to the actual request origin */ }
  return requestUrl.origin;
}
function crmConfig(env: Env, brand: Brand) {
  return brand === 'acha' ? { url: env.DESKCOMM_ACHA_URL, secret: env.DESKCOMM_ACHA_SECRET } : { url: env.DESKCOMM_CONSTRUALV_URL, secret: env.DESKCOMM_CONSTRUALV_SECRET };
}
export async function signPayload(raw: string, secret: string) {
  const enc = new TextEncoder(); const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(raw)))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export async function sendLead(db: DB, env: Env, id: string, fetcher: typeof fetch = fetch) {
  const row = await db.prepare('SELECT * FROM leads WHERE id=?').bind(id).first<any>();
  if (!row || row.status === 'sent') return;
  const cfg = crmConfig(env, row.brand);
  if (!cfg.url || !cfg.secret) throw new InputError('O DeskcommCRM ainda não está configurado. O contato está salvo no painel.', 503);
  if (!cfg.url.startsWith('https://')) throw new InputError('A integração exige um endereço HTTPS.', 503);
  // Claim this delivery: concurrent retries must not send the same submission twice.
  const claim = await db.prepare("UPDATE leads SET status='sending',attempts=attempts+1,error=NULL WHERE id=? AND status IN ('pending','error')").bind(id).run();
  if (!claim.meta.changes) return;
  try {
    const response = await fetcher(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', 'X-Deskcomm-Signature': await signPayload(row.payload, cfg.secret) }, body: row.payload, signal: AbortSignal.timeout(10000), redirect: 'manual' });
    if (!response.ok) throw new Error(`CRM respondeu HTTP ${response.status}.`);
    const confirmation: any = await response.json();
    if (!confirmation?.data?.lead_id && !confirmation?.lead_id) throw new Error('CRM não confirmou o registro.');
    await db.prepare("UPDATE leads SET status='sent',sent_at=?,error=NULL WHERE id=?").bind(new Date().toISOString(), id).run();
  } catch (err) {
    const message = err instanceof Error && /^CRM respondeu HTTP \d+\.$/.test(err.message) ? err.message : 'Não foi possível confirmar a entrega ao CRM.';
    await db.prepare("UPDATE leads SET status='error',error=? WHERE id=?").bind(message, id).run();
    const detail = err instanceof Error ? err.message.replaceAll(cfg.url, '[CRM]').replaceAll(cfg.secret, '[secret]').replace(/https?:\/\/\S+/g, '[service]').slice(0, 180) : 'unknown';
    console.error('crm.delivery_failed', { submissionId: id, reason: message, detail });
    throw new InputError(message, 502);
  }
}
export async function handleApi(req: Request, env: Env, ctx: Context): Promise<Response> {
  try {
    const url = new URL(req.url), path = url.pathname, db = env.DB;
    if (!db) return json({ error: 'O catálogo está temporariamente indisponível.' }, 503);
    if (path.startsWith('/api/auth/')) {
      const suffix = path.slice('/api/auth'.length);
      const allowed = req.method === 'GET' ? ['/get-session', '/ok'] : req.method === 'POST' ? ['/sign-in/email', '/sign-up/email', '/sign-out', '/change-password'] : [];
      if (!allowed.includes(suffix)) return json({ error: 'Rota não encontrada.' }, 404);
      const auth = panelAuth(db, env);
      if (!auth) return json({ error: 'O acesso do proprietário está em configuração.' }, 503);
      if (Number(req.headers.get('content-length') || 0) > 60_000) return json({ error: 'Solicitação muito grande.' }, 413);
      const authUrl = new URL(path + url.search, env.PANEL_ORIGIN);
      return await auth.handler(new Request(authUrl, req));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') checkOrigin(req);
    await seed(db);
    if (path === '/api/catalog' && req.method === 'GET') {
      const b = url.searchParams.get('brand') || 'acha'; if (!isBrand(b)) throw new InputError('Site inválido.');
      const { results } = await db.prepare("SELECT * FROM properties WHERE status='published' ORDER BY CASE json_extract(data, '$.type') WHEN 'casa' THEN 0 ELSE 1 END, id").all<Row>();
      const saved = await db.prepare('SELECT value FROM settings WHERE key=?').bind(`brand:${b}`).first<{ value: string }>();
      return json({ properties: results.map(hydrate).filter(p => p.brands.includes(b)).map(p => b === 'construalv' ? rentalListing(p) : p), settings: saved ? JSON.parse(saved.value) : defaultSettings(b) });
    }
    if (path === '/api/admin/session' && req.method === 'GET') {
      const passwordUser = await passwordIdentity(req, db, env);
      if (passwordUser) return json({ authenticated: true, authorized: true, canClaim: false, name: passwordUser.name, email: passwordUser.email, authMode: 'password' });
      const u = identity(req), count = await db.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>();
      const owner = u.userId ? await db.prepare('SELECT user_id FROM admins WHERE user_id=?').bind(u.userId).first() : null;
      return json({ authenticated: !!u.userId, authorized: !!owner, canClaim: !!u.userId && !count?.n && env.ALLOW_ADMIN_BOOTSTRAP === 'owner-private' && !!env.ADMIN_OWNER_EMAIL && u.email.toLowerCase() === env.ADMIN_OWNER_EMAIL.toLowerCase(), name: u.name, email: u.email });
    }
    if (path === '/api/admin/claim' && req.method === 'POST') {
      const u = identity(req); if (!u.userId || env.ALLOW_ADMIN_BOOTSTRAP !== 'owner-private' || !env.ADMIN_OWNER_EMAIL || u.email.toLowerCase() !== env.ADMIN_OWNER_EMAIL.toLowerCase()) throw new InputError('Inicialização indisponível.', 403);
      // Only enabled while this Site is owner-private. The first authorized owner is pinned permanently.
      await db.prepare('INSERT INTO admins (user_id,email,created_at) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM admins)').bind(u.userId, u.email, new Date().toISOString()).run();
      await authorize(req, db, env); return json({ ok: true });
    }
    if (path.startsWith('/api/admin/')) {
      await authorize(req, db, env);
      if (path === '/api/admin/properties' && req.method === 'GET') {
        const { results } = await db.prepare('SELECT * FROM properties ORDER BY updated_at DESC').all<Row>(); return json(results.map(hydrate));
      }
      if (path === '/api/admin/properties' && req.method === 'POST') {
        const p = validateProperty(await body(req)); const old = await db.prepare('SELECT id FROM properties WHERE id=?').bind(p.id).first();
        if (old) throw new InputError('Esta referência já existe.', 409);
        const fresh = { ...p, version: 1, updatedAt: new Date().toISOString() }; await insertProperty(db, fresh).run(); return json(fresh, 201);
      }
      const propMatch = path.match(/^\/api\/admin\/properties\/([a-z0-9-]+)$/);
      if (propMatch && req.method === 'PUT') {
        const p = validateProperty(await body(req)); if (p.id !== propMatch[1]) throw new InputError('Referência divergente.');
        const updatedAt = new Date().toISOString();
        const result = await db.prepare('UPDATE properties SET data=?,price_cents=?,price_visibility=?,status=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(JSON.stringify(p), p.priceCents, p.priceVisibility, p.status, updatedAt, p.id, p.version).run();
        if (!result.meta.changes) throw new InputError('Este imóvel foi alterado em outra sessão. Recarregue antes de salvar.', 409);
        return json({ ...p, version: p.version + 1, updatedAt });
      }
      if (path === '/api/admin/settings' && req.method === 'GET') {
        const { results } = await db.prepare("SELECT value FROM settings WHERE key LIKE 'brand:%'").all<{ value: string }>();
        return json({ brands: results.map(r => JSON.parse(r.value)), crm: { acha: !!(env.DESKCOMM_ACHA_URL && env.DESKCOMM_ACHA_SECRET), construalv: !!(env.DESKCOMM_CONSTRUALV_URL && env.DESKCOMM_CONSTRUALV_SECRET) } });
      }
      const settingsMatch = path.match(/^\/api\/admin\/settings\/(acha|construalv)$/);
      if (settingsMatch && req.method === 'PUT') {
        const brand = settingsMatch[1] as Brand, value = validateSettings(brand, await body(req));
        await db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(`brand:${brand}`, JSON.stringify(value)).run(); return json(value);
      }
      if (path === '/api/admin/leads' && req.method === 'GET') {
        const { results } = await db.prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT 200').all(); return json(results);
      }
      const retry = path.match(/^\/api\/admin\/leads\/([A-Za-z0-9_-]+)\/send$/);
      if (retry && req.method === 'POST') { await sendLead(db, env, retry[1]); return json({ ok: true }); }
      return json({ error: 'Rota não encontrada.' }, 404);
    }
    if (path === '/api/leads' && req.method === 'POST') {
      const v = await body(req);
      if (v.website) return json({ ok: true }, 202);
      if (!isBrand(v.brand)) throw new InputError('Site inválido.');
      const name = cleanText(v.name, 120, true), phone = cleanText(v.phone, 30, true).replace(/[\s()-]/g, ''), email = cleanText(v.email, 180), message = cleanText(v.message, 2000);
      if (!/^\+[1-9]\d{9,14}$/.test(phone)) throw new InputError('Informe o WhatsApp com país e DDD.');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError('Confira seu e-mail.');
      if (v.privacyConsent !== true) throw new InputError('Confirme o uso dos dados para responder ao seu contato.');
      const id = cleanText(v.externalId, 80, true); if (!/^[A-Za-z0-9_-]{16,80}$/.test(id)) throw new InputError('Identificação do envio inválida.');
      let property: Property | null = null;
      if (v.propertyId) {
        const r = await db.prepare("SELECT * FROM properties WHERE id=? AND status='published'").bind(cleanText(v.propertyId, 80)).first<Row>();
        if (!r || !(property = hydrate(r)).brands.includes(v.brand)) throw new InputError('Imóvel não encontrado.', 404);
      }
      let crmMessage = message;
      if (v.brand === 'construalv') {
        const catalog = property ? [property] : (await db.prepare("SELECT * FROM properties WHERE status='published'").all<Row>()).results.map(hydrate);
        const routed = rentalMessage({ ...v, message: '' }, catalog);
        if (routed && !message.startsWith(routed)) crmMessage = rentalMessage(v, catalog) || message;
        if (property) property = rentalListing(property);
      }
      const payload: Record<string, unknown> = { external_id: id, name, phone, ...(email ? { email } : {}), site_origem: v.brand === 'acha' ? 'acha-seu-imovel' : 'construalv', pagina_url: publicSiteOrigin(url, env.PUBLIC_SITE_ORIGIN) + (v.brand === 'acha' ? '/' : '/construalv') + (property ? `/imovel/${property.id}` : ''), tipo_interesse: ['visita', 'informacoes'].includes(v.interest) ? v.interest : 'informacoes', mensagem: crmMessage, privacidade_aceita: true, ...(property ? { imovel_id: property.id, imovel_titulo: property.title, ...(property.priceVisibility === 'show' ? { imovel_preco_centavos: property.priceCents } : {}) } : {}) };
      for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) { const value = v.utm?.[key]; if (typeof value === 'string') payload[key] = value.slice(0, 250); }
      const result = await db.prepare("INSERT OR IGNORE INTO leads (id,brand,property_id,payload,status,attempts,created_at) VALUES (?,?,?,?,'pending',0,?)").bind(id, v.brand, property?.id || null, JSON.stringify(payload), new Date().toISOString()).run();
      if (result.meta.changes && crmConfig(env, v.brand).url && crmConfig(env, v.brand).secret) ctx.waitUntil(sendLead(db, env, id).catch(() => {}));
      else if (result.meta.changes) console.warn('crm.delivery_pending_configuration', { brand: v.brand });
      return json({ ok: true, message: 'Seu interesse foi registrado. A equipe poderá consultar sua solicitação.' }, result.meta.changes ? 201 : 200);
    }
    return json({ error: 'Rota não encontrada.' }, 404);
  } catch (e) {
    if (e instanceof InputError) return json({ error: e.message }, e.status);
    console.error('API failure', e instanceof Error ? e.name : 'unknown');
    return json({ error: 'Não foi possível concluir a operação. Tente novamente.' }, 500);
  }
}
export default {
  async fetch(req: Request, env: Env, ctx: Context) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return handleApi(req, env, ctx);
    if (!env.ASSETS) return new Response('Assets unavailable', { status: 503 });
    // Serve the SPA entry directly for application routes; asset services may redirect extensionless paths.
    if (!url.pathname.match(/\.[a-z0-9]+$/)) return env.ASSETS.fetch(new Request(new URL('/', req.url), req));
    return env.ASSETS.fetch(req);
  },
};
