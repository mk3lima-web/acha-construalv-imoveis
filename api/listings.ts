import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { forwardPublicRequest } from '../server/public-bridge.js';
import { escapeHtml, metadata, origin, seoHead } from '../src/seo.js';
import type { Brand, Property } from '../src/types.js';

async function catalog(brand: Brand) {
  const result = await forwardPublicRequest(new Request(origin + '/api/gateway?route=catalog&brand=' + brand),
    { origin: process.env.SITE_BACKEND_ORIGIN, token: process.env.SITE_BACKEND_TOKEN });
  if (!result.ok) throw new Error('Catalog unavailable');
  const data = await result.json();
  return (data.properties as Property[]).filter(p => p.status === 'published' && p.brands.includes(brand) && /^[a-z0-9-]+$/.test(p.id));
}

const cache = { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=120' };
export default {
  async fetch(request: Request) {
    const query = new URL(request.url).searchParams;
    const brand = query.get('site') === 'construalv' ? 'construalv' : 'acha';
    const base = brand === 'construalv' ? '/construalv' : '';
    const page = query.get('page') || '';
    if (page === 'sitemap') {
      const [sales, rentals] = await Promise.all([catalog('acha'), catalog('construalv')]);
      const paths = ['/', '/imoveis', '/construalv', '/construalv/imoveis', ...sales.map(p => '/imovel/' + p.id), ...rentals.map(p => '/construalv/imovel/' + p.id)];
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        paths.map(p => '<url><loc>' + origin + p + '</loc></url>').join('') + '</urlset>', { headers: { ...cache, 'Content-Type': 'application/xml; charset=utf-8' } });
    }
    if (page && !/^(?:imoveis|privacidade|favoritos|imovel\/[a-z0-9-]{3,80})$/.test(page)) return new Response('Página não encontrada', {status:404});
    const path = (base + (page ? '/' + page : '')) || '/';
    const shell = await readFile(join(process.cwd(), 'dist/client/index.html'), 'utf8');
    let properties: Property[] = [];
    let unavailable = false;
    try { properties = await catalog(brand); } catch { unavailable = true; }
    const meta = metadata(brand,path,properties);
    const detail = page.startsWith('imovel/');
    const missing = detail && !meta.index;
    const list = detail ? [] : properties.map(p => `<li><a href="${base}/imovel/${p.id}">${escapeHtml(p.title)}</a></li>`);
    const content = `<main><h1>${escapeHtml(meta.heading)}</h1><p>${escapeHtml(meta.description)}</p><ul>${list.join('')}</ul></main>`;
    const html = shell.replace(/<!--seo-start-->[\s\S]*?<!--seo-end-->/, () => seoHead(meta))
      .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>');
    return new Response(html, { status: unavailable && detail ? 503 : missing ? 404 : 200,
      headers: { ...(unavailable || missing ? { 'Cache-Control': 'no-store' } : cache), 'Content-Type': 'text/html; charset=utf-8' } });
  }
};
