import { contactPath } from '../src/listing.js';
import { access, enforceLimit, json } from './site-access.js';
import { siteCall, siteCatalog, sessionKey, sessionInfo, type SiteCall } from './site-db.js';
import { cleanText, InputError, isBrand, validateProperty, validateSettings } from './validation.js';
import { rentalMessage } from './rental-lead.js';
import { origin } from '../src/seo.js';

async function readBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new InputError('Origem inválida.', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new InputError('Envie dados em JSON.', 415);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > 60000) throw new InputError('Solicitação muito grande.', 413);
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    /* invalid input */
  }
  throw new InputError('Solicitação inválida.');
}
async function deliver(id: string, call: SiteCall, fetcher: typeof fetch) {
  const delivery = await call('deliver', { id });
  if (!delivery.attempt) return false;
  let ok = false;
  try {
    if (delivery.signature && /^[a-zA-Z0-9_-]+$/.test(delivery.channel || '')) {
      const response = await fetcher(
        'https://deskcomm-imoveis.vercel.app/api/v1/webhooks/in/' + delivery.channel,
        {
          method: 'POST',
          body: delivery.body,
          headers: { 'content-type': 'application/json', 'x-deskcomm-signature': delivery.signature },
          signal: AbortSignal.timeout(9000),
          redirect: 'error',
        },
      );
      const data = response.ok ? await response.json() : null;
      ok = !!(data?.data?.lead_id || data?.lead_id);
    }
  } catch {
    /* Preserve the submission for safe, idempotent retry. */
  }
  await call('finish', { id, attempt: delivery.attempt, ok });
  return ok;
}
async function capture(req: Request, v: any, call: SiteCall, fetcher: typeof fetch) {
  if (v.website) return json({ ok: true }, 202);
  if (!isBrand(v.brand)) throw new InputError('Site inválido.');
  const id = cleanText(v.externalId, 80, true);
  const name = cleanText(v.name, 120, true),
    phone = cleanText(v.phone, 30, true).replace(/[\s()-]/g, ''),
    email = cleanText(v.email, 180);
  let message = cleanText(v.message, 2000);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(id)) throw new InputError('Identificação inválida.');
  if (!/^\+[1-9]\d{9,14}$/.test(phone)) throw new InputError('Informe o WhatsApp com país e DDD.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError('Confira seu e-mail.');
  if (v.privacyConsent !== true) throw new InputError('Confirme o uso dos dados para o atendimento.');
  await enforceLimit(req, call, 'lead', 25);
  const rental = v.brand === 'construalv';
  const properties = (await siteCatalog(v.brand, call)).properties;
  const property = properties.find((p) => p.id === v.propertyId);
  if (v.propertyId && !property) throw new InputError('Imóvel não encontrado.', 404);
  if (rental) message = rentalMessage({ ...v, message }, properties)!;
  if (message.length > 2000) throw new InputError('Reduza a mensagem para até 1.900 caracteres.');
  const value: Record<string, unknown> = {
    external_id: id,
    name,
    phone,
    ...(email ? { email } : {}),
    site_origem: rental ? 'construalv' : 'acha-seu-imovel',
    pagina_url: origin + contactPath(v.brand, property?.id),
    tipo_interesse: v.interest === 'visita' ? 'visita' : 'informacoes',
    mensagem: message,
    privacidade_aceita: true,
    ...(property
      ? {
          imovel_id: property.id,
          imovel_titulo: property.title,
          ...(property.priceVisibility === 'show' ? { imovel_preco_centavos: property.priceCents } : {}),
        }
      : {}),
  };
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'])
    if (typeof v.utm?.[k] === 'string') value[k] = v.utm[k].slice(0, 250);
  const fresh = await call('capture', { id, brand: v.brand, value });
  if (fresh) await deliver(id, call, fetcher).catch(() => false);
  return json({ ok: true }, fresh ? 201 : 200);
}

export async function siteGateway(
  request: Request,
  call: SiteCall = siteCall,
  fetcher: typeof fetch = fetch,
) {
  const url = new URL(request.url),
    route = url.searchParams.get('route') || '',
    method = request.method;
  try {
    if (route === 'catalog' && method === 'GET') {
      const brand = url.searchParams.get('brand') || 'acha';
      if (!isBrand(brand)) throw new InputError('Marca inválida.');
      return json(await siteCatalog(brand, call));
    }
    if (route === 'admin/session' && method === 'GET') return json(await sessionInfo(request, call));
    if (route === 'auth/options' && method === 'GET') return access(request, route, {}, call);
    if (!['GET', 'POST', 'PUT'].includes(method)) throw new InputError('Método inválido.', 405);
    const data = method === 'GET' ? {} : await readBody(request);
    if (route === 'leads' && method === 'POST') return await capture(request, data, call, fetcher);
    if (route.startsWith('auth/') && method === 'POST') return await access(request, route, data, call);
    if (!route.startsWith('admin/')) throw new InputError('Rota não encontrada.', 404);
    const session = sessionKey(request);
    if (!session) throw new InputError('Entre no painel para continuar.', 401);
    if (method === 'GET' && ['admin/properties', 'admin/leads', 'admin/settings'].includes(route))
      return json(await call(route.slice(6), { session }));
    const match = route.match(/^admin\/properties\/([a-z0-9-]{3,80})$/);
    if ((method === 'POST' && route === 'admin/properties') || (method === 'PUT' && match)) {
      const value = validateProperty(data);
      if (match && value.id !== match[1]) throw new InputError('Referência divergente.');
      const result = await call(match ? 'update' : 'create', { value, session, id: value.id });
      if (result.conflict)
        throw new InputError(
          match
            ? 'Imóvel alterado em outra sessão. Recarregue antes de salvar.'
            : 'Esta referência já existe.',
          409,
        );
      return json(result, match ? 200 : 201);
    }
    const brand = route.match(/^admin\/settings\/(acha|construalv)$/)?.[1];
    if (isBrand(brand) && method === 'PUT')
      return json(await call('configure', { session, brand, value: validateSettings(brand, data) }));
    const id = route.match(/^admin\/leads\/([A-Za-z0-9_-]{16,80})\/send$/)?.[1];
    if (id && method === 'POST') {
      if (!(await sessionInfo(request, call)).authorized) throw new InputError('Sessão expirada.', 401);
      if (!(await deliver(id, call, fetcher)))
        throw new InputError('Confira o estado do envio antes de tentar novamente.', 502);
      return json({ ok: true });
    }
    throw new InputError('Rota não encontrada.', 404);
  } catch (e) {
    if (e instanceof InputError) return json({ error: e.message }, e.status);
    return json({ error: 'Serviço temporariamente indisponível. Tente novamente.' }, 503);
  }
}
