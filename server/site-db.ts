import { publicListing } from '../src/listing.js';
import { createHash, randomBytes } from 'node:crypto';
import type { Brand, BrandSettings, Property, Session } from '../src/types.js';
import { origin } from '../src/seo.js';
import { InputError } from './validation.js';

export type SiteCall = (action: string, args: Record<string, unknown>) => Promise<any>;
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const randomCode = () => randomBytes(32).toString('hex');

export const siteCall: SiteCall = async (acao, dados) => {
  const { PANEL_DATA_URL: base, PANEL_DATA_PUBLIC: apikey, SITE_DB_KEY: key } = process.env;
  if (!base || !apikey || !key) throw Error('Missing server configuration');
  const response = await fetch(base + '/rest/v1/rpc/imoveis_site', {
    method: 'POST',
    headers: { apikey, 'x-site-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ acao, dados }),
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    cache: 'no-store',
  });
  if (!response.ok) throw Error('Site database unavailable');
  const result = await response.json();
  if (result?.denied) throw new InputError('Entre novamente para continuar.', 401);
  return result;
};

export async function siteCatalog(
  brand: Brand,
  call: SiteCall = siteCall,
): Promise<{ properties: Property[]; settings: BrandSettings }> {
  let catalog: { properties: Property[]; settings: BrandSettings };
  // Preview deployments are read-only, with no access to the production site key.
  if (process.env.VERCEL_ENV === 'preview' && !process.env.SITE_DB_KEY && call === siteCall) {
    const response = await fetch(origin + '/api/catalog?brand=' + brand, {
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw Error('Preview catalog unavailable');
    catalog = await response.json();
  } else {
    catalog = await call('catalog', { brand });
  }
  return { settings: catalog.settings, properties: catalog.properties.map(item => publicListing(brand, item)) };
}

export function cookieValue(request: Request, name: string) {
  return (
    (request.headers.get('cookie') || '')
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + '='))
      ?.slice(name.length + 1) || ''
  );
}
export const sessionName = '__Host-imoveis';
export const cookie = (name: string, value: string, seconds: number) =>
  name + '=' + value + '; Path=/; Max-Age=' + seconds + '; HttpOnly; Secure; SameSite=Lax';
export function sessionKey(request: Request) {
  const raw = cookieValue(request, sessionName);
  return /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : '';
}
export async function sessionInfo(request: Request, call: SiteCall = siteCall): Promise<Session> {
  const session = sessionKey(request);
  return session
    ? call('session', { session })
    : { authenticated: false, authorized: false, canClaim: false, name: '', email: '' };
}
