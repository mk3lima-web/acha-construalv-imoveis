import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import worker, { handleApi, sendLead, signPayload, type Env } from './app';
import { sqliteAdapter } from './sqlite';
import { amountToCents } from '../src/api';
function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  for (const name of readdirSync('drizzle').filter(s => s.endsWith('.sql')).sort()) sqlite.exec(readFileSync(`drizzle/${name}`, 'utf8'));
  const env: Env = { DB: sqliteAdapter(sqlite), ALLOW_ADMIN_BOOTSTRAP: 'owner-private', ADMIN_OWNER_EMAIL: 'owner@example.com' };
  const call = (path: string, method = 'GET', value?: any, user: 'owner' | 'other' | null = null, overrides: Partial<Env> = {}) => {
    const headers = new Headers({ origin: 'https://site.test' });
    if (user) { headers.set('oai-authenticated-user-id', user); headers.set('oai-authenticated-user-email', `${user}@example.com`); }
    if (value !== undefined) headers.set('content-type', 'application/json');
    return handleApi(new Request(`https://site.test${path}`, { method, headers, ...(value !== undefined ? { body: JSON.stringify(value) } : {}) }), { ...env, ...overrides }, { waitUntil: p => { p.catch(() => {}); } });
  };
  return { sqlite, env, call, claim: () => call('/api/admin/claim', 'POST', {}, 'owner') };
}
test('Only the configured owner can initialize and edit the panel', async () => {
  const f = fixture(); assert.equal((await f.call('/api/admin/properties')).status, 401);
  assert.equal((await f.call('/api/admin/claim', 'POST', {}, 'other')).status, 403);
  assert.equal((await f.claim()).status, 200);
  assert.equal((await f.call('/api/admin/claim', 'POST', {}, 'other')).status, 403);
  assert.equal((await f.call('/api/admin/properties', 'GET', undefined, 'other')).status, 403);
  assert.equal((await f.call('/api/admin/properties', 'GET', undefined, 'owner')).status, 200);
  f.sqlite.close();
});
test('Sale price persists only on Acha and concurrent stale writes are rejected', async () => {
  const f = fixture(); await f.claim();
  const p = (await (await f.call('/api/admin/properties', 'GET', undefined, 'owner')).json())[0];
  const body = { ...p, priceCents: 123456789, priceVisibility: 'show' };
  assert.equal((await f.call(`/api/admin/properties/${p.id}`, 'PUT', body, 'owner')).status, 200);
  for (const brand of ['acha', 'construalv']) { const c = await (await f.call(`/api/catalog?brand=${brand}`)).json(); assert.equal(c.properties.find((v: any) => v.id === p.id).priceCents, brand === 'acha' ? 123456789 : null); }
  assert.equal((await f.call(`/api/admin/properties/${p.id}`, 'PUT', body, 'owner')).status, 409);
  const persisted = f.sqlite.prepare('SELECT price_cents,version FROM properties WHERE id=?').get(p.id);
  assert.equal(persisted?.price_cents, 123456789); assert.equal(persisted?.version, 2);
  f.sqlite.close();
});
test('Public visitors cannot mutate prices and invalid public prices fail', async () => {
  const f = fixture(); await f.claim(); const c = await (await f.call('/api/catalog')).json(); const p = c.properties[0];
  assert.equal((await f.call(`/api/admin/properties/${p.id}`, 'PUT', { ...p, priceCents: 1 })).status, 401);
  for (const priceCents of [0, -100, 1.2, null]) assert.equal((await f.call(`/api/admin/properties/${p.id}`, 'PUT', { ...p, priceVisibility: 'show', priceCents }, 'owner')).status, 400);
  f.sqlite.close();
});
test('A recorded interest survives absent CRM and repeated submissions do not duplicate it', async () => {
  const f = fixture();
  const v = { externalId: 'submission-1234567890', brand: 'acha', propertyId: 'casa-araraquara', name: 'Pessoa de teste', phone: '+5551999999999', message: 'Gostaria de visitar.', privacyConsent: true, interest: 'visita', priceCents: 1 };
  assert.equal((await f.call('/api/leads', 'POST', v)).status, 201);
  assert.equal((await f.call('/api/leads', 'POST', v)).status, 200);
  const rows = f.sqlite.prepare('SELECT * FROM leads').all(); assert.equal(rows.length, 1); assert.equal(rows[0].status, 'pending');
  const payload = JSON.parse(rows[0].payload as string); assert.equal(payload.imovel_id, v.propertyId); assert.equal(payload.imovel_preco_centavos, undefined);
  await assert.rejects(() => sendLead(f.env.DB!, f.env, v.externalId), /ainda não está configurado/);
  assert.equal((await f.call('/api/leads', 'POST', { ...v, externalId: 'another-123456789', privacyConsent: false })).status, 400);
  f.sqlite.close();
});
test('Webhook delivery signs exact bytes and records server confirmation', async () => {
  const f = fixture(); await f.call('/api/leads', 'POST', { externalId: 'delivery-1234567890', brand: 'construalv', propertyId: 'casa-teresopolis', name: 'Pessoa', phone: '+5551999999999', privacyConsent: true });
  const raw = (f.sqlite.prepare('SELECT payload FROM leads').get()?.payload as string);
  assert.equal(JSON.parse(raw).mensagem, '[Locação | Porto Alegre/RS]');
  let calls = 0;
  const fakeFetch: typeof fetch = async (url, init) => { calls++; assert.equal(url, 'https://crm.example.com/api/v1/webhooks/in/token1234'); assert.equal(init?.body, raw); assert.equal(new Headers(init?.headers).get('x-deskcomm-signature'), createHmac('sha256', 'test-secret').update(raw).digest('hex')); return new Response('{"data":{"lead_id":"ok"}}', { status: 200 }); };
  const env = { ...f.env, DESKCOMM_CONSTRUALV_URL: 'https://crm.example.com/api/v1/webhooks/in/token1234', DESKCOMM_CONSTRUALV_SECRET: 'test-secret' };
  await sendLead(f.env.DB!, env, 'delivery-1234567890', fakeFetch); await sendLead(f.env.DB!, env, 'delivery-1234567890', fakeFetch);
  assert.equal(calls, 1); assert.equal(f.sqlite.prepare('SELECT status FROM leads').get()?.status, 'sent');
  f.sqlite.close();
});
test('CRM errors preserve the lead for an explicit retry', async () => {
  const f = fixture(); await f.call('/api/leads', 'POST', { externalId: 'failure-1234567890', brand: 'acha', name: 'Pessoa', phone: '+5551999999999', privacyConsent: true });
  await assert.rejects(() => sendLead(f.env.DB!, { ...f.env, DESKCOMM_ACHA_URL: 'https://crm.example.com/in/token', DESKCOMM_ACHA_SECRET: 'test' }, 'failure-1234567890', async () => new Response('Unavailable', { status: 503 })), /HTTP 503/);
  const row = f.sqlite.prepare('SELECT status,attempts FROM leads').get(); assert.equal(row?.status, 'error'); assert.equal(row?.attempts, 1);
  f.sqlite.close();
});
test('Playlist configuration persists, rejects arbitrary embeds and keeps provider disabled until selected', async () => {
  const f = fixture(); await f.claim(); const c = await (await f.call('/api/catalog')).json();
  assert.equal(c.settings.musicEnabled, false);
  const s = { ...c.settings, musicEnabled: true, musicProvider: 'spotify', playlistUrl: 'https://open.spotify.com/playlist/37i9dQZF1DWWEJlAGA9gs0' };
  assert.equal((await f.call('/api/admin/settings/acha', 'PUT', s, 'owner')).status, 200);
  const next = await (await f.call('/api/catalog')).json(); assert.equal(next.settings.playlistId, '37i9dQZF1DWWEJlAGA9gs0');
  assert.equal((await f.call('/api/admin/settings/acha', 'PUT', { ...s, playlistUrl: 'https://evil.test/playlist/script' }, 'owner')).status, 400);
  f.sqlite.close();
});
test('Cross-origin edits are refused before authorization', async () => {
  const f = fixture();
  const r = await handleApi(new Request('https://site.test/api/admin/claim', { method: 'POST', headers: { origin: 'https://other.test' } }), f.env, { waitUntil() {} });
  assert.equal(r.status, 403); f.sqlite.close();
});
test('BRL input is converted to integer cents without rounding away centavos', () => {
  assert.equal(amountToCents('1.234.567,89'), 123456789); assert.equal(amountToCents('850000'), 85000000); assert.equal(amountToCents('850.000,5'), 85000050); assert.equal(amountToCents(''), null);
  assert.throws(() => amountToCents('850,000')); assert.throws(() => amountToCents('abc'));
});

