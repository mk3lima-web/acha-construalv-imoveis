import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initialProperties, defaultSettings } from '../server/catalog';

// DOM integration tests, without a browser renderer. These cover React/GSAP
// ownership and both brands; they do not assert pixels or playback quality.
const dom = new JSDOM('<!doctype html><html><head><meta name="theme-color"></head><body></body></html>', { url: 'https://site.test/', pretendToBeVisual: true });
const win = dom.window;
for (const name of ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLSlotElement', 'DocumentFragment', 'NodeFilter', 'CustomEvent', 'Element', 'SVGElement', 'Node', 'Event', 'MouseEvent', 'PopStateEvent', 'MutationObserver'] as const) {
  Object.defineProperty(globalThis, name, { configurable: true, value: name === 'window' ? win : win[name] });
}
Object.assign(globalThis, {
  getComputedStyle: win.getComputedStyle.bind(win),
  requestAnimationFrame: win.requestAnimationFrame.bind(win),
  cancelAnimationFrame: win.cancelAnimationFrame.bind(win),
  IS_REACT_ACT_ENVIRONMENT: true,
});
win.scrollTo = () => {};
win.HTMLElement.prototype.scrollIntoView = () => {};
win.HTMLElement.prototype.scrollTo = () => {};
win.HTMLMediaElement.prototype.play = async () => {};
win.HTMLMediaElement.prototype.pause = () => {};
// Canvas drawing is exercised without introducing a native graphics dependency.
const canvasPaints = new WeakMap<HTMLCanvasElement, { fills: number; clears: number; tiles: number }>();
win.HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
  const counts = { fills: 0, clears: 0, tiles: 0 };
  canvasPaints.set(this, counts);
  return { fillRect() { counts.fills++; }, clearRect() { counts.clears++; }, drawImage() { counts.tiles++; } } as unknown as CanvasRenderingContext2D;
} as unknown as typeof win.HTMLCanvasElement.prototype.getContext;

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, { IntersectionObserver: Observer, ResizeObserver: Observer });

let reduced = false;
let finePointer = true;
function matches(query: string) {
  if (query.includes('prefers-reduced-motion: no-preference') && reduced) return false;
  if (query.includes('prefers-reduced-motion: reduce') && !reduced) return false;
  if (query.includes('pointer: fine') && !finePointer) return false;
  if ((query.includes('pointer: coarse') || query.includes('hover: none')) && finePointer) return false;
  return true;
}
const mediaQueries: Array<MediaQueryList> = [];
win.matchMedia = (query: string): MediaQueryList => {
  const target = new win.EventTarget();
  const media = Object.assign(target, {
    media: query,
    get matches() { return matches(query); },
    onchange: null,
    addListener(listener: EventListener) { target.addEventListener('change', listener); },
    removeListener(listener: EventListener) { target.removeEventListener('change', listener); },
  }) as unknown as MediaQueryList;
  // Object.assign evaluates getters, so preserve the live preference explicitly.
  Object.defineProperty(media, 'matches', { get: () => matches(query) });
  mediaQueries.push(media);
  return media;
};
const requestedBrands: string[] = [];
globalThis.fetch = async input => {
  const url = new URL(String(input), win.location.origin);
  if (url.pathname === '/api/auth/options') return Response.json({google:null,mail:false});
  if (url.pathname === '/api/painel/visit') return new Response(null, {status:204});
  if (url.pathname === '/api/painel/music') return Response.json({enabled:false,tracks:[],version:0});
  assert.equal(url.pathname, '/api/catalog');
  const brand = url.searchParams.get('brand') === 'construalv' ? 'construalv' : 'acha';
  requestedBrands.push(brand);
  return Response.json({ properties: initialProperties, settings: defaultSettings(brand) });
};

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { gsap } = await import('gsap');
const { ScrollTrigger } = await import('gsap/ScrollTrigger');
const { App } = await import('./App');
const { act } = React;
async function mount(path: string, prefersReduced = false, showEntry = false) {
  reduced = prefersReduced;
  finePointer = true;
  win.history.replaceState({}, '', path);
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(<React.StrictMode><App /></React.StrictMode>); });
  if (!showEntry && container.querySelector('.architectural-entry')) {
    await act(async () => { container.querySelector('.architectural-window img')?.dispatchEvent(new win.Event('load')); });
    await act(async () => { gsap.getById('brand-pixel-preloader')?.totalProgress(1); });
  }
  return { container, root, async close() { await act(async () => root.unmount()); container.remove(); } };
}

