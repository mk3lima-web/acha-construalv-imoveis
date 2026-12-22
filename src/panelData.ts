import type { Property, Brand } from './types';
export const brandNames: Record<Brand, string> = { acha: 'Acha Seu Imóvel', construalv: 'Construalv' };
export const brands: Brand[] = ['acha', 'construalv'];
export const statusLabel = { published: 'Publicado', draft: 'Rascunho', archived: 'Suspenso' };
export const dateKey = (value: Date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(value);
export function blankProperty(): Property {
  return {
    id: '',
    title: '',
    subtitle: '',
    description: '',
    type: 'casa',
    city: '',
    state: '',
    neighborhood: '',
    address: '',
    bedrooms: 2,
    suites: 0,
    parking: null,
    area: 0,
    totalArea: null,
    features: [],
    images: [],
    video: '',
    videoPoster: '',
    brands: ['acha'],
    priceCents: null,
    priceVisibility: 'on_request',
    status: 'draft',
    version: 0,
    updatedAt: '',
  };
}
// Keep the reference for Deskcomm and historical leads, with no listing content.
export function deletedProperty(id: string, version: number): Property {
  return {
    ...blankProperty(),
    id,
    version,
    status: 'archived',
    title: 'Anúncio excluído',
    description: '[deleted-listing:v1]',
    images: ['/assets/removido.svg'],
  };
}
export const isDeleted = (p: Property) => p.status === 'archived' && p.description === '[deleted-listing:v1]';

export function leadInterest(brand: Brand, code: string) {
  if (code === 'visita') return 'Agendamento';
  if (brand === 'construalv') return 'Locação';
  return code === 'venda' ? 'Venda' : 'Compra';
}
