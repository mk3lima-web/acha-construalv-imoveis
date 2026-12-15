import { validMedia } from '../src/listing.js';
import type { Brand, Property, BrandSettings } from '../src/types';
export class InputError extends Error { constructor(message: string, public status = 400) { super(message); } }
export const isBrand = (s: unknown): s is Brand => s === 'acha' || s === 'construalv';
export function cleanText(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string') { if (required) throw new InputError('Preencha os campos obrigatórios.'); return ''; }
  const s = value.trim(); if (s.length > max || (required && !s)) throw new InputError('Confira o tamanho e o preenchimento dos campos.'); return s;
}
function media(value: unknown) {
  const url = cleanText(value, 1800);
  if (url && !validMedia(url)) throw new InputError('Use um endereço HTTPS completo ou um arquivo em /assets/ para a mídia.');
  return url;
}
function nonNegative(value: unknown, name: string, integer = false, nullable = false): number | null {
  if (nullable && (value === null || value === '')) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (integer && !Number.isSafeInteger(value))) throw new InputError(`Confira o campo ${name}.`);
  return value;
}
export function validateProperty(v: any): Omit<Property, 'updatedAt'> {
  if (!v || typeof v !== 'object') throw new InputError('Dados inválidos.');
  if (!/^[a-z0-9-]{3,80}$/.test(v.id)) throw new InputError('A referência deve usar letras minúsculas, números e hífens.');
  if (!['casa', 'apartamento'].includes(v.type) || !['published', 'draft', 'archived'].includes(v.status) || !['show', 'on_request'].includes(v.priceVisibility)) throw new InputError('Seleção inválida.');
  const price = nonNegative(v.priceCents, 'preço', true, true);
  if (v.priceVisibility === 'show' && (!price || price > 100_000_000_000)) throw new InputError('Informe um preço maior que zero ou selecione Sob consulta.');
  const brands = Array.isArray(v.brands) ? [...new Set(v.brands.filter(isBrand))] as Brand[] : [];
  if (!brands.length) throw new InputError('Escolha ao menos um site.');
  const images = Array.isArray(v.images) ? v.images.slice(0, 30).map(media).filter(Boolean) : [];
  if (!images.length) throw new InputError('Informe ao menos uma foto.');
  return { id: v.id, title: cleanText(v.title, 120, true), subtitle: cleanText(v.subtitle, 160), description: cleanText(v.description, 5000, true), type: v.type, city: cleanText(v.city, 100), state: cleanText(v.state, 2).toUpperCase(), neighborhood: cleanText(v.neighborhood, 120), address: cleanText(v.address, 200), bedrooms: nonNegative(v.bedrooms, 'dormitórios', true)!, suites: nonNegative(v.suites, 'suítes', true)!, parking: nonNegative(v.parking, 'vagas', true, true), area: nonNegative(v.area, 'área')!, totalArea: nonNegative(v.totalArea, 'área total', false, true), features: Array.isArray(v.features) ? v.features.slice(0, 30).map((s: unknown) => cleanText(s, 100)).filter(Boolean) : [], images, video: media(v.video), videoPoster: media(v.videoPoster), brands, priceCents: price, priceVisibility: v.priceVisibility, status: v.status, version: nonNegative(v.version, 'versão', true)! };
}
export function parsePlaylist(provider: string, raw: string): string {
  if (!raw) return '';
  let u: URL; try { u = new URL(raw); } catch { throw new InputError('Informe um link de playlist válido.'); }
  if (u.protocol !== 'https:') throw new InputError('Use um link HTTPS.');
  if (provider === 'spotify' && u.hostname === 'open.spotify.com') {
    const m = u.pathname.match(/^\/(?:intl-[a-z]{2}\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{22})\/?$/); if (m) return m[1];
  }
  if (provider === 'youtube' && ['youtube.com', 'www.youtube.com', 'music.youtube.com'].includes(u.hostname)) {
    const id = u.searchParams.get('list'); if (id && /^[A-Za-z0-9_-]{10,120}$/.test(id)) return id;
  }
  throw new InputError('Use o link de uma playlist do provedor selecionado.');
}
export function validateSettings(brand: Brand, v: any): BrandSettings {
  if (!v || !['spotify', 'youtube'].includes(v.musicProvider) || typeof v.musicEnabled !== 'boolean') throw new InputError('Confira as configurações.');
  const whatsapp = cleanText(v.whatsapp, 20).replace(/[\s()-]/g, '');
  if (whatsapp && !/^\+[1-9]\d{9,14}$/.test(whatsapp)) throw new InputError('Informe o WhatsApp com +, país e DDD.');
  const playlistUrl = cleanText(v.playlistUrl, 1000), playlistId = parsePlaylist(v.musicProvider, playlistUrl);
  if (v.musicEnabled && !playlistId) throw new InputError('Informe a playlist para habilitar a música.');
  return { brand, whatsapp, musicEnabled: v.musicEnabled, musicProvider: v.musicProvider, playlistUrl, playlistId, musicTitle: cleanText(v.musicTitle, 100) || 'Música para acompanhar a visita' };
}