test('Both brands render the architectural editorial catalog with their own identity and property links', async () => {
  for (const [path, brand, color] of [['/', 'acha', '#1c31a5'], ['/construalv', 'construalv', '#1c31a5']]) {
    const app = await mount(path, true);
    assert.equal(app.container.querySelector('[data-site-brand]')?.getAttribute('data-site-brand'), brand);
    assert.equal(win.document.documentElement.dataset.brand, brand);
    const headerLogo = app.container.querySelector('.logo-link img');
    assert.equal(headerLogo?.getAttribute('src'), `/marcas/${brand}/logo.png`);
    assert.ok(headerLogo?.getAttribute('srcset')?.includes(`/marcas/${brand}/logo-480.webp`));
    assert.equal(app.container.querySelector('.contact-guide img')?.getAttribute('src'), `/marcas/${brand}/logo.png`);
    assert.equal(win.document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'), `/marcas/${brand}/icone-180.png`);
    assert.equal(win.document.head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'), `/marcas/${brand}/icone-180.png`);
    assert.equal(win.document.querySelector('meta[name="theme-color"]')?.getAttribute('content'), color);
    for (const selector of ['.hero-top', '.hero-stage', '.reference-story', '.space-board', '#imoveis', '#filmes', '#contato', '.footer-wordmark']) assert.ok(app.container.querySelector(selector), `${brand}: ${selector}`);
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
    assert.equal(app.container.querySelectorAll('.video-card').length, 3);
    const prefix = brand === 'construalv' ? '/construalv' : '';
    assert.equal(app.container.querySelector('.property-photo-link')?.getAttribute('href'), `${prefix}/imovel/casa-araraquara`);
    assert.equal(app.container.querySelector('.footer-wordmark img')?.getAttribute('src'), `/marcas/${brand}/logo.png`);
    assert.equal(ScrollTrigger.getAll().length, 0);
    assert.equal(app.container.querySelector('.hero-preview'), null);
    await app.close();
  }
  assert.ok(requestedBrands.includes('acha') && requestedBrands.includes('construalv'));
});

test('Motion off reverts GSAP contexts and toggling or unmounting does not leave duplicate triggers', async () => {
  const app = await mount('/construalv');
  const count = ScrollTrigger.getAll().length;
  assert.ok(count > 0);
  const tile = app.container.querySelector<HTMLElement>('.property-photo-wrap')!;
  const title = tile.querySelector<HTMLElement>('img')!;
  tile.dispatchEvent(new win.Event('pointerenter'));
  assert.ok(gsap.getTweensOf(title).length > 0);
  await act(async () => {
    finePointer = false;
    mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change')));
  });
  assert.equal(gsap.getTweensOf(title).length, 0);
  assert.equal(title.style.transform, '');
  finePointer = true;
  const photo = app.container.querySelector<HTMLElement>('.hero-photo-layer')!;
  await act(async () => { reduced = true; mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change'))); });
  assert.equal(app.container.querySelector('.chapterbar'), null);
  assert.equal(ScrollTrigger.getAll().length, 0);
  assert.equal(photo.style.transform, '');
  assert.equal(app.container.querySelector('.hero-preview'), null);
  await act(async () => { reduced = false; mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change'))); });
  assert.equal(ScrollTrigger.getAll().length, count);
  await app.close();
  assert.equal(ScrollTrigger.getAll().length, 0);
});

test('Filtering the real catalog preserves the hero ScrollTrigger and brand-specific destinations', async () => {
  const app = await mount('/construalv');
  const hero = ScrollTrigger.getById('site-hero-depth');
  assert.ok(hero);
  const pool = Array.from(app.container.querySelectorAll<HTMLButtonElement>('.lifestyle-filters button')).find(button => button.textContent === 'Com piscina');
  assert.ok(pool);
  await act(async () => pool.click());
  assert.deepEqual(Array.from(app.container.querySelectorAll('.property-card')).map(card => card.getAttribute('data-property')), ['casa-teresopolis', 'apartamento-rni-nacoes']);
  assert.equal(ScrollTrigger.getById('site-hero-depth'), hero);
  assert.equal(app.container.querySelector('.property-photo-link')?.getAttribute('href'), '/construalv/imovel/casa-teresopolis');
  await app.close();
  assert.equal(ScrollTrigger.getAll().length, 0);
});

test('Quick search opens a shareable catalog and clearing filters resets its URL and results', async () => {
  const app = await mount('/construalv', true);
  try {
    const quick = app.container.querySelector<HTMLInputElement>('.hero-search input')!;
    const catalog = app.container.querySelector<HTMLInputElement>('.search-bar input')!;
    const setValue = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setValue.call(quick, 'Porto Alegre');
      quick.dispatchEvent(new win.Event('input', { bubbles: true }));
    });
    assert.equal(catalog.value, 'Porto Alegre');
    assert.deepEqual(Array.from(app.container.querySelectorAll('.property-card')).map(card => card.getAttribute('data-property')), ['casa-teresopolis']);
    assert.equal(app.container.querySelector('.property-photo-link')?.getAttribute('href'), '/construalv/imovel/casa-teresopolis');
    await act(async () => app.container.querySelector('.hero-search')!.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })));
    await act(async () => app.container.querySelector<HTMLButtonElement>('.filter-button')!.click());
    await act(async () => app.container.querySelector<HTMLButtonElement>('.advanced-filters .text-link')!.click());
    assert.equal(win.location.pathname, '/construalv/imoveis');
    assert.equal(win.location.search, '');
    assert.equal(app.container.querySelector<HTMLInputElement>('.search-bar input')!.value, '');
    assert.equal(app.container.querySelector('.hero-search'), null);
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
  } finally { await app.close(); }
});

test('Hero type and bedroom filters share catalog state and clear together', async () => {
  const app = await mount('/construalv', true);
  try {
    const type = app.container.querySelector<HTMLSelectElement>('[aria-label="Tipo na busca rápida"]')!;
    const bedrooms = app.container.querySelector<HTMLSelectElement>('[aria-label="Dormitórios na busca rápida"]')!;
    await act(async () => { type.value = 'apartamento'; type.dispatchEvent(new win.Event('change', { bubbles: true })); });
    assert.equal(app.container.querySelector<HTMLSelectElement>('[aria-label="Tipo de imóvel"]')!.value, 'apartamento');
    assert.deepEqual(Array.from(app.container.querySelectorAll('.property-card')).map(card => card.getAttribute('data-property')), ['apartamento-rni-nacoes']);
    await act(async () => { bedrooms.value = '4'; bedrooms.dispatchEvent(new win.Event('change', { bubbles: true })); });
    assert.equal(app.container.querySelectorAll('.property-card').length, 0);
    await act(async () => app.container.querySelector<HTMLButtonElement>('.empty-state button')!.click());
    assert.equal(type.value, '');
    assert.equal(bedrooms.value, '');
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
    const heading = app.container.querySelector('#hero-title')!;
    assert.equal(Array.from(heading.querySelectorAll('.sr-only')).map(node => node.textContent).join(' '), 'Seu próximo lar para alugar.');
    assert.ok(Array.from(heading.querySelectorAll('.motion-char')).every(node => node.closest('[aria-hidden="true"]')));
  } finally { await app.close(); }
});

test('Saving a property carries the selection to the same brand without restarting the opening', async () => {
  win.localStorage.removeItem('saved-properties-construalv');
  const app = await mount('/construalv', true);
  try {
    const property = app.container.querySelector('.property-card')!;
    const id = property.getAttribute('data-property');
    await act(async () => property.querySelector<HTMLButtonElement>('.favorite-button')!.click());
    assert.deepEqual(JSON.parse(win.localStorage.getItem('saved-properties-construalv')!), [id]);
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.saved-link')!.click());
    assert.equal(win.location.pathname, '/construalv/favoritos');
    assert.equal(app.container.querySelectorAll('.property-card').length, 1);
    assert.equal(app.container.querySelector('.property-card')?.getAttribute('data-property'), id);
    assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
    assert.equal(app.container.querySelector('.property-photo-link')?.getAttribute('href'), `/construalv/imovel/${id}`);
  } finally { await app.close(); win.localStorage.removeItem('saved-properties-construalv'); }
});

test('A home search and a saved selection keep independent filters', async () => {
  win.localStorage.setItem('saved-properties-construalv', JSON.stringify(['apartamento-rni-nacoes']));
  const app = await mount('/construalv', true);
  try {
    async function selectType(selector: string, value: string) {
      const field = app.container.querySelector<HTMLSelectElement>(selector)!;
      await act(async () => {
        field.value = value;
        field.dispatchEvent(new win.Event('change', { bubbles: true }));
      });
    }
    await selectType('[aria-label="Tipo na busca rápida"]', 'casa');
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.saved-link')!.click());
    assert.equal(app.container.querySelector('.property-card')?.getAttribute('data-property'), 'apartamento-rni-nacoes');
    await selectType('[aria-label="Tipo de imóvel"]', 'casa');
    assert.equal(app.container.querySelectorAll('.property-card').length, 0);
    await act(async () => app.container.querySelector<HTMLButtonElement>('.empty-state button')!.click());
    assert.equal(app.container.querySelectorAll('.property-card').length, 1);
    await act(async () => app.container.querySelector<HTMLAnchorElement>('header a[href="/construalv"]')!.click());
    assert.equal(app.container.querySelector<HTMLSelectElement>('[aria-label="Tipo na busca rápida"]')!.value, 'casa');
  } finally { await app.close(); win.localStorage.removeItem('saved-properties-construalv'); }
});

test('Catalog view changes preserve filtering, property actions and the hero animation context', async () => {
  const app = await mount('/construalv');
  try {
    const hero = ScrollTrigger.getById('site-hero-depth');
    await act(async () => app.container.querySelector<HTMLButtonElement>('[aria-label="Ver em lista"]')!.click());
    assert.ok(app.container.querySelector('.property-grid.is-list'));
    assert.equal(app.container.querySelector('[aria-label="Ver em lista"]')?.getAttribute('aria-pressed'), 'true');
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
    assert.equal(ScrollTrigger.getById('site-hero-depth'), hero);
    const pool = Array.from(app.container.querySelectorAll<HTMLButtonElement>('.lifestyle-filters button')).find(button => button.textContent === 'Com piscina')!;
    await act(async () => pool.click());
    assert.ok(app.container.querySelector('.property-grid.is-list'));
    assert.equal(app.container.querySelectorAll('.property-card').length, 2);
    assert.equal(app.container.querySelector('.property-photo-link')?.getAttribute('href'), '/construalv/imovel/casa-teresopolis');
    await act(async () => app.container.querySelector<HTMLButtonElement>('[aria-label="Ver em grade"]')!.click());
    assert.equal(app.container.querySelector('.property-grid.is-list'), null);
    assert.equal(app.container.querySelectorAll('.property-card').length, 2);
    assert.equal(ScrollTrigger.getById('site-hero-depth'), hero);
  } finally { await app.close(); }
  assert.equal(ScrollTrigger.getAll().length, 0);
});

test('Mobile menu contains focus, closes on Escape and routes to the same brand', async () => {
  const app = await mount('/construalv', true);
  try {
    const trigger = app.container.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!;
    await act(async () => trigger.click());
    let panel = win.document.querySelector<HTMLElement>('.mobile-nav-panel');
    assert.ok(panel);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    assert.ok(panel.contains(win.document.activeElement));
    await act(async () => {
      panel!.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    assert.equal(win.document.querySelector('.mobile-nav-panel'), null);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(win.document.activeElement, trigger);
    await act(async () => trigger.click());
    panel = win.document.querySelector<HTMLElement>('.mobile-nav-panel');
    await act(async () => panel!.querySelector<HTMLAnchorElement>('a[href="/construalv#filmes"]')!.click());
    assert.equal(win.location.pathname, '/construalv');
    assert.equal(win.location.hash, '#filmes');
    assert.equal(win.document.querySelector('.mobile-nav-panel'), null);
    await act(async () => trigger.click());
    await act(async () => {
      win.document.querySelector<HTMLButtonElement>('.mobile-nav-contact')!.click();
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    const contact = win.document.querySelector<HTMLElement>('.contact-modal');
    assert.ok(contact);
    assert.equal(win.document.querySelector('.mobile-nav-panel'), null);
    assert.ok(contact.contains(win.document.activeElement), 'Closing navigation must not steal focus from the contact dialog');
    await act(async () => contact.querySelector<HTMLButtonElement>('.modal-close')!.click());
    assert.equal(win.document.querySelector('.contact-modal'), null);
  } finally { await app.close(); }
});

test('Property gallery opens on the selected photo, supports controls and keyboard, and simplifies one-photo listings', async () => {
  const { Gallery } = await import('./components/Media');
  await import('./components/GalleryCarousel');
  // JSDOM has no layout. Supply only the carousel viewport size for its math;
  // this test checks state and keyboard wiring, not pixels or touch physics.
  const width = Object.getOwnPropertyDescriptor(win.HTMLElement.prototype, 'clientWidth');
  Object.defineProperty(win.HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.classList.contains('gallery-swiper') ? 900 : 0; } });
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  const property = initialProperties.find(p => p.id === 'casa-teresopolis')!;
  try {
    await act(async () => { root.render(<Gallery property={property} start={1} motion={false} onClose={() => {}} />); });
    const modal = win.document.querySelector<HTMLElement>('.gallery-modal')!;
    assert.ok(modal);
    assert.equal(modal.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label'), 'Ver foto 2');
    await act(async () => { modal.querySelector<HTMLButtonElement>('.gallery-next')!.click(); await new Promise(resolve => setTimeout(resolve, 30)); });
    assert.equal(modal.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label'), 'Ver foto 3');
    await act(async () => { modal.querySelector<HTMLButtonElement>('[aria-label="Ver foto 1"]')!.click(); await new Promise(resolve => setTimeout(resolve, 30)); });
    assert.equal(modal.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label'), 'Ver foto 1');
    await act(async () => { win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true, cancelable: true })); await new Promise(resolve => setTimeout(resolve, 30)); });
    assert.equal(modal.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label'), 'Ver foto 2');
    await act(async () => { root.render(<Gallery key="single" property={{ ...property, images: property.images.slice(0, 1) }} motion={false} onClose={() => {}} />); });
    assert.equal(win.document.querySelector('.gallery-next'), null);
    assert.equal(win.document.querySelector('.gallery-prev'), null);
    assert.equal(win.document.querySelector('.gallery-thumbs'), null);
    assert.ok(win.document.querySelector('.gallery-toolbar')?.textContent?.includes('Foto 1 de 1'));
  } finally {
    await act(async () => root.unmount()); container.remove();
    if (width) Object.defineProperty(win.HTMLElement.prototype, 'clientWidth', width);
    else delete (win.HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
  }
});

test('A system preference change removes active animations and the decorative video', async () => {
  const app = await mount('/');
  assert.ok(ScrollTrigger.getAll().length);
  await act(async () => {
    reduced = true;
    mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change')));
  });
  assert.equal(win.document.documentElement.dataset.motion, 'off');
  assert.equal(ScrollTrigger.getAll().length, 0);
  assert.equal(app.container.querySelector('.hero-preview'), null);
  assert.equal(app.container.querySelector('.hero-film')?.getAttribute('src'), null);
  assert.equal(app.container.querySelector<HTMLElement>('#hero-title')?.style.transform, '');
  assert.equal(app.container.querySelector<HTMLElement>('#hero-title')?.style.opacity, '');
  await app.close();
});

test('Hero film stays muted, respects pause and audio handoff, and keeps its photo after a media error', async () => {
  const { HeroMedia } = await import('./components/HeroMedia');
  const originalPlay = win.HTMLMediaElement.prototype.play;
  const originalPause = win.HTMLMediaElement.prototype.pause;
  let plays = 0;
  win.HTMLMediaElement.prototype.play = async function () { plays++; this.dispatchEvent(new win.Event('playing')); };
  win.HTMLMediaElement.prototype.pause = function () { this.dispatchEvent(new win.Event('pause')); };
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<React.StrictMode><HeroMedia source="/film.mp4" poster="/photo.webp" enabled /></React.StrictMode>));
    const film = container.querySelector('video')!;
    assert.equal(film.muted, true);
    assert.equal(film.hasAttribute('playsinline'), true);
    assert.ok(plays > 0);
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Pausar vídeo de fundo"]')!.click());
    const pausedCount = plays;
    await act(async () => win.document.dispatchEvent(new win.Event('visibilitychange')));
    assert.equal(plays, pausedCount, 'Visibility changes must not undo an explicit pause');
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Reproduzir vídeo de fundo"]')!.click());
    assert.ok(plays > pausedCount);
    await act(async () => win.dispatchEvent(new win.Event('music-open')));
    const interruptedCount = plays;
    await act(async () => win.document.dispatchEvent(new win.Event('visibilitychange')));
    assert.equal(plays, interruptedCount, 'The hero cannot restart itself over music');
    await act(async () => film.dispatchEvent(new win.Event('error')));
    assert.equal(container.querySelector('video'), null);
    assert.equal(container.querySelector('img')?.getAttribute('src'), '/photo.webp');
    assert.equal(container.querySelector('button'), null);
  } finally {
    await act(async () => root.unmount()); container.remove();
    win.HTMLMediaElement.prototype.play = originalPlay;
    win.HTMLMediaElement.prototype.pause = originalPause;
  }
});

test('Hero avoids automatic video downloads under reduced motion or data saving and allows explicit playback', async () => {
  const { HeroMedia } = await import('./components/HeroMedia');
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<HeroMedia source="/film.mp4" poster="/photo.webp" enabled={false} />));
    assert.equal(container.querySelector('video')?.getAttribute('src'), null);
    Object.defineProperty(win.navigator, 'connection', { configurable: true, value: { saveData: true } });
    await act(async () => root.render(<HeroMedia source="/film.mp4" poster="/photo.webp" enabled />));
    assert.equal(container.querySelector('video')?.getAttribute('src'), null);
    await act(async () => container.querySelector<HTMLButtonElement>('button')!.click());
    assert.equal(container.querySelector('video')?.getAttribute('src'), '/film.mp4');
    await act(async () => root.render(<HeroMedia source="/film.mp4" poster="/photo.webp" enabled={false} />));
    assert.equal(container.querySelector('video')?.getAttribute('src'), null);
  } finally {
    await act(async () => root.unmount()); container.remove();
    delete (win.navigator as Navigator & { connection?: unknown }).connection;
  }
});

