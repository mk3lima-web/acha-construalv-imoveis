import { catalogError } from './publicCatalog.js';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const catalog = path.split('?')[0] === '/api/catalog';
  const fallback = catalog
    ? catalogError
    : 'Não foi possível concluir. Tente novamente.';
  let response: Response;
  let data;
  try {
    response = await fetch(path, { ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...options.headers } });
    if (catalog && !response.ok) throw new Error(fallback);
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (type !== 'application/json' && !type?.endsWith('+json')) throw new Error(fallback);
    data = await response.json();
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(fallback);
  }
  if (!response.ok) {
    const message = typeof data?.error === 'string' ? data.error : data?.message;
    throw new Error(typeof message === 'string' && message ? message : fallback);
  }
  return data;
}
export const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export function amountToCents(value: string): number | null {
  const s = value.trim(); if (!s) return null;
  if (!/^(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,\d{1,2})?$/.test(s)) throw new Error('Use o formato 850.000,00 para o preço.');
  const [whole, fraction = ''] = s.replace(/\./g, '').split(',');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) throw new Error('Confira o preço informado.');
  return cents;
}