test('Direct links to both brands, property details and admin serve the app without an asset redirect', async () => {
  for (const path of ['/construalv', '/admin', '/imovel/casa-araraquara', '/construalv/imovel/casa-teresopolis']) {
    const response = await worker.fetch(new Request('https://site.test'+path), { ASSETS: { fetch: async req => new URL(req.url).pathname === '/' ? new Response('<!doctype html><div id="root"></div>', { headers: { 'content-type': 'text/html' } }) : new Response(null, { status: 307, headers: { location: '/' } }) } }, { waitUntil() {} });
    assert.equal(response.status, 200); assert.match(await response.text(), /id="root"/);
  }
});

test('Lead attribution uses the configured public Vercel URL for both brands and rejects malformed origin configuration', async () => {
  const f = fixture();
  for (const brand of ['acha', 'construalv']) {
    const id = `canonical-origin-${brand}-123456`;
    const response = await f.call('/api/leads', 'POST', { externalId: id, brand, name: 'Teste', phone: '+5551999999999', privacyConsent: true }, null, { PUBLIC_SITE_ORIGIN: 'https://acha-construalv-imoveis.vercel.app' });
    assert.equal(response.status, 201);
    const payload = JSON.parse(f.sqlite.prepare('SELECT payload FROM leads WHERE id=?').get(id)?.payload as string);
    assert.equal(payload.pagina_url, `https://acha-construalv-imoveis.vercel.app${brand === 'acha' ? '/' : '/construalv'}`);
  }
  const id = 'canonical-malformed-123456';
  assert.equal((await f.call('/api/leads', 'POST', { externalId: id, brand: 'acha', name: 'Teste', phone: '+5551999999999', privacyConsent: true }, null, { PUBLIC_SITE_ORIGIN: 'https://user:private@other.test' })).status, 201);
  const payload = JSON.parse(f.sqlite.prepare('SELECT payload FROM leads WHERE id=?').get(id)?.payload as string);
  assert.equal(payload.pagina_url, 'https://site.test/');
  f.sqlite.close();
});