test('Hero spotlight cycles real photos, titles and destinations together and freezes for interaction', async () => {
  const { HeroCatalogSpotlight } = await import('./components/HeroCatalogSpotlight');
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  const render = (enabled = true, properties = initialProperties) => <React.StrictMode><HeroCatalogSpotlight properties={properties} brand="construalv" initialId="casa-araraquara" enabled={enabled} motion /></React.StrictMode>;
  try {
    await act(async () => root.render(render()));
    const verify = (property: typeof initialProperties[number]) => {
      const link = container.querySelector<HTMLAnchorElement>('.hero-catalog-spotlight')!;
      assert.equal(link.getAttribute('href'), `/construalv/imovel/${property.id}`);
      assert.equal(link.querySelector('strong')?.textContent, property.title);
      assert.equal(link.querySelector('img')?.getAttribute('src'), property.images[0]);
    };
    verify(initialProperties[0]);
    await act(async () => { gsap.getById('hero-construalv-catalog-rotation')!.totalTime(6.025); });
    verify(initialProperties[1]);
    await act(async () => { gsap.getById('hero-construalv-catalog-rotation')!.totalTime(12.525); });
    verify(initialProperties[2]);
    const link = container.querySelector<HTMLElement>('a')!;
    await act(async () => link.dispatchEvent(new win.MouseEvent('pointerover', { bubbles: true })));
    assert.equal(!!gsap.getById('hero-construalv-catalog-rotation'), false);
    verify(initialProperties[2]);
    await act(async () => { link.focus(); link.dispatchEvent(new win.MouseEvent('pointerout', { bubbles: true })); });
    assert.equal(!!gsap.getById('hero-construalv-catalog-rotation'), false);
    await act(async () => link.blur());
    assert.ok(gsap.getById('hero-construalv-catalog-rotation'));
    await act(async () => root.render(render(false)));
    assert.equal(!!gsap.getById('hero-construalv-catalog-rotation'), false, 'Pausing the presentation stops the property rotation too');
    await act(async () => root.render(render(true, initialProperties.slice(0, 2))));
    verify(initialProperties[0]);
    await act(async () => container.querySelector<HTMLAnchorElement>('a')!.click());
    assert.equal(win.location.pathname, '/construalv/imovel/casa-araraquara');
  } finally { await act(async () => root.unmount()); container.remove(); }
  assert.equal(!!gsap.getById('hero-construalv-catalog-rotation'), false);
});

test('Hero spotlight excludes unpublished and other-brand listings, and stays static with one item or reduced motion', async () => {
  const { HeroCatalogSpotlight } = await import('./components/HeroCatalogSpotlight');
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  const properties = [{ ...initialProperties[0], status: 'draft' as const }, { ...initialProperties[1], brands: ['construalv' as const] }, initialProperties[2]];
  try {
    await act(async () => root.render(<HeroCatalogSpotlight properties={properties} brand="acha" enabled motion />));
    assert.equal(container.querySelector('a')?.getAttribute('href'), '/imovel/apartamento-rni-nacoes');
    assert.equal(gsap.getById('hero-acha-catalog-rotation'), undefined);
    await act(async () => root.render(<HeroCatalogSpotlight properties={initialProperties} brand="acha" enabled motion={false} />));
    assert.equal(gsap.getById('hero-acha-catalog-rotation'), undefined);
    await act(async () => root.render(<HeroCatalogSpotlight properties={[]} brand="acha" enabled motion />));
    assert.equal(container.querySelector('a'), null);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test('Hero retries autoplay after buffering and signals the presentation state without undoing a manual pause', async () => {
  const { HeroMedia } = await import('./components/HeroMedia');
  const originalPlay = win.HTMLMediaElement.prototype.play, originalPause = win.HTMLMediaElement.prototype.pause;
  let plays = 0; const states: boolean[] = [];
  win.HTMLMediaElement.prototype.play = async function () { plays++; this.dispatchEvent(new win.Event('playing')); };
  win.HTMLMediaElement.prototype.pause = function () { this.dispatchEvent(new win.Event('pause')); };
  const container = win.document.createElement('div'); win.document.body.appendChild(container); const root = createRoot(container);
  try {
    await act(async () => root.render(<HeroMedia source="/desktop.mp4" mobileSource="/mobile.mp4" enabled onPlaybackChange={state => states.push(state)} />));
    const film = container.querySelector('video')!;
    assert.equal(film.loop, true); assert.equal(film.autoplay, true); assert.equal(film.muted, true);
    const before = plays;
    await act(async () => film.dispatchEvent(new win.Event('canplay')));
    assert.ok(plays > before); assert.equal(states.at(-1), true);
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Pausar apresentação"]')!.click());
    const paused = plays;
    await act(async () => film.dispatchEvent(new win.Event('canplay')));
    assert.equal(plays, paused); assert.equal(states.at(-1), false);
  } finally {
    await act(async () => root.unmount()); container.remove();
    win.HTMLMediaElement.prototype.play = originalPlay; win.HTMLMediaElement.prototype.pause = originalPause;
  }
});

test('Soleira keeps the source section sequence and connects categories, service steps and catalog actions', async () => {
  const app = await mount('/construalv', true);
  try {
    const sections = Array.from(app.container.querySelectorAll('main > section')).map(node => node.id || node.className);
    assert.deepEqual(sections, ['hero', 'sobre', 'tipos', 'imoveis', 'servicos', 'filmes', 'contato']);
    const apartment = app.container.querySelector<HTMLAnchorElement>('.category-1')!;
    await act(async () => apartment.click());
    assert.deepEqual(Array.from(app.container.querySelectorAll('.property-card')).map(card => card.getAttribute('data-property')), ['apartamento-rni-nacoes']);
    assert.equal(win.location.pathname, '/construalv/imoveis');
    assert.equal(new URLSearchParams(win.location.search).get('tipo'), 'apartamento');
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.catalog-back')!.click());
    const questions = app.container.querySelectorAll<HTMLButtonElement>('.guide-question h3 button');
    assert.equal(questions.length, 3);
    assert.equal(questions[0].getAttribute('aria-expanded'), 'true');
    await act(async () => questions[2].click());
    assert.equal(questions[0].getAttribute('aria-expanded'), 'false');
    assert.equal(questions[2].getAttribute('aria-expanded'), 'true');
    await act(async () => app.container.querySelector<HTMLButtonElement>('.guide-answer .fdc-button')!.click());
    assert.equal(win.document.querySelector('.contact-modal .contact-property strong')?.textContent, 'Casa Teresópolis');
    assert.ok(app.container.querySelector('#contato .contact-form'));
  } finally { await app.close(); }
});

test('Featured tours and calls to action keep the correct brand, listing and accessible controls', async () => {
  for (const base of ['', '/construalv']) {
    const app = await mount(base || '/');
    try {
      const root = app.container;
      assert.equal(root.querySelector('#sobre .fdc-button')?.getAttribute('href'), base + '/imoveis');
      assert.equal(root.querySelector('#sobre .discovery-detail')?.getAttribute('href'), base + '/imovel/casa-teresopolis');
      for (const section of ['sobre', 'servicos']) {
        assert.equal(root.querySelectorAll(`#${section} .fdc-point`).length, 10);
        assert.equal(root.querySelectorAll(`#${section} .button.primary`).length, 0);
      }
      if (base) {
        assert.equal(root.querySelectorAll('.room-mosaic button').length, 3);
        await act(async () => root.querySelector<HTMLButtonElement>('.room-mosaic button')!.click());
        assert.ok(win.document.querySelector('.gallery-modal'));
      } else {
        const tabs = root.querySelectorAll<HTMLButtonElement>('.guide-tabs [role="tab"]');
        assert.equal(tabs.length, 3);
        await act(async () => tabs[2].dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, button: 0 })));
        assert.equal(tabs[2].getAttribute('aria-selected'), 'true');
        assert.match(root.querySelector('.guide-answer')!.textContent!, /proposta/);
      }
    } finally { await app.close(); }
  }
});

