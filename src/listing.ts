import type { Brand, Property } from './types';

export const brandRoot = (brand: Brand) => brand === 'acha' ? '' : '/construalv';
export const propertyUrl = (brand: Brand, id: string) => `${brandRoot(brand)}/imovel/${id}`;
export const contactPath = (brand: Brand, id?: string) => id ? propertyUrl(brand, id) : brandRoot(brand) || '/';

export function validMedia(value: unknown): value is string {
  if (typeof value !== 'string' || /[\s\\]/.test(value)) return false;
  if (value.startsWith('/assets/')) {
    return !value.includes('..') && /^\/assets\/[^/?#]/.test(value) &&
      new URL(value, 'https://local.invalid').pathname.startsWith('/assets/');
  }
  if (!/^https:\/\/[^/?#]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const listingLogo = (brand: Brand) => `/marcas/${brand}/logo-azul.png`;

export function listingImages(brand: Brand, images?: string[]): string[] {
  const usable = Array.isArray(images) ? [...new Set(images.filter(validMedia))] : [];
  return usable.length ? usable : [listingLogo(brand)];
}

// A shared record has a single sale price. Never expose it as a monthly rent.
export function publicPrice(brand: Brand, property: Property): Property {
  if (property.priceVisibility === 'show' && !(brand === 'construalv' && property.brands.includes('acha'))) {
    return property;
  }
  return { ...property, priceVisibility: 'on_request', priceCents: null };
}

export function publicListing(brand: Brand, property: Property): Property {
  return { ...publicPrice(brand, property), images: listingImages(brand, property.images) };
}