test('On-request prices stay editable but never reach the public catalog', async () => {
  const f = fixture();
  try {
    await f.claim();
    const admin = async () => (await (await f.call('/api/admin/properties', 'GET', undefined, 'owner')).json())[0];
    for (const brand of ['acha', 'construalv']) {
      for (const visibility of ['show', 'on_request']) {
        const before = await admin();
        const update = { ...before, brands: [brand], priceVisibility: visibility, priceCents: 225000 };
        assert.equal((await f.call('/api/admin/properties/' + before.id, 'PUT', update, 'owner')).status, 200);
        const items = (await (await f.call('/api/catalog?brand=' + brand)).json()).properties;
        assert.equal(items.find((item: {id: string}) => item.id === before.id).priceCents, visibility === 'show' ? 225000 : null);
        assert.equal((await admin()).priceCents, 225000);
      }
    }
  } finally { f.sqlite.close(); }
});

test('Incomplete media is refused on save and legacy metadata uses a safe, brand-specific cover', async () => {
  const { validateProperty } = await import('./validation');
  const { metadata } = await import('../src/seo');
  const { initialProperties } = await import('./catalog');
  const listing = initialProperties[0];
  const valid = '/assets/casa-teresopolis-hero.webp';
  for (const bad of ['https://', 'https://a b', 'https:///', '/assets/']) {
    assert.throws(() => validateProperty({ ...listing, images: [bad, valid] }), /HTTPS/);
  }
  assert.doesNotThrow(() => validateProperty({ ...listing, images: [valid, 'https://example.org/foto.jpg'] }));
  for (const brand of ['acha', 'construalv'] as const) {
    const base = brand === 'acha' ? '' : '/construalv';
    for (const path of [base || '/', base + '/imoveis', base + '/imovel/' + listing.id]) {
      const meta = (images: string[]) => metadata(brand, path, [{ ...listing, images }]);
      assert.equal(new URL(meta(['https://', valid]).image).pathname, valid);
      assert.equal(new URL(meta(['https://']).image).pathname, '/marcas/' + brand + '/logo-azul.png');
    }
  }
});