test('Inline contact preserves attribution and retry identity, and confirms only after a successful response', async () => {
  const { ContactForm } = await import('./components/Contact');
  const fetchBefore = globalThis.fetch, formDataBefore = globalThis.FormData;
  globalThis.FormData = win.FormData as unknown as typeof FormData;
  const sent: Array<Record<string, unknown>> = [];
  globalThis.fetch = async (input, options) => {
    assert.equal(input, '/api/leads');
    sent.push(JSON.parse(String(options?.body)));
    return sent.length === 1 ? Response.json({ error: 'Tente novamente.' }, { status: 503 }) : Response.json({ saved: true });
  };
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  try {
    win.history.replaceState({}, '', '/construalv?utm_source=preview');
    await act(async () => root.render(<ContactForm brand="construalv" property={null} onClose={() => {}} />));
    container.querySelector<HTMLInputElement>('[name="name"]')!.value = 'Teste local';
    container.querySelector<HTMLInputElement>('[name="phone"]')!.value = '+55 51999999999';
    container.querySelector<HTMLInputElement>('[name="privacyConsent"]')!.checked = true;
    await act(async () => container.querySelector('form')!.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })));
    assert.equal(container.querySelector('[role="alert"]')?.textContent, 'Tente novamente.');
    assert.equal(container.querySelector('.success-message'), null);
    await act(async () => container.querySelector('form')!.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })));
    assert.ok(container.querySelector('.success-message'));
    assert.equal(sent[0].externalId, sent[1].externalId);
    assert.equal(sent[1].brand, 'construalv');
    assert.equal(sent[1].privacyConsent, true);
    assert.deepEqual(sent[1].utm, { utm_source: 'preview' });
  } finally {
    await act(async () => root.unmount()); container.remove();
    globalThis.fetch = fetchBefore; globalThis.FormData = formDataBefore;
  }
});

test('Public owner entry presents email/password and consumes activation fragments without a ChatGPT redirect', async () => {
  const { AdminLogin } = await import('./components/AdminLogin');
  for (const invited of [false, true]) {
    win.history.replaceState({}, '', invited ? '/admin/recuperar#recuperar=test-invite-only' : '/admin');
    const container = win.document.createElement('div'); win.document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => { root.render(<AdminLogin onSuccess={() => {}} connectionError="" />); });
    assert.ok(container.querySelector('input[type="email"]'));
    assert.equal(container.querySelector('input[type="password"]')?.getAttribute('autocomplete'), invited ? 'new-password' : 'current-password');
    assert.equal(container.querySelector('a[href*="chatgpt"]'), null);
    assert.equal(win.location.hash, '');
    assert.equal(container.textContent?.includes('test-invite-only'), false);
    assert.ok(container.textContent?.includes(invited ? 'Salvar senha e entrar' : 'Entrar no painel'));
    await act(async () => root.unmount()); container.remove();
  }
});

test('The brand mosaic replays on every fresh page load, ignores old session flags and never repeats on filters or client navigation', async () => {
  for (const [path, brand] of [['/', 'acha'], ['/construalv', 'construalv']]) {
    win.sessionStorage.setItem(`architectural-entry:v1:${brand}`, 'seen');
    const app = await mount(path, false, true);
    try {
      const overlay = app.container.querySelector('[data-preloader-brand]');
      assert.equal(overlay?.getAttribute('data-preloader-brand'), brand);
      assert.ok(app.container.querySelector('.site-content')?.hasAttribute('inert'));
      assert.equal(ScrollTrigger.getAll().length, 0);
      assert.equal(app.container.querySelector('.hero-preview'), null);
      assert.equal(gsap.getById('brand-pixel-preloader'), undefined);
      const photo = overlay?.querySelector<HTMLImageElement>('img');
      assert.ok(photo);
      assert.equal(photo.getAttribute('src'), app.container.querySelector('.hero-photo')?.getAttribute('src'));
      Object.defineProperty(photo, 'naturalWidth', { configurable: true, value: 1500 });
      await act(async () => photo.dispatchEvent(new win.Event('load')));
      const timeline = gsap.getById('brand-pixel-preloader');
      assert.ok(timeline);
      timeline.pause();
      assert.ok(timeline.totalDuration() >= 4.45 && timeline.totalDuration() <= 4.55, 'The slower GSAP opening should last 4.5 seconds');
      await act(async () => { timeline.totalTime(.5); });
      assert.ok(app.container.querySelector('[data-preloader-brand]'));
      assert.equal(ScrollTrigger.getAll().length, 0);
      await act(async () => { timeline.totalTime(2.6); });
      assert.ok(ScrollTrigger.getById('site-hero-depth'));
      const mask = overlay!.querySelector<HTMLCanvasElement>('.entry-pixel-mask')!;
      assert.ok(mask.width <= 384 && mask.height <= 512, 'The canvas remains small on high-density screens');
      assert.ok(canvasPaints.get(mask)!.tiles > 0, 'Intermediate frames use ordered-dither tiles');
      assert.ok(overlay!.querySelector('.entry-brand .brandmark'));
      assert.equal(app.container.querySelector<HTMLElement>('.hero-photo-layer')?.style.clipPath, '');
      await act(async () => { timeline.totalProgress(1); });
      assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
      assert.equal(app.container.querySelector('.site-content')?.hasAttribute('inert'), false);
      assert.equal(win.document.documentElement.style.overflow, '');
      assert.equal(win.sessionStorage.getItem(`architectural-entry:v1:${brand}`), 'seen');
      const pool = Array.from(app.container.querySelectorAll<HTMLButtonElement>('.lifestyle-filters button')).find(b => b.textContent === 'Com piscina')!;
      await act(async () => pool.click());
      assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
      await act(async () => app.container.querySelector<HTMLAnchorElement>('.property-photo-link')!.click());
      await act(async () => app.container.querySelector<HTMLAnchorElement>('.detail-top a')!.click());
      assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
      const otherBrand = app.container.querySelector<HTMLAnchorElement>(`.footer-bottom a[href="${brand === 'acha' ? '/construalv' : '/'}"]`)!;
      assert.ok(otherBrand);
      await act(async () => otherBrand.click());
      assert.equal(app.container.querySelector('[data-preloader-brand]'), null, 'An internal brand switch does not replay the full-page opening');
    } finally { await app.close(); }
    const returned = await mount(path, false, true);
    assert.ok(returned.container.querySelector('[data-preloader-brand]'), 'Reload must replay within the same browser session');
    await returned.close();
    assert.equal(ScrollTrigger.getAll().length, 0);
  }
});

