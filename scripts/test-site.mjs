import { installRouting, testRouting } from './test-routing.mjs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { siteGateway } from '../server/site-gateway.ts';
import { initialProperties } from '../server/catalog.ts';
const db = new PGlite({ extensions: { pgcrypto } });
const hash = (s) => createHash('sha256').update(s).digest('hex');
const origin = 'https://test.local',
  owner = 'owner@example.com',
  token = 'e'.repeat(64);
try {
  await db.exec(`create schema extensions;create extension pgcrypto with schema extensions;
create schema imoveis_web;create role anon;create role authenticated;
create table public.webhook_sources(id uuid,organization_id uuid,kind text,path_token text,is_active boolean,secret_encrypted bytea);
create function public.fn_decrypt_oauth(b bytea) returns text language sql as $$select 'test-signer'::text$$;
insert into public.webhook_sources values ('7abf83eb-fbc1-4fe5-9e93-516670bd4439','bccce3d7-9537-48a6-bb6c-60cafd9dcf35','lead_capture','test-path',true,'testdata');`);
  await db.exec(readFileSync('ops/site.sql', 'utf8').replace('__SITE_SHA256__', hash('test')));
  await installRouting(db);
  const query = async (sql, args) => (await db.query(sql, args)).rows[0];
  await query("insert into imoveis_web.conta(email,codigo,validade) values ($1,$2,now()+interval '1 hour')", [
    owner,
    hash(token),
  ]);
  for (const brand of ['acha', 'construalv'])
    await query('insert into imoveis_web.config values ($1,$2)', [brand, JSON.stringify({ brand })]);
  const rpc = async (action, data) => {
    try {
      const response = (
        await query('select public.imoveis_site($1::text,$2::jsonb) as result', [
          action,
          JSON.stringify(data),
        ])
      ).result;
      if (response?.denied) throw new Error('denied');
      return response;
    } catch (e) {
      throw e;
    }
  };
  await assert.rejects(rpc('catalog', { brand: 'acha' }));
  await db.exec(`set request.headers='{"x-site-key":"test"}'`);
  let cookie = '',
    delivered = 0;
  const call = async (route, data, status = 200, method = data ? 'POST' : 'GET') => {
    const r = await siteGateway(
      new Request(origin + '/api/gateway?route=' + route, {
        method,
        headers: { origin, cookie, 'content-type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      }),
      rpc,
      async (url, opt) => {
        assert.equal(url, 'https://deskcomm-imoveis.vercel.app/api/v1/webhooks/in/test-path');
        assert.equal(opt.headers['x-deskcomm-signature'].length, 64);
        assert.match(JSON.parse(opt.body).mensagem, /^\[Locação \| Araraquara\/SP\]/);
        assert.equal(new URL(JSON.parse(opt.body).pagina_url).pathname, '/construalv/imovel/casa-araraquara');
        delivered++;
        if (delivered === 1) return Response.json({}, { status: 503 });
        return Response.json({ data: { lead_id: 'test' } });
      },
    );
    const body = await r.json();
    assert.equal(r.status, status, route + ': ' + JSON.stringify(body).slice(0, 100));
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    return body;
  };
  await call('admin/properties', null, 401);
  await call(
    'auth/reset-password',
    { token, email: 'other@example.com', newPassword: 'TestPassword-123' },
    400,
  );
  const first = { token, email: owner, newPassword: 'TestPassword-123' };
  await call('auth/reset-password', first);
  const c1 = cookie;
  await call('auth/reset-password', first, 400);
  assert.equal((await call('admin/session')).authorized, true);
  // Only a verified identity pre-registered in the panel is admitted.
  const partner = 'partner@example.test';
  const googleSession = hash('partner-session');
  assert.equal(await rpc('google', {email: partner, newSession: googleSession}), false);
  await query('insert into imoveis_web.conta(email) values ($1)', [partner]);
  assert.equal(await rpc('google', {email: partner, newSession: googleSession}), true);
  const info = await rpc('session', {session: googleSession});
  assert.equal(info.email, partner);
  assert.equal(info.authMode, 'google');
  assert.equal((await call('admin/session')).email, owner);
  assert.equal((await rpc('credentials', {session: googleSession})).hash, null);
  assert.deepEqual(await rpc('credentials', {session: hash('unknown')}), {});
  assert.equal((await rpc('credentials', {email: partner})).revision, 0);
  const p = initialProperties[0];
  const created = await call('admin/properties', { ...p, priceVisibility: 'show', priceCents: 10000 }, 201);
  assert.equal((await call('catalog&brand=construalv')).properties[0].priceCents, null);
  assert.equal((await call('catalog&brand=acha')).properties[0].priceCents, 10000);
  await call('admin/properties', { ...p }, 409);
  const lead = {
    brand: 'construalv',
    propertyId: p.id,
    name: 'Teste',
    phone: '+5511000000000',
    externalId: 'example-test-not-real',
    interest: 'visita',
    privacyConsent: true,
  };
  await call('leads', lead, 201);
  assert.equal(delivered, 1);
  await call('leads', lead);
  assert.equal(delivered, 1);
  assert.equal((await call('admin/leads'))[0].status, 'error');
  await call('admin/leads/' + lead.externalId + '/send', {});
  assert.equal(delivered, 2);
  assert.equal((await call('admin/leads'))[0].status, 'sent');
  const update = (listing, changes) =>
    call('admin/properties/' + listing.id, { ...listing, ...changes }, 200, 'PUT');
  await call('admin/properties/' + p.id, { ...created, images: ['https://', p.images[0]] }, 400, 'PUT');
  const hidden = await update(created, { priceVisibility: 'on_request' });
  // Exercise the SQL directly to ensure the HTTP projection cannot hide a database regression.
  assert.equal((await rpc('catalog', { brand: 'acha' })).properties[0].priceCents, null);
  assert.equal((await call('admin/properties'))[0].priceCents, 10000);
  const rental = await update(hidden, { brands: ['construalv'], priceVisibility: 'show', priceCents: 225000 });
  assert.equal((await rpc('catalog', { brand: 'construalv' })).properties[0].priceCents, 225000);
  const privateRent = await update(rental, { priceVisibility: 'on_request' });
  assert.equal((await rpc('catalog', { brand: 'construalv' })).properties[0].priceCents, null);
  assert.equal((await call('admin/properties'))[0].priceCents, 225000);
  const edit = { ...privateRent, status: 'archived' };
  await call('admin/properties/' + p.id, edit, 200, 'PUT');
  await call('admin/properties/' + p.id, edit, 409, 'PUT');
  assert.equal((await call('catalog&brand=acha')).properties.length, 0);
  assert.equal((await call('catalog&brand=construalv')).properties.length, 0);
  assert.equal((await call('admin/properties')).length, 1);
  await testRouting({ call, query, rpc, p });
  const cfg = {
    brand: 'acha',
    whatsapp: '',
    musicEnabled: false,
    musicProvider: 'spotify',
    playlistUrl: '',
    musicTitle: 'Teste',
  };
  await call('admin/settings/acha', cfg, 200, 'PUT');
  assert.equal((await call('admin/settings')).brands[0].musicTitle, 'Teste');
  await call('auth/change-password', {
    currentPassword: first.newPassword,
    newPassword: 'other-password-test',
  });
  assert.equal((await rpc('session', {session: googleSession})).email, partner);
  const rotated = hash('partner-changed');
  assert.equal(await rpc('change', {
    session: googleSession, hash: hash('partner-password'), revision: 0, newSession: rotated,
  }), true);
  assert.equal((await rpc('session', {session: googleSession})).authorized, false);
  assert.equal((await rpc('session', {session: rotated})).email, partner);
  assert.equal((await call('admin/session')).email, owner);
  assert.equal(await rpc('request', {email: partner, digest: hash('recovery')}), true);
  assert.equal(await rpc('activate', {email: owner, digest: hash('recovery'), hash: hash('test'), newSession: hash('other')}), false);
  assert.equal(await rpc('activate', {email: partner, digest: hash('recovery'), hash: hash('new'), newSession: hash('accepted')}), true);
  assert.equal((await rpc('session', {session: rotated})).authorized, false);
  assert.equal((await call('admin/session')).email, owner);
  await query('delete from imoveis_web.conta where email=$1', [partner]);
  assert.equal((await rpc('session', {session: hash('accepted')})).authorized, false);
  assert.equal((await call('admin/session')).email, owner);
  cookie = c1;
  assert.equal((await call('admin/session')).authorized, false);
  await call('auth/sign-in/email', { email: owner, password: first.newPassword }, 401);
  await call('auth/sign-in/email', { email: owner, password: 'other-password-test' });
  await call('auth/sign-out', {});
  assert.equal((await call('admin/session')).authorized, false);
  // Exercise the real JWT verifier and DB with a local issuer key. No external requests.
  await db.exec('delete from imoveis_web.limite');
  await query('insert into imoveis_web.conta(email) values ($1)', [partner]);
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  const previousFetch = globalThis.fetch;
  const previousClient = process.env.SITE_GOOGLE_CLIENT_ID;
  process.env.SITE_GOOGLE_CLIENT_ID = 'panel-test';
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://www.googleapis.com/oauth2/v3/certs');
    return Response.json({keys: [{...jwk, kid: 'test'}]});
  };
  try {
    async function verifyGoogle(email, status = 200, verified = true) {
      const {google} = await call('auth/options');
      const credential = await new SignJWT({ email, email_verified: verified, nonce: google.nonce })
        .setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuedAt().setExpirationTime('2m')
        .setIssuer('https://accounts.google.com').setSubject('subject').setAudience(google.clientId)
        .sign(privateKey);
      return call('auth/google-recovery', { credential, email: owner }, status);
    }
    await verifyGoogle('unknown@example.test', 401);
    await verifyGoogle(partner, 401, false);
    const reset = { email: partner, googleRecovery: true, newPassword: 'my-new-panel-password' };
    await verifyGoogle(partner);
    await query("update imoveis_web.conta set expira=now()-interval '1 minute' where email=$1", [partner]);
    await call('auth/reset-password', reset, 400);
    assert.deepEqual(await verifyGoogle(partner), { email: partner });
    assert.equal((await call('admin/session')).authorized, false);
    const proof = cookie;
    await call('auth/reset-password', {...reset, email: owner}, 400);
    await call('auth/reset-password', reset);
    assert.equal((await call('admin/session')).email, partner);
    cookie = proof;
    await call('auth/reset-password', reset, 400);
    await db.exec('delete from imoveis_web.limite');
    cookie = '';
    await call('auth/sign-in/email', { email: partner, password: reset.newPassword });
    assert.equal((await call('admin/session')).email, partner);
    assert.equal((await rpc('credentials', { email: owner })).revision, 2);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousClient === undefined) delete process.env.SITE_GOOGLE_CLIENT_ID;
    else process.env.SITE_GOOGLE_CLIENT_ID = previousClient;
  }
  console.log(
    'PASS verified Google recovery, first password login, expiry, independent panel administrators, Google allowlist, scoped session revocation, database authorization, one-time activation, password rotation, sessions, brand visibility, prices, listings, conflicts, settings, routing, idempotency, signed webhook + retry.',
  );
} finally {
  await db.close();
}