test('Gateway projects prices and usable photos even for catalog data from older servers', async () => {
  const { siteCatalog } = await import('./site-db');
  const { initialProperties } = await import('./catalog');
  for (const brand of ['acha','construalv'] as const) {
    const item = { ...initialProperties[0], brands: [brand], priceVisibility: 'on_request', priceCents: 225000, images: ['https://', '/assets/living.webp'] };
    const { properties } = await siteCatalog(brand, async () => ({ properties: [item, { ...item, images: [] }] }));
    assert.equal(properties[0].priceCents, null);
    assert.deepEqual(properties[0].images, ['/assets/living.webp']);
    assert.deepEqual(properties[1].images, ['/marcas/' + brand + '/logo-azul.png']);
    assert.equal(item.priceCents, 225000);
  }
});

test('CRM links match the public routes for each brand and use a single slash', async () => {
  const f = fixture();
  try {
    for (const brand of ['acha', 'construalv']) {
      const externalId = 'property-canonical-' + brand;
      const lead = { externalId, brand, propertyId: 'casa-araraquara', name: 'Teste', phone: '+5551999999999', privacyConsent: true };
      const res = await f.call('/api/leads', 'POST', lead);
      assert.equal(res.status, 201);
      const stored = f.sqlite.prepare('SELECT payload FROM leads WHERE id=?').get(externalId);
      const path = brand === 'acha' ? '/imovel/casa-araraquara' : '/construalv/imovel/casa-araraquara';
      assert.equal(JSON.parse(stored?.payload as string).pagina_url, 'https://site.test' + path);
    }
  } finally { f.sqlite.close(); }
});

test('Catalog failures are readable in Portuguese and a retry can succeed', async () => {
  const { api } = await import('../src/api');
  const original = globalThis.fetch;
  try {
    for (const response of [
      new Response('<html>Indisponível</html>', { status: 503, headers: { 'content-type': 'text/html' } }),
      new Response('{', { headers: { 'content-type': 'application/json' } }),
      new Response('', { status: 502 }),
    ]) {
      globalThis.fetch = async () => response;
      await assert.rejects(api('/api/catalog?brand=acha'), /Não foi possível carregar o catálogo/);
    }
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(api('/api/catalog?brand=construalv'), /Não foi possível carregar o catálogo/);
    globalThis.fetch = async () => Response.json({ properties: [] });
    assert.deepEqual(await api('/api/catalog?brand=acha'), { properties: [] });
    globalThis.fetch = async () => Response.json({ error: 'Confira o telefone.' }, { status: 400 });
    await assert.rejects(api('/api/leads'), /Confira o telefone/);
  } finally { globalThis.fetch = original; }
});
