import * as z from 'zod/mini';
import { publicListing } from './listing.js';
import type { Brand, BrandSettings, Property } from './types.js';

export const catalogError = 'Não foi possível carregar o catálogo. Tente novamente.';

const brandName = z.enum(['acha', 'construalv']);
const text = z.string();
const number = z.number();
const settings = z.object({
  brand: brandName, whatsapp: z._default(text, ''), musicEnabled: z._default(z.boolean(), false),
  musicProvider: z._default(z.enum(['spotify', 'youtube']), 'spotify'),
  playlistUrl: z._default(text, ''), playlistId: z._default(text, ''),
  musicTitle: z._default(text, 'Música para acompanhar a visita'),
});
const catalog = z.object({ settings: z.nullish(settings), properties: z.array(z.unknown()) });
const listing = z.object({
  id: text.check(z.regex(/^[a-z0-9-]{3,80}$/)), status: z.literal('published'), brands: z.array(brandName),
  title: text.check(z.minLength(1)), subtitle: text, description: text, type: z.enum(['casa', 'apartamento']),
  city: text, state: text, neighborhood: text, address: text,
  area: number, totalArea: z.nullable(number), bedrooms: number, suites: number, parking: z.nullable(number),
  features: z.array(text), video: text, videoPoster: z.optional(text),
  priceVisibility: z.enum(['show', 'on_request']), priceCents: z.nullable(number),
  version: number, updatedAt: text,
  // Legacy media can be recovered independently of the rest of the record.
  images: z.optional(z.unknown()),
});

export function readPublicCatalog(brand: Brand, data: unknown): { properties: Property[]; settings: BrandSettings } {
  const parsed = catalog.safeParse(data);
  if (!parsed.success || (parsed.data.settings && parsed.data.settings.brand !== brand)) throw new Error(catalogError);
  const properties: Property[] = [];
  for (const raw of parsed.data.properties) {
    const item = listing.safeParse(raw);
    if (!item.success || !item.data.brands.includes(brand)) continue;
    const { images, ...fields } = item.data;
    properties.push(publicListing(brand, { ...fields, images: Array.isArray(images) ? images : [] }));
  }
  const skipped = parsed.data.properties.length - properties.length;
  if (skipped) console.warn('catalog.invalid_records', { brand, skipped });
  if (skipped && !properties.length) throw new Error(catalogError);
  // A legacy catalog may omit settings. Never borrow another brand's playlist.
  return { properties, settings: parsed.data.settings ?? settings.parse({ brand }) };
}
