import type { Brand, Property } from './types';

export type CatalogFilters = { search: string; type: string; bedrooms: string; budget: string; lifestyle: string };
export const emptyCatalogFilters = (): CatalogFilters => ({ search: '', type: '', bedrooms: '', budget: '', lifestyle: '' });
const keys = { search: 'busca', type: 'tipo', bedrooms: 'quartos', budget: 'preco', lifestyle: 'estilo' } as const;

export function readCatalogFilters(query: string, brand: Brand = 'acha'): CatalogFilters {
  const params = new URLSearchParams(query);
  const filters = emptyCatalogFilters();
  filters.search = (params.get(keys.search) || '').slice(0, 120);
  const allowed = { type: ['casa', 'apartamento'], bedrooms: ['2', '3', '4'], budget: brand === 'construalv' ? ['1500','2500','4000','6000','10000'] : ['500000', '1000000', '2000000'], lifestyle: ['jardim', 'piscina', 'home office'] };
  for (const key of ['type', 'bedrooms', 'budget', 'lifestyle'] as const) {
    const value = params.get(keys[key]) || '';
    filters[key] = allowed[key].includes(value) ? value : '';
  }
  return filters;
}

export function catalogUrl(brand: Brand, filters: Partial<CatalogFilters> = {}) {
  const query = new URLSearchParams();
  for (const key of Object.keys(keys) as (keyof CatalogFilters)[]) if (filters[key]) query.set(keys[key], filters[key]!);
  return `${brand === 'construalv' ? '/construalv' : ''}/imoveis${query.size ? `?${query}` : ''}`;
}

const normalize = (text: string) => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function matchesCatalog(property: Property, filters: CatalogFilters) {
  return (!filters.search || normalize([property.title, property.city, property.state, property.neighborhood].join(' ')).includes(normalize(filters.search)))
    && (!filters.type || property.type === filters.type)
    && (!filters.bedrooms || property.bedrooms >= Number(filters.bedrooms))
    && (!filters.budget || property.priceVisibility === 'show' && property.priceCents !== null && property.priceCents <= Number(filters.budget) * 100)
    && (!filters.lifestyle || property.features.some(feature => normalize(feature).includes(normalize(filters.lifestyle))));
}

export function catalogTitle(filters: CatalogFilters) {
  const type = filters.type === 'casa' ? 'Casas' : filters.type === 'apartamento' ? 'Apartamentos' : 'Imóveis';
  return `${type}${filters.lifestyle ? ` com ${filters.lifestyle}` : ' para conhecer'}.`;
}
