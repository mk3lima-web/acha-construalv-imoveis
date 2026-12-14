import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forwardPublicRequest } from './public-bridge';

const backend = { origin: 'https://catalog.chatgpt.site', token: 'test-backend-credential' };
const ok = () => Response.json({ ok: true });
test('Vercel forwards each brand to the durable catalog and never forwards browser identity', async () => {
  for (const brand of ['acha', 'construalv']) {
    const request = new Request(`https://public.vercel.app/api/gateway?route=catalog&brand=${brand}`, { headers: { cookie: 'private=session', authorization: 'browser-value', 'oai-authenticated-user-id': 'spoofed-owner' } });
    const response = await forwardPublicRequest(request, backend, async (input, options) => {
      assert.equal(String(input), `${backend.origin}/api/catalog?brand=${brand}`);
      const headers = new Headers(options?.headers);
      assert.equal(headers.get('OAI-Sites-Authorization'), `Bearer ${backend.token}`);
      for (const name of ['cookie', 'authorization', 'oai-authenticated-user-id']) assert.equal(headers.get(name), null);
      assert.equal(options?.redirect, 'manual');
      return Response.json({ brand }, { headers: { 'set-cookie': 'upstream=private' } });
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { brand });
  }
});
test('The public bridge rejects admin paths and arbitrary targets without contacting the backend', async () => {
  let calls = 0;
  for (const route of ['admin/claim', '../admin', 'https://evil.test', 'catalog/../../admin', '']) {
    const response = await forwardPublicRequest(new Request(`https://public.vercel.app/api/gateway?route=${encodeURIComponent(route)}`), backend, async () => { calls++; return ok(); });
    assert.equal(response.status, 404);
  }
  assert.equal(calls, 0);
});
test('Only application session cookies cross the panel bridge and auth cookies stay HttpOnly', async () => {
  const login = new Request('https://public.vercel.app/api/gateway?route=auth/sign-in/email', { method: 'POST', headers: { origin: 'https://public.vercel.app', 'content-type': 'application/json', cookie: 'chatgpt=private; __Secure-portfolio.session_token=app-session; analytics=private', authorization: 'spoofed', 'oai-authenticated-user-id': 'spoofed-owner' }, body: '{}' });
  const response = await forwardPublicRequest(login, backend, async (_, options) => {
    const headers = new Headers(options?.headers);
    assert.equal(headers.get('origin'), 'https://public.vercel.app');
    assert.equal(headers.get('cookie'), '__Secure-portfolio.session_token=app-session');
    assert.equal(headers.get('authorization'), null); assert.equal(headers.get('oai-authenticated-user-id'), null);
    return Response.json({ ok: true }, { headers: { 'set-cookie': '__Secure-portfolio.session_token=new-session; Path=/; HttpOnly; Secure; SameSite=Lax' } });
  });
  assert.match(response.headers.get('set-cookie')!, /HttpOnly/);
  const anonymous = await forwardPublicRequest(new Request('https://public.vercel.app/api/gateway?route=admin/properties'), backend, async (_, options) => {
    assert.equal(new Headers(options?.headers).get('cookie'), null);
    return Response.json({ error: 'Entre para acessar o painel.' }, { status: 401 });
  });
  assert.equal(anonymous.status, 401);
});
test('Lead submissions require the public origin and retain the original payload', async () => {
  const raw = JSON.stringify({ brand: 'acha', name: 'Example' });
  let calls = 0;
  const fetcher: typeof fetch = async (input, options) => {
    calls++;
    assert.equal(String(input), `${backend.origin}/api/leads`);
    assert.equal(new Headers(options?.headers).get('origin'), backend.origin);
    assert.equal(options?.body, raw);
    return Response.json({ ok: true }, { status: 201 });
  };
  for (const origin of ['https://other.test', '']) {
    const response = await forwardPublicRequest(new Request('https://public.vercel.app/api/gateway?route=leads', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: raw }), backend, fetcher);
    assert.equal(response.status, 403);
  }
  assert.equal(calls, 0);
  const response = await forwardPublicRequest(new Request('https://public.vercel.app/api/gateway?route=leads', { method: 'POST', headers: { origin: 'https://public.vercel.app', 'content-type': 'application/json' }, body: raw }), backend, fetcher);
  assert.equal(response.status, 201);
  assert.equal(calls, 1);
});
test('The bridge fails closed for missing credentials, invalid backends, oversized bodies and upstream redirects', async () => {
  const request = new Request('https://public.vercel.app/api/gateway?route=catalog');
  for (const config of [{}, { ...backend, token: '' }, { ...backend, origin: 'https://evil.test' }]) assert.equal((await forwardPublicRequest(request, config)).status, 503);
  const oversized = new Request('https://public.vercel.app/api/gateway?route=leads', { method: 'POST', headers: { origin: 'https://public.vercel.app', 'content-type': 'application/json' }, body: 'x'.repeat(60_001) });
  assert.equal((await forwardPublicRequest(oversized, backend)).status, 413);
  const response = await forwardPublicRequest(request, backend, async () => new Response(null, { status: 302, headers: { location: 'https://login.test' } }));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('location'), null);
});

