import { publicPrice } from './listing.js';
import type { Property } from './types';
import { money } from './api.js';

export function rentalCity(p: Property) {
  const city = p.city.trim().replace(/\s+/g, ' ');
  const state = p.state.trim().toUpperCase();
  return /^[\p{L} .’'-]{1,44}$/u.test(city) && /^[A-Z]{2}$/.test(state) ? `${city}/${state}` : '';
}

export function rentalCities(properties: Property[]) {
  return [...new Set(properties.map(rentalCity).filter(Boolean))].sort((a,b) => a.localeCompare(b,'pt-BR'));
}

export function rentalPrice(p: Property) {
  const rent = publicPrice('construalv', p);
  return rent.priceVisibility === 'show' && rent.priceCents ? money(rent.priceCents) + '/mês' : 'Aluguel sob consulta';
}
export function rentalDescription(p: Property) {
  const place = [p.neighborhood, rentalCity(p)].filter(Boolean).join(', ');
  return `${p.type === 'casa' ? 'Casa' : 'Apartamento'} para alugar${place ? ' em ' + place : ''}, com ${p.bedrooms} ${p.bedrooms === 1 ? 'dormitório' : 'dormitórios'} e ${p.area.toLocaleString('pt-BR')} m².`;
}