test('The opening has no skip control and Escape does not dismiss it', async () => {
  const app = await mount('/', false, true);
  try {
    assert.equal(app.container.querySelector('.architectural-entry button'), null);
    assert.equal(app.container.querySelector('.chapterbar'), null);
    await act(async () => win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    assert.ok(app.container.querySelector('.architectural-entry'));
    assert.ok(app.container.querySelector('.site-content')?.hasAttribute('inert'));
    await act(async () => app.container.querySelector('.architectural-window img')!.dispatchEvent(new win.Event('load')));
    await act(async () => { gsap.getById('brand-pixel-preloader')!.totalProgress(1); });
    assert.equal(app.container.querySelector('.architectural-entry'), null);
    assert.equal(win.document.documentElement.style.overflow, '');
  } finally { await app.close(); }
});

test('Every fresh public route opens again, with an opacity-only version for reduced motion', async () => {
  for (const [path, reduce] of [['/', true], ['/construalv', true], ['/imoveis?tipo=casa', false], ['/imovel/casa-araraquara', false], ['/construalv/favoritos', false], ['/#filmes', false], ['/privacidade', false]] as const) {
    const app = await mount(path, reduce, true);
    try {
      assert.ok(app.container.querySelector('.architectural-entry'), path);
      await act(async () => app.container.querySelector('.architectural-window img')!.dispatchEvent(new win.Event('load')));
      const timeline = gsap.getById('brand-pixel-preloader')!;
      timeline.pause();
      assert.equal(timeline.totalDuration(), 4.5);
      if (reduce) assert.equal(app.container.querySelector('.architectural-entry')!.classList.contains('is-painted'), false);
      await act(async () => { timeline.totalProgress(1); });
      assert.equal(app.container.querySelector('.site-content')?.hasAttribute('inert'), false);
      assert.equal(win.document.documentElement.style.overflow, '');
    } finally { await app.close(); }
  }
});

test('Resize retains the opening, a hidden tab pauses it, and unmount releases resources', async () => {
  for (const interruption of ['resize', 'hidden', 'unmount']) {
    const hiddenBefore = Object.getOwnPropertyDescriptor(win.document, 'hidden');
    const app = await mount('/', false, true);
    try {
      await act(async () => app.container.querySelector('.architectural-window img')!.dispatchEvent(new win.Event('load')));
      const timeline = gsap.getById('brand-pixel-preloader')!;
      timeline.pause();
      await act(async () => { timeline.totalTime(2.6); });
      await act(async () => {
        if (interruption === 'resize') win.dispatchEvent(new win.Event('resize'));
        if (interruption === 'hidden') {
          timeline.play();
          Object.defineProperty(win.document, 'hidden', { configurable: true, value: true });
          win.document.dispatchEvent(new win.Event('visibilitychange'));
        }
        if (interruption === 'unmount') app.root.render(null);
      });
      if (interruption !== 'unmount') {
        assert.ok(app.container.querySelector('.architectural-entry'));
        if (interruption === 'hidden') {
          assert.equal(timeline.paused(), true);
          Object.defineProperty(win.document, 'hidden', { configurable: true, value: false });
          win.document.dispatchEvent(new win.Event('visibilitychange'));
          assert.equal(timeline.paused(), false);
        }
        await act(async () => { timeline.totalProgress(1); });
      }
      assert.equal(app.container.querySelector('.architectural-entry'), null);
      assert.equal(win.document.documentElement.style.overflow, '');
      assert.equal(gsap.getById('brand-pixel-preloader'), undefined);
    } finally {
      if (hiddenBefore) Object.defineProperty(win.document, 'hidden', hiddenBefore);
      else Reflect.deleteProperty(win.document, 'hidden');
      await app.close();
    }
  }
});

test('A browser without a canvas context still receives the brand and a complete page', async () => {
  const getContext = win.HTMLCanvasElement.prototype.getContext;
  win.HTMLCanvasElement.prototype.getContext = () => null;
  const app = await mount('/construalv', false, true);
  try {
    const photo = app.container.querySelector<HTMLImageElement>('.architectural-window img')!;
    Object.defineProperty(photo, 'naturalWidth', { configurable: true, value: 1500 });
    await act(async () => photo.dispatchEvent(new win.Event('load')));
    const timeline = gsap.getById('brand-pixel-preloader')!;
    timeline.pause();
    assert.equal(app.container.querySelector('.entry-brand img')?.getAttribute('src'), '/marcas/construalv/logo.png');
    assert.equal(app.container.querySelector('.architectural-entry')!.classList.contains('is-painted'), false);
    await act(async () => { timeline.totalProgress(1); });
    assert.equal(app.container.querySelector('.architectural-entry'), null);
    assert.equal(app.container.querySelector('.site-content')?.hasAttribute('inert'), false);
  } finally {
    win.HTMLCanvasElement.prototype.getContext = getContext;
    await app.close();
  }
});

test('A failed photograph still plays the complete branded opening', async () => {
  const app = await mount('/construalv', false, true);
  try {
    await act(async () => app.container.querySelector('.architectural-window img')!.dispatchEvent(new win.Event('error')));
    const timeline = gsap.getById('brand-pixel-preloader')!;
    timeline.pause();
    assert.ok(app.container.querySelector('.architectural-entry'));
    assert.equal(timeline.totalDuration(), 4.5);
    await act(async () => { timeline.totalProgress(1); });
    assert.equal(app.container.querySelector('.architectural-entry'), null);
    assert.equal(win.document.documentElement.style.overflow, '');
  } finally { await app.close(); }
});

test('Stalled image loading starts the full opening instead of skipping it', async () => {
  const app = await mount('/', false, true);
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2600)); });
    const timeline = gsap.getById('brand-pixel-preloader')!;
    timeline.pause();
    assert.ok(app.container.querySelector('.architectural-entry'));
    assert.equal(timeline.totalDuration(), 4.5);
    await act(async () => { timeline.totalProgress(1); });
    assert.equal(app.container.querySelector('.architectural-entry'), null);
    assert.equal(win.document.documentElement.style.overflow, '');
  } finally { await app.close(); }
});

test('A late photo receives the complete mosaic opening instead of the old loading deadline cutting it short', async () => {
  const app = await mount('/construalv', false, true);
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2200)); });
    const photo = app.container.querySelector<HTMLImageElement>('.architectural-window img')!;
    Object.defineProperty(photo, 'naturalWidth', { configurable: true, value: 1500 });
    await act(async () => photo.dispatchEvent(new win.Event('load')));
    const timeline = gsap.getById('brand-pixel-preloader')!;
    assert.ok(timeline);
    timeline.pause();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2500)); });
    assert.ok(app.container.querySelector('[data-preloader-brand]'));
    assert.ok(app.container.querySelector('.site-content')?.hasAttribute('inert'));
    await act(async () => { timeline.totalProgress(1); });
    assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
    assert.equal(win.document.documentElement.style.overflow, '');
  } finally { await app.close(); }
});

test('Late catalog data does not restart an opening already playing after the loading deadline', async () => {
  const fetchBefore = globalThis.fetch;
  let deliver!: (response: Response) => void;
  globalThis.fetch = () => new Promise<Response>(resolve => { deliver = resolve; });
  const app = await mount('/', false, true);
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2600)); });
    const timeline = gsap.getById('brand-pixel-preloader')!;
    timeline.pause();
    await act(async () => { timeline.totalTime(2); });
    await act(async () => { deliver(Response.json({ properties: initialProperties, settings: defaultSettings('acha') })); });
    assert.equal(gsap.getById('brand-pixel-preloader'), timeline);
    assert.equal(timeline.time(), 2);
    assert.ok(app.container.querySelector('.architectural-entry'));
    await act(async () => { timeline.totalProgress(1); });
    assert.equal(app.container.querySelector('.architectural-entry'), null);
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
  } finally { globalThis.fetch = fetchBefore; await app.close(); }
});

test('Lumina ambient motion pauses outside the viewport or a hidden tab and releases resources when disabled', async () => {
  const { LuminaBackdrop } = await import('./components/LuminaBackdrop');
  const originalObserver = globalThis.IntersectionObserver;
  const hiddenDescriptor = Object.getOwnPropertyDescriptor(win.document, 'hidden');
  let hidden = false;
  let notify = (_visible: boolean) => {};
  let disconnects = 0;
  class VisibilityObserver {
    constructor(callback: IntersectionObserverCallback) {
      notify = visible => callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    unobserve() {}
    disconnect() { disconnects++; }
  }
  Object.defineProperty(win.document, 'hidden', { configurable: true, get: () => hidden });
  Object.assign(globalThis, { IntersectionObserver: VisibilityObserver });
  reduced = false;
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<React.StrictMode><LuminaBackdrop enabled /></React.StrictMode>));
    const background = container.querySelector<HTMLElement>('.lumina-atmosphere')!;
    const targets = Array.from(background.children);
    assert.equal(background.dataset.ambientState, 'paused');
    notify(true);
    assert.equal(background.dataset.ambientState, 'playing');
    assert.ok(gsap.getTweensOf(targets[0]).some(tween => !tween.paused()));
    hidden = true; win.document.dispatchEvent(new win.Event('visibilitychange'));
    assert.equal(background.dataset.ambientState, 'paused');
    hidden = false; win.document.dispatchEvent(new win.Event('visibilitychange'));
    assert.equal(background.dataset.ambientState, 'playing');
    notify(false);
    assert.equal(background.dataset.ambientState, 'paused');
    await act(async () => root.render(<React.StrictMode><LuminaBackdrop enabled={false} /></React.StrictMode>));
    assert.equal(background.dataset.ambientState, undefined);
    assert.equal(gsap.getTweensOf(targets).length, 0);
    notify(true); // A queued observer notification must not revive a reverted scene.
    assert.equal(background.dataset.ambientState, undefined);
    assert.equal(gsap.getTweensOf(targets).length, 0);
    assert.ok(disconnects >= 2, 'StrictMode setup and disabled mode both disconnect observers');
  } finally {
    await act(async () => root.unmount()); container.remove();
    Object.assign(globalThis, { IntersectionObserver: originalObserver });
    if (hiddenDescriptor) Object.defineProperty(win.document, 'hidden', hiddenDescriptor);
    else Reflect.deleteProperty(win.document, 'hidden');
  }
});

