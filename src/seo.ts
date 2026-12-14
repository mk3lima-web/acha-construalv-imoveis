import type { Brand, Property } from './types';
import { rentalListing } from './rentals.js';

export const origin = 'https://acha-construalv-imoveis.vercel.app';
export const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function metadata(brand: Brand, path: string, properties: Property[]) {
  const rent = brand === 'construalv';
  const base = rent ? '/construalv' : '';
  const name = rent ? 'Construalv Imóveis' : 'Acha Seu Imóvel';
  const intent = rent ? 'para alugar' : 'à venda';
  const id = path.match(/\/imovel\/([a-z0-9-]+)$/)?.[1];
  const published = properties.filter(p => p.brands.includes(brand) && p.status === 'published');
  const item = published.find(p => p.id === id);
  const p = item && rent ? rentalListing(item) : item;
  const city = p?.city ? ' em ' + p.city + (p.state ? ' - ' + p.state : '') : '';
  const canonical = origin + path;
  const catalog = path === base + '/imoveis';
  const home = path === (base || '/');
  const section = path.endsWith('/favoritos') ? 'Favoritos' : path.endsWith('/privacidade') ? 'Privacidade' : '';
  const heading = p ? `${p.title} ${intent}${city}` : section || (id ? 'Imóvel não encontrado' : catalog ? `Imóveis ${intent}` : `Casas e apartamentos ${intent}`);
  const title = heading + ' | ' + name;
  const description = p ? `${heading}. ${p.bedrooms} dormitórios, ${p.area.toLocaleString('pt-BR')} m². Veja fotos e consulte as condições de ${rent ? 'locação' : 'compra'}.`
    : rent ? (catalog ? 'Filtre imóveis para alugar por cidade, bairro, aluguel mensal e quartos. Veja fotos e consulte a disponibilidade com a equipe local.' : 'Aluguel de casas e apartamentos na Construalv. Compare bairros, veja fotos e vídeos e consulte as condições de locação na sua cidade.')
    : (catalog ? 'Compare imóveis à venda por cidade, bairro, dormitórios e preço. Veja as fotos e consulte as condições de compra.' : 'Encontre casas e apartamentos à venda no Acha Seu Imóvel. Explore fotos e vídeos, compare preços e fale com a equipe sobre a compra.');
  const cover = p?.images[0] || published[0]?.images[0] || '/marcas/' + brand + '/logo-azul.png';
  const image = new URL(cover, origin).href;
  const index = home || catalog || !!p;
  const schema = {
    '@context': 'https://schema.org', '@type': p ? 'RealEstateListing' : 'CollectionPage',
    name: heading, url: canonical, description, image, inLanguage: 'pt-BR',
    publisher: { '@type': 'Organization', name, url: origin + (base || '/'), logo: origin + '/marcas/' + brand + '/logo-azul.png' },
    mainEntity: p ? {
      '@type': p.type === 'casa' ? 'House' : 'Apartment', name: p.title, numberOfBedrooms: p.bedrooms,
      floorSize: { '@type': 'QuantitativeValue', value: p.area, unitCode: 'MTK' },
      address: p.city ? { '@type': 'PostalAddress', addressLocality: p.city, addressRegion: p.state, addressCountry: 'BR' } : undefined,
    } : { '@type': 'ItemList', itemListElement: published.map((entry,i) => ({
      '@type': 'ListItem', position: i+1, name: entry.title + ' ' + intent, url: origin + base + '/imovel/' + entry.id,
    })) },
    offers: p ? { '@type': 'Offer', url: canonical, businessFunction: 'http://purl.org/goodrelations/v1#' + (rent ? 'LeaseOut' : 'Sell'),
      ...(p.priceVisibility === 'show' && p.priceCents ? { price: p.priceCents/100, priceCurrency: 'BRL' } : {}) } : undefined,
  };
  return { title, heading, description, canonical, index, name, image, schema };
}

export function seoHead(meta: ReturnType<typeof metadata>) {
  const { title, description, canonical, image, name, index, schema } = meta;
  const tags = { 'og:title': title, 'og:description': description, 'og:type': 'website', 'og:url': canonical, 'og:image': image, 'og:site_name': name, 'og:locale': 'pt_BR' };
  return `<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><meta name="robots" content="${index ? 'index,follow' : 'noindex,follow'}"><link rel="canonical" href="${escapeHtml(canonical)}">`
    + Object.entries(tags).map(([key,value]) => `<meta property="${key}" content="${escapeHtml(value)}">`).join('')
    + (index ? `<script id="listing-schema" type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>` : '');
}

export function updateHead(meta: ReturnType<typeof metadata>) {
  const template = document.createElement('template');
  template.innerHTML = seoHead(meta);
  document.head.querySelectorAll('title,meta[name="description"],meta[name="robots"],link[rel="canonical"],meta[property^="og:"],#listing-schema').forEach(tag => tag.remove());
  document.head.append(template.content);
}
