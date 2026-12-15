import { isDeleted } from '../src/panelData.js';
import { rentalMessage } from './rental-lead.js';
import { publicPrice } from '../src/listing.js';
import type { Property } from '../src/types.js';
type Backend = { origin?: string; token?: string };
const json = (error: string, status: number, extra: HeadersInit = {}) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });
const authGet = ['auth/get-session', 'auth/ok'];
const authPost = ['auth/sign-in/email', 'auth/sign-up/email', 'auth/sign-out', 'auth/change-password'];
function permitted(route: string, method: string) {
  if (route === 'catalog') return method === 'GET';
  if (route === 'leads') return method === 'POST';
  if (authGet.includes(route)) return method === 'GET';
  if (authPost.includes(route)) return method === 'POST';
  if (['admin/session', 'admin/properties', 'admin/leads', 'admin/settings'].includes(route) && method === 'GET') return true;
  if (route === 'admin/properties' && method === 'POST') return true;
  if (/^admin\/properties\/[a-z0-9-]{3,80}$/.test(route) && method === 'PUT') return true;
  if (/^admin\/settings\/(acha|construalv)$/.test(route) && method === 'PUT') return true;
  return /^admin\/leads\/[A-Za-z0-9_-]{16,80}\/send$/.test(route) && method === 'POST';
}

// Vercel hosts the public login and panel. D1 retains the catalog and Better Auth
// sessions; every administrative operation is authorized by the backend.
export async function forwardPublicRequest(request: Request, backend: Backend, fetcher: typeof fetch = fetch): Promise<Response> {
  const incoming = new URL(request.url);
  const route = incoming.searchParams.get('route') || '';
  if (!permitted(route, request.method)) return json('Rota não encontrada.', 404);
  const writes = !['GET', 'HEAD'].includes(request.method), auth = route.startsWith('auth/');
  if (writes) {
    if (request.headers.get('origin') !== incoming.origin) return json('Origem da solicitação inválida.', 403);
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return json('Envie dados em JSON.', 415);
  }
  let origin: URL;
  try {
    origin = new URL(backend.origin || '');
    if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.chatgpt.site') || origin.username || origin.password || origin.port || origin.pathname !== '/' || origin.search || origin.hash) throw new Error();
  } catch { return json('O serviço ainda não está configurado.', 503); }
  if (!backend.token) return json('O serviço ainda não está configurado.', 503);
  const destination = new URL(`/api/${route}`, origin);
  if (route === 'catalog') {
    const brand = incoming.searchParams.get('brand') || 'acha';
    if (!['acha', 'construalv'].includes(brand)) return json('Site inválido.', 400);
    destination.searchParams.set('brand', brand);
  }
  let payload: string | undefined;
  if (writes) {
    if (Number(request.headers.get('content-length') || 0) > 60_000) return json('Solicitação muito grande.', 413);
    payload = await request.text();
    if (new TextEncoder().encode(payload).byteLength > 60_000) return json('Solicitação muito grande.', 413);
  }
  const headers = new Headers({ accept: 'application/json', 'OAI-Sites-Authorization': `Bearer ${backend.token}` });
  if (writes) { headers.set('content-type', 'application/json'); headers.set('origin', auth ? incoming.origin : origin.origin); }
  if (auth || route.startsWith('admin/')) {
    const cookie = (request.headers.get('cookie') || '').split(';').map(c => c.trim()).filter(c => /^(?:__Secure-)?portfolio\.session_token=/.test(c)).join('; ');
    if (cookie) headers.set('cookie', cookie);
    headers.set('x-panel-client-ip', request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'unknown');
    if (route === 'auth/sign-up/email') headers.set('x-owner-invite', request.headers.get('x-owner-invite') || '');
    if (request.headers.get('user-agent')) headers.set('user-agent', request.headers.get('user-agent')!);
  }
  try {
    if (route === 'leads' && payload) {
      let lead;
      try { lead = JSON.parse(payload); } catch { return json('Dados inválidos.', 400); }
      if (lead?.brand === 'construalv' && !lead.website) {
        let properties = [];
        if (lead.propertyId || lead.city) {
          const catalog = await fetcher(new URL('/api/catalog?brand=construalv', origin), {
            headers: { 'OAI-Sites-Authorization': `Bearer ${backend.token}` },
            redirect: 'manual', signal: AbortSignal.timeout(6000),
          });
          if (!catalog.ok) return json('Não foi possível confirmar a cidade. Tente novamente.', 503);
          properties = (await catalog.json()).properties;
        }
        const message = rentalMessage(lead, properties);
        if (message === null) return json('Imóvel não encontrado.', 404);
        if (message.length > 2000) return json('Reduza a mensagem para até 1.900 caracteres.', 400);
        payload = JSON.stringify({ ...lead, message });
      }
    }
    const response = await fetcher(destination, { method: request.method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    if (response.status >= 300 && response.status < 400 || !response.headers.get('content-type')?.includes('application/json')) return json('O serviço não está disponível no momento.', 502);
    const outgoing = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    if (auth) for (const cookie of response.headers.getSetCookie()) if (/^(?:__Secure-)?portfolio\.session_token=/.test(cookie)) outgoing.append('set-cookie', cookie);
    const retryAfter = response.headers.get('retry-after'); if (retryAfter) outgoing.set('retry-after', retryAfter);
    if (response.ok && route === 'admin/properties' && request.method === 'GET') {
      const items = await response.json();
      return Response.json(Array.isArray(items) ? items.filter(item => !isDeleted(item)) : items, { headers: outgoing });
    }
    if (response.ok && route === 'catalog') {
      const brand = destination.searchParams.get('brand') === 'construalv' ? 'construalv' : 'acha';
      const data = await response.json();
      if (Array.isArray(data.properties)) data.properties = data.properties.map((item: Property) => publicPrice(brand, item));
      return Response.json(data, { headers: outgoing });
    }
    return new Response(response.body, { status: response.status, headers: outgoing });
  } catch {
    console.error('Property service bridge: upstream request failed');
    return json('O serviço não está disponível no momento.', 502);
  }
}