test('Each collection opens a dedicated catalog for its brand with real matching properties', async () => {
  const cases = [
    { selector: '.category-0', query: 'tipo=casa', ids: ['casa-araraquara', 'casa-teresopolis'] },
    { selector: '.category-1', query: 'tipo=apartamento', ids: ['apartamento-rni-nacoes'] },
    { selector: '.category-2', query: 'estilo=jardim', ids: ['casa-araraquara', 'casa-teresopolis'] },
    { selector: '.category-3', query: 'estilo=piscina', ids: ['casa-teresopolis', 'apartamento-rni-nacoes'] },
  ];
  for (const base of ['', '/construalv']) {
    const app = await mount(base || '/', true);
    try {
      for (const item of cases) {
        const card = app.container.querySelector<HTMLAnchorElement>(item.selector)!;
        assert.equal(card.getAttribute('href'), `${base}/imoveis?${item.query}`);
        await act(async () => card.click());
        assert.equal(win.location.pathname, `${base}/imoveis`);
        assert.equal(win.location.search, `?${item.query}`);
        assert.ok(app.container.querySelector('.catalog-page h1'));
        assert.equal(app.container.querySelector('#sobre'), null);
        assert.deepEqual(Array.from(app.container.querySelectorAll('.property-card')).map(p => p.getAttribute('data-property')), item.ids);
        assert.equal(app.container.querySelectorAll('.lumina-atmosphere.is-global').length, 1);
        await act(async () => app.container.querySelector<HTMLAnchorElement>('.catalog-back')!.click());
        assert.ok(app.container.querySelector('#tipos'));
      }
    } finally { await app.close(); }
  }
});

test('Catalog query filters combine, survive a fresh load and sanitize invalid selection values', async () => {
  let app = await mount('/construalv/imoveis?tipo=apartamento&estilo=piscina', true);
  let saved = '';
  try {
    assert.equal(app.container.querySelector('.property-card')?.getAttribute('data-property'), 'apartamento-rni-nacoes');
    const type = app.container.querySelector<HTMLSelectElement>('[aria-label="Tipo de imóvel"]')!;
    await act(async () => { type.value = 'casa'; type.dispatchEvent(new win.Event('change', { bubbles: true })); });
    assert.equal(app.container.querySelector('.property-card')?.getAttribute('data-property'), 'casa-teresopolis');
    assert.equal(app.container.querySelector('.catalog-intro h1')?.textContent, 'Casas com piscina para alugar.');
    saved = win.location.pathname + win.location.search;
  } finally { await app.close(); }
  app = await mount(saved, true);
  try {
    assert.equal(app.container.querySelectorAll('.property-card').length, 1);
    assert.equal(app.container.querySelector('.property-card')?.getAttribute('data-property'), 'casa-teresopolis');
    assert.equal(app.container.querySelector('[data-preloader-brand]'), null);
  } finally { await app.close(); }
  app = await mount('/imoveis?tipo=castelo&estilo=unknown&quartos=-5&preco=NaN', true);
  try {
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
    assert.equal(app.container.querySelector('.catalog-intro h1')?.textContent, 'Imóveis à venda.');
  } finally { await app.close(); }
});

test('A property detail returns to the exact catalog selection that opened it', async () => {
  const app = await mount('/imoveis?busca=Porto+Alegre&tipo=casa', true);
  try {
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.property-photo-link')!.click());
    assert.equal(win.location.pathname, '/imovel/casa-teresopolis');
    const back = app.container.querySelector<HTMLAnchorElement>('.detail-top .text-link')!;
    assert.equal(back.getAttribute('href'), '/imoveis?busca=Porto+Alegre&tipo=casa');
    await act(async () => back.click());
    assert.equal(app.container.querySelectorAll('.property-card').length, 1);
    assert.equal(app.container.querySelector<HTMLInputElement>('.search-bar input')?.value, 'Porto Alegre');
  } finally { await app.close(); }
});

test('Campaign attribution survives category navigation, property detail and clearing catalog filters', async () => {
  const app = await mount('/?utm_source=instagram&utm_campaign=marcelo', true);
  try {
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.category-0')!.click());
    assert.equal(new URLSearchParams(win.location.search).get('utm_source'), 'instagram');
    assert.equal(new URLSearchParams(win.location.search).get('tipo'), 'casa');
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.property-photo-link')!.click());
    assert.equal(new URLSearchParams(win.location.search).get('utm_campaign'), 'marcelo');
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.detail-top .text-link')!.click());
    await act(async () => app.container.querySelector<HTMLButtonElement>('.filter-button')!.click());
    await act(async () => app.container.querySelector<HTMLButtonElement>('.advanced-filters .text-link')!.click());
    const params = new URLSearchParams(win.location.search);
    assert.equal(params.get('utm_source'), 'instagram');
    assert.equal(params.get('utm_campaign'), 'marcelo');
    assert.equal(params.has('tipo'), false);
    assert.equal(app.container.querySelectorAll('.property-card').length, 3);
  } finally { await app.close(); }
});

test('The photographic footer keeps real brand routes, opens contact and preserves the owner entry', async () => {
  for (const base of ['', '/construalv']) {
    const app = await mount(base || '/', true);
    try {
      const footer = app.container.querySelector('.property-footer')!;
      assert.ok(footer.querySelector('.footer-photo img'));
      assert.ok(footer.querySelector(`a[href="${base}/imoveis?tipo=casa"]`));
      assert.ok(footer.querySelector(`a[href="${base}/imoveis?estilo=piscina"]`));
      assert.equal(footer.querySelector('.footer-bottom a[href="/admin"]')?.getAttribute('href'), '/admin');
      assert.equal(footer.querySelector('a[href*="ouido"]'), null);
      await act(async () => footer.querySelector<HTMLButtonElement>('.footer-invitation button')!.click());
      assert.ok(win.document.querySelector('.contact-modal'));
      await act(async () => win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
      await act(async () => footer.querySelector<HTMLAnchorElement>(`a[href="${base}/imoveis?tipo=casa"]`)!.click());
      assert.equal(win.location.pathname, `${base}/imoveis`);
      assert.equal(new URLSearchParams(win.location.search).get('tipo'), 'casa');
      assert.equal(app.container.querySelectorAll('.property-card').length, 2);
      assert.equal(app.container.querySelector('.architectural-entry'), null);
    } finally { await app.close(); }
  }
});

test('Footer parallax and letter feedback revert with reduced motion and unmount', async () => {
  const app = await mount('/construalv');
  try {
    assert.ok(ScrollTrigger.getById('footer-photo-depth'));
    const mark = app.container.querySelector<HTMLElement>('.footer-wordmark')!;
    const letter = mark.querySelector('.footer-letter')!;
    mark.dispatchEvent(new win.Event('pointerenter'));
    assert.ok(gsap.getTweensOf(letter).length > 0);
    await act(async () => { reduced = true; mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change'))); });
    assert.equal(ScrollTrigger.getById('footer-photo-depth'), undefined);
    assert.equal(gsap.getTweensOf(letter).length, 0);
    assert.equal(app.container.querySelector('.footer-photo img')?.getAttribute('style') || '', '');
  } finally { await app.close(); }
  assert.equal(ScrollTrigger.getAll().length, 0);
});

test('Construalv letters repeat while hovered or focused and stop on exit, hidden tabs and unmount', async () => {
  const app = await mount('/construalv');
  const hiddenBefore = Object.getOwnPropertyDescriptor(win.document, 'hidden');
  try {
    const mark = app.container.querySelector<HTMLElement>('.footer-wordmark')!;
    const loop = gsap.getById('footer-construalv-letter-loop')!;
    assert.ok(loop);
    assert.equal(loop.paused(), true);
    mark.dispatchEvent(new win.Event('pointerenter'));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 1050)); });
    assert.equal(loop.repeat(), -1);
    assert.ok(loop.isActive(), 'The word must keep waving after the old one-shot opening has ended');
    mark.dispatchEvent(new win.Event('focus'));
    mark.dispatchEvent(new win.Event('pointerleave'));
    assert.equal(loop.paused(), false, 'Keyboard focus keeps the same repeating feedback');
    mark.dispatchEvent(new win.Event('blur'));
    assert.equal(loop.paused(), true);
    mark.dispatchEvent(new win.Event('pointerenter'));
    Object.defineProperty(win.document, 'hidden', { configurable: true, value: true });
    win.document.dispatchEvent(new win.Event('visibilitychange'));
    assert.equal(loop.paused(), true);
    Object.defineProperty(win.document, 'hidden', { configurable: true, value: false });
    win.document.dispatchEvent(new win.Event('visibilitychange'));
    assert.equal(loop.paused(), false);
  } finally {
    if (hiddenBefore) Object.defineProperty(win.document, 'hidden', hiddenBefore);
    else Reflect.deleteProperty(win.document, 'hidden');
    await app.close();
  }
  assert.equal(gsap.getById('footer-construalv-letter-loop'), undefined);
  const acha = await mount('/');
  try {
    assert.equal(gsap.getById('footer-construalv-letter-loop'), undefined);
    const loop = gsap.getById('footer-acha-letter-loop')!;
    assert.ok(loop, 'Acha shares the repeating letter wave');
    const mark = acha.container.querySelector<HTMLElement>('.footer-wordmark')!;
    mark.dispatchEvent(new win.Event('focus'));
    assert.equal(loop.paused(), false);
    assert.equal(loop.repeat(), -1);
    mark.dispatchEvent(new win.Event('blur'));
    assert.equal(loop.paused(), true);
    assert.equal(gsap.getById('footer-construalv-signature-morph'), undefined);
  }
  finally { await acha.close(); }
  assert.equal(gsap.getById('footer-acha-letter-loop'), undefined);
});