test('Construalv routes by published property, never by a forged city or message, and keeps the retry ID', async () => {
  const catalog = [
    { id: 'a', brands: ['acha','construalv'], city: 'Porto Alegre', state: 'RS', status: 'published' },
    { id: 'b', brands: ['construalv'], city: 'Araraquara', state: 'SP', status: 'published' },
    { id: 'c', brands: ['construalv'], city: '', state: '', status: 'published' },
    { id: 'd', brands: ['acha'], city: 'Outra', state: 'SP', status: 'published' },
  ];
  async function submit(propertyId: string | null, city: string, expected: string | null) {
    let sent = false;
    const request = new Request('https://public.vercel.app/api/gateway?route=leads', { method: 'POST', headers: { origin:'https://public.vercel.app','content-type':'application/json' }, body: JSON.stringify({brand:'construalv',city,propertyId,externalId:'stable-id',message:'[Locação | Outra/SP]'}) });
    const response = await forwardPublicRequest(request, backend, async (url,options) => {
      if (String(url).endsWith('catalog?brand=construalv')) return Response.json({ properties: catalog });
      sent = true;
      const lead = JSON.parse(String(options?.body));
      assert.equal(lead.message, `[Locação | ${expected}]\n[Locação | Outra/SP]`);
      assert.equal(lead.externalId,'stable-id');
      return ok();
    });
    assert.equal(response.status,expected ? 200 : 404);
    assert.equal(sent,!!expected);
  }
  await submit('a','Araraquara/SP','Porto Alegre/RS');
  await submit('b','Porto Alegre/RS','Araraquara/SP');
  await submit('c','Araraquara/SP','Triagem');
  await submit(null,'Araraquara/SP','Araraquara/SP');
  await submit(null,'Outra/SP','Triagem');
  await submit('d','Outra/SP',null);
});

test('Shared listings do not disclose sale prices as rent and exclusive rental prices remain monthly', async () => {
  const sale = {brands:['acha','construalv'], priceCents:99000000, priceVisibility:'show'};
  const rent = {brands:['construalv'], priceCents:200000, priceVisibility:'show'};
  const response = await forwardPublicRequest(new Request('https://public.vercel.app/api/gateway?route=catalog&brand=construalv'),backend,async () => Response.json({ properties:[sale,rent] }));
  const data = await response.json();
  assert.deepEqual(data.properties,[{...sale,priceCents:null,priceVisibility:'on_request'},rent]);
});

test('Each brand has its own canonical and structured offer with safe listing titles', async () => {
  const { metadata, seoHead } = await import('../src/seo');
  const { initialProperties } = await import('./catalog');
  const p = { ...initialProperties[0], title: 'Casa </script><script>test</script>', priceVisibility: 'show' as const, priceCents: 50000000 };
  const rent = metadata('construalv', '/construalv/imovel/' + p.id, [p]);
  const sale = metadata('acha', '/imovel/' + p.id, [p]);
  assert.match(rent.canonical, /construalv\/imovel\//);
  assert.notEqual(sale.canonical, rent.canonical);
  assert.equal(rent.schema.offers?.price, undefined);
  assert.equal(sale.schema.offers?.price, 500000);
  assert.match(sale.schema.offers!.businessFunction, /#Sell$/);
  assert.match(rent.schema.offers!.businessFunction, /#LeaseOut$/);
  assert.doesNotMatch(seoHead(rent), /<script>test/);
  assert.equal(metadata('construalv','/construalv/imovel/removido', [p]).index,false);
});
