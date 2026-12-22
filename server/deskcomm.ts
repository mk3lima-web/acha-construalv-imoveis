import { contactPath, publicPrice } from '../src/listing.js';
import type { Property } from '../src/types.js';
import { cleanText, InputError, isBrand } from './validation.js';
import { rentalMessage } from './rental-lead.js';

export function readLead(v: Record<string, unknown>) {
  const brand = v.brand;
  if (!isBrand(brand)) throw new InputError('Site inválido.');
  const id = cleanText(v.externalId, 80, true);
  const name = cleanText(v.name, 120, true);
  const phone = cleanText(v.phone, 30, true).replace(/[\s()-]/g, '');
  const email = cleanText(v.email, 180);
  const message = cleanText(v.message, 2000);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(id)) throw new InputError('Identificação inválida.');
  if (!/^\+[1-9]\d{9,14}$/.test(phone)) throw new InputError('Informe o WhatsApp com país e DDD.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError('Confira seu e-mail.');
  if (v.privacyConsent !== true) throw new InputError('Confirme o uso dos dados para o atendimento.');
  const propertyId = v.propertyId ? cleanText(v.propertyId, 80, true) : undefined;
  const interest = v.interest ?? 'informacoes';
  if (interest !== 'informacoes' && interest !== 'visita' &&
      !(interest === 'venda' && brand === 'acha' && !propertyId))
    throw new InputError('Selecione um interesse disponível neste formulário.');
  const utm: Record<string, string> = {};
  if (v.utm && typeof v.utm === 'object') {
    for (const [key, value] of Object.entries(v.utm)) {
      if (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].includes(key) && typeof value === 'string')
        utm[key] = value.slice(0, 250);
    }
  }
  return { brand, id, name, phone, email, message, propertyId, city: v.city, interest, utm };
}

export function deskcommPayload(lead: ReturnType<typeof readLead>, catalog: Property[], origin: string) {
  const { brand, id, name, phone, email, propertyId } = lead;
  const listing = catalog.find(p => p.id === propertyId && p.status === 'published' && p.brands.includes(brand));
  if (propertyId && !listing) throw new InputError('Imóvel não encontrado.', 404);
  const property = listing && publicPrice(brand, listing);
  const rental = brand === 'construalv';
  const message = rental ? rentalMessage(lead, catalog) : lead.message;
  if (message === null) throw new InputError('Imóvel não encontrado.', 404);
  if (message.length > 2000) throw new InputError('Reduza a mensagem para até 1.900 caracteres.');
  return {
    external_id: id, name, phone, ...(email ? { email } : {}),
    site_origem: rental ? 'construalv' : 'acha-seu-imovel',
    pagina_url: origin + contactPath(brand, property?.id),
    tipo_interesse: lead.interest,
    mensagem: message, privacidade_aceita: true,
    ...(property ? {
      imovel_id: property.id,
      imovel_titulo: property.title,
      ...(property.priceVisibility === 'show' ? { imovel_preco_centavos: property.priceCents } : {}),
    } : {}),
    ...lead.utm,
  };
}