test('The Construalv signature truly morphs paths, preserves focus and restores the original arrow', async () => {
  const app = await mount('/construalv');
  try {
    const mark = app.container.querySelector<HTMLElement>('.footer-wordmark')!;
    const paths = Array.from(mark.querySelectorAll<SVGPathElement>('.footer-signature-path'));
    const original = paths.map(path => path.getAttribute('d'));
    const morph = gsap.getById('footer-construalv-signature-morph')!;
    assert.ok(morph);
    assert.equal(morph.paused(), true);
    mark.dispatchEvent(new win.Event('pointerenter'));
    assert.equal(morph.repeat(), -1);
    await act(async () => { morph.pause().time(.35); });
    assert.notDeepEqual(paths.map(path => path.getAttribute('d')), original, 'The SVG geometry changes during the transition');
    const between = paths.map(path => path.getAttribute('d'));
    await act(async () => { morph.time(.8); });
    assert.notDeepEqual(paths.map(path => path.getAttribute('d')), between, 'The path resolves to a different geometric symbol');
    morph.play();
    mark.dispatchEvent(new win.Event('focus'));
    mark.dispatchEvent(new win.Event('pointerleave'));
    assert.equal(morph.paused(), false, 'Focus holds the animation after pointer exit');
    mark.dispatchEvent(new win.Event('blur'));
    assert.equal(morph.paused(), true);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 450)); });
    assert.deepEqual(paths.map(path => path.getAttribute('d')), original);
    mark.dispatchEvent(new win.Event('focus'));
    await act(async () => { morph.pause().time(.35); });
    assert.notDeepEqual(paths.map(path => path.getAttribute('d')), original, 'Re-entering after a settled exit must keep all morph steps reusable');
    await act(async () => { reduced = true; mediaQueries.forEach(media => media.dispatchEvent(new win.Event('change'))); });
    assert.equal(gsap.getById('footer-construalv-signature-morph'), undefined);
    assert.deepEqual(paths.map(path => path.getAttribute('d')), original);
  } finally { await app.close(); }
  assert.equal(gsap.getById('footer-construalv-signature-morph'), undefined);
});

test('Footer letter feedback waits until the mandatory opening has finished', async () => {
  const app = await mount('/construalv', false, true);
  try {
    await act(async () => app.container.querySelector('.architectural-window img')!.dispatchEvent(new win.Event('load')));
    const entry = gsap.getById('brand-pixel-preloader')!;
    entry.pause();
    await act(async () => { entry.totalTime(2.6); });
    assert.equal(gsap.getById('footer-construalv-letter-loop'), undefined);
    await act(async () => { entry.totalProgress(1); });
    assert.ok(gsap.getById('footer-construalv-letter-loop'));
  } finally { await app.close(); }
});

test('Touch visitors see a finite letter preview on entering the footer, without replay while stationary', async () => {
  const { PropertyFooter } = await import('./components/PropertyFooter');
  const previousObserver = globalThis.IntersectionObserver;
  let notify = (_visible: boolean) => {};
  let disconnects = 0;
  class FooterObserver {
    constructor(private callback: IntersectionObserverCallback) {}
    observe(target: Element) {
      if (target.matches('.footer-wordmark')) notify = visible => this.callback([{ isIntersecting: visible, intersectionRatio: visible ? 1 : 0 } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    unobserve() {}
    disconnect() { disconnects++; }
  }
  Object.assign(globalThis, { IntersectionObserver: FooterObserver });
  finePointer = false;
  const container = win.document.createElement('div'); win.document.body.appendChild(container);
  const root = createRoot(container);
  const render = (motion: boolean) => <React.StrictMode><PropertyFooter brand="construalv" motion={motion} ready property={initialProperties[0]} onContact={() => {}} /></React.StrictMode>;
  try {
    await act(async () => root.render(render(true)));
    const loop = gsap.getById('footer-construalv-letter-loop')!;
    const morph = gsap.getById('footer-construalv-signature-morph')!;
    await act(async () => notify(true));
    assert.equal(loop.repeat(), 1, 'Two master cycles produce four waves, not an endless automatic animation');
    assert.equal(loop.paused(), false);
    assert.equal(morph.repeat(), 0, 'The automatic morph makes one finite full cycle');
    assert.equal(morph.paused(), false);
    await act(async () => { loop.totalProgress(1); });
    await act(async () => notify(true));
    assert.equal(loop.isActive(), false, 'A stationary footer does not keep restarting the preview');
    await act(async () => { notify(false); notify(true); });
    assert.equal(loop.paused(), false, 'Re-entering the footer permits another short preview');
    await act(async () => root.render(render(false)));
    assert.equal(gsap.getById('footer-construalv-letter-loop'), undefined);
    assert.equal(gsap.getById('footer-construalv-signature-morph'), undefined);
    assert.ok(disconnects > 0);
  } finally {
    await act(async () => root.unmount()); container.remove();
    Object.assign(globalThis, { IntersectionObserver: previousObserver }); finePointer = true;
  }
});

after(() => { ScrollTrigger.disable(); gsap.ticker.sleep(); dom.window.close(); });

test('Sale and rental navigation switches metadata, city selection, budget and both footer logos', async () => {
  const app = await mount('/', true);
  try {
    assert.match(win.document.title, /à venda/);
    assert.equal(app.container.querySelector('.contact-form select[name="city"]'), null);
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.footer-bottom a[href="/construalv"]')!.click());
    assert.match(win.document.title, /para alugar/);
    assert.equal(win.document.querySelector('link[rel="canonical"]')?.getAttribute('href'),'https://acha-construalv-imoveis.vercel.app/construalv');
    assert.equal(app.container.querySelector('.footer-wordmark img')?.getAttribute('src'), '/marcas/construalv/logo.png');
    assert.deepEqual(Array.from(app.container.querySelectorAll<HTMLOptionElement>('select[name="city"] option')).map(o=>o.value),['','Araraquara/SP','Porto Alegre/RS','other']);
    assert.doesNotMatch(app.container.querySelector('.hero-search')!.textContent!,/milhão|milhões/);
    await act(async () => app.container.querySelector<HTMLAnchorElement>('.property-photo-link')!.click());
    assert.match(win.document.title,/para alugar em Araraquara/);
    assert.equal(JSON.parse(win.document.querySelector('#listing-schema')!.textContent!).offers.businessFunction,'http://purl.org/goodrelations/v1#LeaseOut');
    await act(async () => app.container.querySelector<HTMLButtonElement>('.header-contact')!.click());
    assert.ok(win.document.querySelector('.contact-property'));
  } finally { await app.close(); }
});

test('The queue collapses only on playback, can be pinned and keeps one audio element', async () => {
  const { MusicPlayer } = await import('./components/Media');
  const original = globalThis.fetch;
  const container = win.document.createElement('div');
  const root = createRoot(container);
  try {
    globalThis.fetch = async () => Response.json({
      enabled: true, version: 1,
      tracks: ['one', 'two'].map(title => ({ title, url: 'https://music.example/' + title + '.mp3' })),
    });
    await act(async () => { root.render(<MusicPlayer settings={defaultSettings('acha')} />); });
    assert.equal(container.querySelector('audio'), null);
    await act(async () => container.querySelector<HTMLButtonElement>('.music-trigger')!.click());
    await act(async () => { container.querySelector('audio')!.dispatchEvent(new win.Event('error')); });
    assert.equal(container.querySelector('.music-panel p')!.hasAttribute('hidden'), false);
    await act(async () => container.querySelectorAll<HTMLButtonElement>('.music-list button')[1].click());
    assert.equal(container.querySelectorAll('audio').length, 1);
    assert.equal(container.querySelector('audio')!.src, 'https://music.example/two.mp3');
    assert.equal(container.querySelector('audio')!.autoplay, false);
    assert.equal(container.querySelector('.music-panel p')!.hasAttribute('hidden'), true);
    const second = container.querySelector('audio')!;
    await act(async () => { second.dispatchEvent(new win.Event('playing')); });
    assert.ok(container.querySelector('.music-dock'));
    assert.equal(container.querySelector('.music-list'), null);
    await act(async () => container.querySelector<HTMLButtonElement>('.dock-title')!.click());
    assert.equal(container.querySelector('audio'), second);
    await act(async () => container.querySelector<HTMLButtonElement>('.pin-queue')!.click());
    await act(async () => { second.dispatchEvent(new win.Event('ended')); });
    assert.equal(container.querySelector('audio')!.src, 'https://music.example/one.mp3');
    await act(async () => { container.querySelector('audio')!.dispatchEvent(new win.Event('playing')); });
    assert.ok(container.querySelector('.music-list'));
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Recolher player"]')!.click());
    await act(async () => { win.dispatchEvent(new win.Event('property-video-play')); });
    assert.ok(container.querySelector('[aria-label="Reproduzir música"]'));
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Fechar e interromper música"]')!.click());
    assert.equal(container.querySelector('audio'), null);
  } finally {
    globalThis.fetch = original;
    await act(async () => root.unmount());
  }
});

test('Optional clips never mount video or enter the audio queue, even on a legacy YouTube-only site', async () => {
  const { MusicPlayer } = await import('./components/Media');
  const original = globalThis.fetch;
  const container = win.document.createElement('div');
  const root = createRoot(container);
  const videoUrl = 'https://youtu.be/12345678901';
  try {
    for (const legacy of [false, true]) {
      globalThis.fetch = async () => Response.json({
        enabled: true, version: 2,
        tracks: [
          ...(legacy ? [] : [{ title: 'Audio', url: 'https://music.example/one.mp3', videoUrl }]),
          { title: 'Clip', url: videoUrl },
        ],
      });
      await act(async () => { root.render(<MusicPlayer key={String(legacy)} settings={defaultSettings('acha')} />); });
      await act(async () => container.querySelector<HTMLButtonElement>('.music-trigger')!.click());
      assert.equal(container.querySelector('iframe'), null);
      assert.equal(container.querySelectorAll('audio').length, legacy ? 0 : 1);
      assert.equal(container.querySelectorAll('a[href="'+videoUrl+'"]').length, legacy ? 1 : 2);
      assert.equal(container.querySelector('[aria-label="Próxima faixa"]'), null);
      if (legacy) continue;
      const audio = container.querySelector('audio')!;
      await act(async () => { audio.dispatchEvent(new win.Event('playing')); });
      await act(async () => container.querySelector<HTMLButtonElement>('.dock-grip')!.click());
      assert.ok(container.querySelector('.music-peek'));
      assert.equal(container.querySelector('audio'),audio);
      await act(async () => container.querySelector<HTMLButtonElement>('.music-peek')!.click());
      assert.equal(container.querySelector('.music-peek'),null);
      assert.equal(container.querySelector('audio'),audio);
      assert.ok(container.querySelector('[aria-label="Pausar música"]'));
    }
  } finally {
    globalThis.fetch = original;
    await act(async () => root.unmount());
  }
});

test('SoundCloud playback uses the reported duration and moves on only at FINISH', async () => {
  const { MusicPlayer } = await import('./components/Media');
  const original = globalThis.fetch;
  const container = win.document.createElement('div');
  const root = createRoot(container);
  const handlers = new Map<string, (data?: { currentPosition: number }) => void>();
  const widget = {
    bind: (name: string, callback: () => void) => handlers.set(name, callback),
    unbind: (name: string) => handlers.delete(name),
    play: () => handlers.get('play')!(),
    pause: () => handlers.get('pause')!(),
    getDuration: (send: (value: number) => void) => send(230472),
  };
  const Events = { READY: 'ready', PLAY: 'play', PAUSE: 'pause', FINISH: 'finish', PLAY_PROGRESS: 'progress', ERROR: 'error' };
  try {
    Object.assign(win, { SC: { Widget: Object.assign(() => widget, { Events }) } });
    globalThis.fetch = async () => Response.json({
      enabled: true, version: 1,
      tracks: [{ title: 'First', url: 'https://soundcloud.com/artist/first' },
               { title: 'Next', url: 'https://example.org/next.mp3' }],
    });
    await act(async () => { root.render(<MusicPlayer settings={defaultSettings('acha')} />); });
    await act(async () => container.querySelector<HTMLButtonElement>('.music-trigger')!.click());
    await act(async () => container.querySelector<HTMLButtonElement>('.music-list button')!.click());
    await act(async () => { handlers.get('ready')!(); });
    const frame = container.querySelector('iframe');
    assert.ok(frame?.src.startsWith('https://w.soundcloud.com/player/'));
    const slider = container.querySelector<HTMLInputElement>('.song-timeline input')!;
    assert.equal(Number(slider.max), 230.472);
    await act(async () => { handlers.get('progress')!({ currentPosition: 125000 }); });
    assert.equal(slider.value, '125');
    assert.equal(container.querySelector('iframe'), frame);
    assert.ok(container.querySelector('.music-dock'));
    await act(async () => { handlers.get('finish')!(); });
    assert.equal(container.querySelector('audio')?.src, 'https://example.org/next.mp3');
    assert.equal(handlers.size, 0);
  } finally {
    Reflect.deleteProperty(win, 'SC');
    globalThis.fetch = original;
    await act(async () => root.unmount());
  }
});

test('A failed image advances to another photo, then the brand logo, without changing saved records', async () => {
  for (const brand of ['acha', 'construalv']) {
    const app = await mount((brand === 'acha' ? '' : '/construalv') + '/imovel/casa-araraquara', true);
    try {
      const photo = () => app.container.querySelector('.detail-main-photo img');
      for (const src of initialProperties[0].images) {
        assert.equal(photo()?.getAttribute('src'), src);
        await act(async () => { photo()?.dispatchEvent(new win.Event('error')); });
      }
      const logo = '/marcas/' + brand + '/logo.png';
      assert.equal(photo()?.getAttribute('src'), logo);
      await act(async () => { photo()?.dispatchEvent(new win.Event('error')); });
      assert.equal(photo()?.getAttribute('src'), logo);
      assert.equal(win.document.querySelector('meta[property="og:image"]')?.getAttribute('content')?.endsWith(logo), true);
    } finally { await app.close(); }
  }
});

test('Panel recovery confirms Google before asking for a first password, without SMTP', async () => {
  const { AdminLogin } = await import('./components/AdminLogin');
  const previous = globalThis.fetch;
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  const root = createRoot(container);
  let confirmed = false;
  let verify!: (result: { credential: string }) => void;
  const mock = { accounts: { id: {
    initialize: (options: {callback: typeof verify}) => { verify = options.callback; },
    renderButton: (node: HTMLElement) => { node.appendChild(win.document.createElement('button')); },
  } } };
  Object.assign(win, { google: mock });
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (url === '/api/auth/options') return Response.json({ mail: false, google: {clientId: 'test', nonce: 'test'} });
    if (url === '/api/auth/google-recovery') return Response.json({email: 'admin@example.test'});
    return Response.json({ok: true});
  };
  try {
    win.history.replaceState({}, '', '/admin/recuperar');
    await act(async () => root.render(<AdminLogin onSuccess={(reset) => { confirmed = reset; }} connectionError="" />));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 15)); });
    assert.equal(container.querySelector('input'), null);
    assert.match(container.textContent!, /sem envio de e-mail/);
    await act(async () => verify({credential: 'local'}));
    const email = container.querySelector<HTMLInputElement>('input[type=email]')!;
    assert.equal(email.readOnly, true);
    assert.equal(email.value, 'admin@example.test');
    const fields = container.querySelectorAll<HTMLInputElement>('input[autocomplete=new-password]');
    assert.equal(fields.length, 2);
    const fill = (index: number, value: string) => {
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(fields[index], value);
      fields[index].dispatchEvent(new win.Event('input', { bubbles: true }));
    };
    const submit = () => { container.querySelector('form')!.requestSubmit(); };
    await act(async () => { fill(0, 'password-test-one'); fill(1, 'password-test-two'); });
    await act(async () => submit());
    assert.equal(confirmed, false);
    await act(async () => fill(1, 'password-test-one'));
    await act(async () => submit());
    assert.equal(confirmed, true);
    assert.equal(win.location.pathname, '/admin');
    assert.deepEqual(calls, ['/api/auth/options', '/api/auth/google-recovery', '/api/auth/reset-password']);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    Reflect.deleteProperty(win, 'google');
    globalThis.fetch = previous;
  }
});

