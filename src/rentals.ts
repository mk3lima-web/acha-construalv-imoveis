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

// D1 has one price per record. The price on a shared record belongs to Acha.
export function rentalListing(p: Property): Property {
  return p.brands.includes('acha') ? { ...p, priceCents: null, priceVisibility: 'on_request' } : p;
}
export function rentalPrice(p: Property) {
  const rent = rentalListing(p);
  return rent.priceVisibility === 'show' && rent.priceCents ? money(rent.priceCents) + '/mês' : 'Aluguel sob consulta';
}
export function rentalDescription(p: Property) {
  const place = [p.neighborhood, rentalCity(p)].filter(Boolean).join(', ');
  return `${p.type === 'casa' ? 'Casa' : 'Apartamento'} para alugar${place ? ' em ' + place : ''}, com ${p.bedrooms} ${p.bedrooms === 1 ? 'dormitório' : 'dormitórios'} e ${p.area.toLocaleString('pt-BR')} m².`;
}
