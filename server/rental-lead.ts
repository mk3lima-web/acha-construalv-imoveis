import { rentalCity, rentalCities } from '../src/rentals.js';
import type { Property } from '../src/types.js';

// The durable service signs and persists "mensagem" unchanged, including on retry.
// Only the server chooses the prefix consumed by Deskcomm. Free text follows it.
export function rentalMessage(lead: { propertyId?: unknown; city?: unknown; message?: unknown }, catalog: Property[]) {
  const rentals = catalog.filter(p => p.status === 'published' && p.brands.includes('construalv'));
  const property = rentals.find(p => p.id === lead.propertyId);
  if (lead.propertyId && !property) return null;
  const city = property ? rentalCity(property) : rentalCities(rentals).find(c => c === lead.city);
  const prefix = `[Locação | ${city || 'Triagem'}]`;
  const message = typeof lead.message === 'string' ? lead.message.trim() : '';
  // A bridge may already have added the exact server-derived routing line.
  if (message === prefix || message.startsWith(prefix + '\n')) return message;
  return message ? prefix + '\n' + message : prefix;
}
