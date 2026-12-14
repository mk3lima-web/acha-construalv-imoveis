export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...options.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error((typeof data.error === 'string' ? data.error : data.message) || 'Não foi possível concluir. Tente novamente.');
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