test('Listing routing keeps purchase and rental selections separate and disables empty teams', async () => {
  const { ListingRouting } = await import('./panel/ListingRouting');
  const before = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    members: [{ id: 'a', name: 'A', email: 'a@example.org' }],
    sectors: [{ id: 'empty', name: 'Vazio', size: 0 }, { id: 'team', name: 'Locação · Araraquara/SP', size: 2 }],
    rules: { construalv: { sector: 'team' } },
  });
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  const root = createRoot(container);
  let current: import('./panel/ListingRouting').Rules = {};
  function Editor() {
    const [rules, setRules] = React.useState<typeof current>();
    return <ListingRouting id="casa" property={initialProperties[0]} rules={rules}
      onChange={next => { current = next; setRules(next); }} />;
  }
  try {
    await act(async () => root.render(<Editor />));
    const [sale, rent] = container.querySelectorAll('select');
    assert.equal(rent.value, 'team');
    assert.equal(!!sale.querySelector('[value=team]'), false, 'do not offer the city rental sector for sales');
    assert.ok(rent.querySelector<HTMLOptionElement>('[value=empty]')?.disabled);
    sale.value = 'people';
    await act(async () => { sale.dispatchEvent(new win.Event('change', { bubbles: true })); });
    await act(async () => { container.querySelector<HTMLInputElement>('[type=checkbox]')!.click(); });
    assert.deepEqual(current, { acha: { members: [{ id: 'a' }] }, construalv: { sector: 'team' } });
    assert.ok(container.querySelector('input[type=tel]'));
    assert.equal(container.querySelector('input[type=email]'), null);
    await act(async () => { container.querySelector<HTMLInputElement>('[type=checkbox]')!.click(); });
    assert.equal(sale.value, 'people', 'removing the last person must not silently restore the default');
    assert.ok(container.textContent?.includes('Selecione pelo menos uma pessoa'));
  } finally {
    globalThis.fetch = before;
    await act(async () => root.unmount());
    container.remove();
  }
});

test('The form offers selling only on general Acha inquiries and labels the contact by intent', async () => {
  const { ContactForm } = await import('./components/Contact');
  const { leadInterest } = await import('./panelData');
  const el = win.document.createElement('div');
  const root = createRoot(el);
  try {
    for (const brand of ['acha', 'construalv'] as const) {
      for (const property of [null, initialProperties[0]]) {
        await act(async () => root.render(<ContactForm key={brand + property?.id} brand={brand} property={property} onClose={() => {}} />));
        const choices = Array.from(el.querySelectorAll<HTMLOptionElement>('[name=interest] option'), o => leadInterest(brand, o.value));
        assert.deepEqual(choices, brand === 'construalv' ? ['Locação','Agendamento'] :
          property ? ['Compra','Agendamento'] : ['Compra','Venda','Agendamento']);
      }
    }
  } finally { await act(async () => root.unmount()); }
});
