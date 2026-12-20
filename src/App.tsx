import { brandRoot, propertyUrl, listingImages, listingLogo } from './listing';
import { catalogError, readPublicCatalog } from './publicCatalog';
import { metadata, updateHead } from './seo';
import { rentalCities, rentalDescription, rentalPrice } from './rentals';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Bath, BedDouble, Check, Heart, LayoutGrid, List, MapPin, Maximize2, Menu, Play, Search, SlidersHorizontal, X } from 'lucide-react';
import { api, money } from './api';
import { catalogUrl, catalogTitle, emptyCatalogFilters, readCatalogFilters, matchesCatalog, type CatalogFilters } from './catalogFilters';
import { navigate } from './navigation';
import type { Brand, BrandSettings, Property } from './types';
import { SoleiraSections, SoleiraServices } from './components/SoleiraSections';
import { Contact, ContactForm } from './components/Contact';
import { HeroMedia } from './components/HeroMedia';
import { HeroCatalogSpotlight } from './components/HeroCatalogSpotlight';
import { MotionText } from './components/MotionText';
import { LuminaBackdrop } from './components/LuminaBackdrop';
import { BrandMark } from './components/BrandMark';
import { PropertyFooter } from './components/PropertyFooter';
import { Gallery, MusicPlayer, VideoModal } from './components/Media';
import { ArchitecturalPreloader, useArchitecturalEntry } from './components/ArchitecturalPreloader';
import * as Dialog from '@radix-ui/react-dialog';

import { useSiteAnimations, useCatalogAnimations, useSiteInteractions } from './animations';

const scrollBehavior = (): ScrollBehavior => document.documentElement.dataset.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

export { brandRoot, propertyUrl } from './listing';
function usePath() {
  const [path, setPath] = useState(() => ({ pathname: location.pathname, search: location.search }));
  useEffect(() => {
    let previousPath = location.pathname;
    const on = () => {
      const nextPath = location.pathname;
      if (nextPath !== previousPath) window.scrollTo({ top: 0, behavior: 'instant' });
      previousPath = nextPath;
      setPath({ pathname: nextPath, search: location.search });
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}
export function Link({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} href={href} onClick={e => { props.onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || props.target || !href?.startsWith('/') || href.startsWith('/signin-') || href.startsWith('/signout-')) return; e.preventDefault(); navigate(href); }}>{children}</a>;
}
export function App() {
  const siteRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const collectionsRef = useRef<HTMLElement>(null);
  const catalogHeadingRef = useRef<HTMLHeadingElement>(null);
  const [railEdges, setRailEdges] = useState({ start: true, end: false });
  const route = usePath(), path = route.pathname.replace(/\/+$/, '') || '/', brand: Brand = /^\/construalv(?:\/|$)/.test(path) ? 'construalv' : 'acha', base = brandRoot(brand);
  const renting = brand === 'construalv';
  const privacyPage = path === base + '/privacidade';
  const catalogPage = path === `${base}/imoveis`;
  const [properties, setProperties] = useState<Property[]>([]), [settings, setSettings] = useState<BrandSettings | null>(null), [loading, setLoading] = useState(true), [loadError, setLoadError] = useState('');
  const [contact, setContact] = useState<Property | 'general' | null>(null), [video, setVideo] = useState<Property | null>(null), [gallery, setGallery] = useState<{ property: Property; index: number } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(() => window.scrollY > 40);
  useEffect(() => {
    const update = () => setHeaderScrolled(window.scrollY > 40);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [path]);
  const [motion, setMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMotion(!preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => { document.documentElement.dataset.motion = motion ? 'on' : 'off'; }, [motion]);
  useEffect(() => {
    setHomeFilters(emptyCatalogFilters());
    setFavoriteFilters(emptyCatalogFilters());
    setContact(null);
  }, [brand]);
  const favoritesKey = 'saved-properties-' + brand;
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(favoritesKey) ?? localStorage.getItem('saved-properties') ?? '[]');
      setFavorites(Array.isArray(ids) ? ids.filter(i => typeof i === 'string') : []);
    } catch { setFavorites([]); }
  }, [favoritesKey]);
  const [catalogView, setCatalogView] = useState<'grid' | 'list'>('grid');
  const [homeFilters, setHomeFilters] = useState<CatalogFilters>(emptyCatalogFilters);
  const [favoriteFilters, setFavoriteFilters] = useState<CatalogFilters>(emptyCatalogFilters);
  const [advanced, setAdvanced] = useState(false);
  const favoritePage = path === `${base}/favoritos`;
  const localFilters = favoritePage ? favoriteFilters : homeFilters;
  const setLocalFilters = favoritePage ? setFavoriteFilters : setHomeFilters;
  const filters = catalogPage ? readCatalogFilters(route.search, brand) : localFilters;
  const { search, type, bedrooms, budget, lifestyle } = filters;
  function setFilter(key: keyof CatalogFilters, value: string) {
    if (catalogPage) navigate(catalogUrl(brand, { ...filters, [key]: value }), { replace: true, scroll: false });
    else setLocalFilters(previous => ({ ...previous, [key]: value }));
  }
  const setSearch = (value: string) => setFilter('search', value), setType = (value: string) => setFilter('type', value), setBedrooms = (value: string) => setFilter('bedrooms', value), setBudget = (value: string) => setFilter('budget', value), setLifestyle = (value: string) => setFilter('lifestyle', value);
  const selectionTitle = catalogTitle(filters);
  const catalogHeading = selectionTitle.replace(' para conhecer', '').replace(/\.$/, renting ? ' para alugar.' : ' à venda.');
  const catalogReturn = (() => {
    try {
      const target = typeof history.state?.catalogReturn === 'string' ? new URL(history.state.catalogReturn, location.origin) : null;
      return target?.origin === location.origin && target.pathname === `${base}/imoveis` ? catalogUrl(brand, readCatalogFilters(target.search, brand)) : catalogUrl(brand);
    } catch { return catalogUrl(brand); }
  })();
  const previousCatalogPath = useRef(path);
  useEffect(() => {
    const changed = previousCatalogPath.current !== path;
    previousCatalogPath.current = path;
    if (!changed || !catalogPage) return;
    const frame = requestAnimationFrame(() => catalogHeadingRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [path, catalogPage]);
  useEffect(() => {
    const rail = collectionsRef.current;
    const selected = rail?.querySelector<HTMLElement>('[aria-current="page"]');
    if (rail && selected && rail.scrollWidth > rail.clientWidth) {
      const left = selected.offsetLeft - rail.offsetLeft;
      if (left < rail.scrollLeft || left + selected.offsetWidth > rail.scrollLeft + rail.clientWidth) rail.scrollTo({ left: Math.max(0, left - 16), behavior: scrollBehavior() });
    }
  }, [catalogPage, type, lifestyle]);
  const detailId = path.match(/\/imovel\/([a-z0-9-]+)$/)?.[1], detail = properties.find(p => p.id === detailId);
  const lastVisit = useRef('');
  useEffect(() => {
    if (lastVisit.current === path) return;
    const page = path === (base || '/') ? 'inicio' : path.slice(base.length + 1);
    if (detailId && (!detail || loading)) return;
    lastVisit.current = path;
    if (!['inicio','imoveis','favoritos'].includes(page) && !detailId) return;
    void fetch('/api/painel/visit', { method:'POST', headers:{'content-type':'application/json'},
      body: JSON.stringify({brand, page}), credentials:'omit', keepalive:true, referrerPolicy:'origin' }).catch(() => {});
  }, [path, base, brand, detailId, detail, loading]);
  const cities = renting ? rentalCities(properties) : [];
  const pending = useRef<AbortController | null>(null);
  function onPhotoError(event: React.SyntheticEvent) {
    const image = event.target;
    if (!(image instanceof Element) || image.tagName !== 'IMG') return;
    const src = image.getAttribute('src');
    if (!src || src === listingLogo(brand)) return;
    // A reload can retry temporary failures. A tour may have its own photo order.
    const removePhoto = (p: Property) => p.images.includes(src)
      ? { ...p, images: listingImages(brand, p.images.filter(url => url !== src)) }
      : p;
    if (properties.some(p => p.images.includes(src))) {
      setProperties(current => current.map(removePhoto));
    }
    if (gallery?.property.images.includes(src)) {
      setGallery(current => {
        if (!current) return null;
        const property = removePhoto(current.property);
        return { property, index: Math.min(current.index, property.images.length - 1) };
      });
    }
  }
  function refresh() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setLoadError('');
    api<unknown>(`/api/catalog?brand=${brand}`, { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        const catalog = readPublicCatalog(brand, data);
        setProperties(catalog.properties);
        setSettings(catalog.settings);
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError(catalogError); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  }
  useEffect(() => {
    setProperties([]);
    setSettings(null);
    refresh();
    return () => pending.current?.abort();
  }, [brand]);
  useEffect(() => {
    document.documentElement.dataset.brand = brand;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#1c31a5');
    if (!path.startsWith('/admin') && (!detailId || !loading)) updateHead(metadata(brand, path, properties));
  }, [brand, path, properties, detailId, loading]);
  useEffect(() => setMobileMenu(false), [path]);
  useEffect(() => { const on = () => refresh(); window.addEventListener('catalog-updated', on); return () => window.removeEventListener('catalog-updated', on); }, [brand]);
  function toggleFavorite(id: string) { setFavorites(current => { const next = current.includes(id) ? current.filter(i => i !== id) : [...current, id]; try { localStorage.setItem(favoritesKey, JSON.stringify(next)); } catch {} return next; }); }
  function clearFilters() { if (catalogPage) navigate(catalogUrl(brand), { replace: true, scroll: false }); else setLocalFilters(emptyCatalogFilters()); }
  const filtered = properties.filter(p => (!favoritePage || favorites.includes(p.id)) && matchesCatalog(p, filters));
  const emptySelection = favoritePage && !properties.some(p => favorites.includes(p.id));
  const landingPage = !catalogPage && !detailId && !favoritePage && !privacyPage;
  const heroProperty = properties.find(p => p.id === 'casa-teresopolis') || properties[0];
  const heroFilmProperty = cinematicHeroProperty(properties, brand) || heroProperty;
  const entry = useArchitecturalEntry(brand, path);
  const animationOptions = { enabled: motion, ready: !loading && !path.startsWith('/admin') && entry.readyForSite, route: path, framedIntro: entry.framedIntro };
  const catalogKey = `${catalogView}:${filtered.map(property => property.id).join('|')}`;
  useEffect(() => {
    const rail = catalogRef.current;
    if (!rail) return;
    const update = () => {
      const start = rail.scrollLeft <= 2, end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      setRailEdges(previous => previous.start === start && previous.end === end ? previous : { start, end });
    };
    update();
    rail.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(rail);
    return () => { rail.removeEventListener('scroll', update); observer?.disconnect(); };
  }, [catalogKey, loading, path]);
  function moveCatalog(direction: number) {
    const rail = catalogRef.current;
    if (rail) rail.scrollBy({ left: direction * ((rail.firstElementChild?.getBoundingClientRect().width || 320) + 20), behavior: scrollBehavior() });
  }
  useSiteAnimations(siteRef, animationOptions);
  useCatalogAnimations(siteRef, { ...animationOptions, catalogKey });
  useSiteInteractions(siteRef, { ...animationOptions, catalogKey });
  return <div ref={siteRef} onErrorCapture={onPhotoError} data-site-brand={brand} className="public-site">
    <link rel="icon" type="image/x-icon" href={`/marcas/${brand}/favicon.ico`} />
    <link rel="icon" type="image/png" sizes="180x180" href={`/marcas/${brand}/icone-180.png`} />
    <link rel="apple-touch-icon" sizes="180x180" href={`/marcas/${brand}/icone-180.png`} />
    <LuminaBackdrop global enabled={motion && entry.readyForSite} />
    {entry.active && <ArchitecturalPreloader key={brand} brand={brand} motion={motion} image={heroFilmProperty ? presentationImages(heroFilmProperty).hero : undefined} ready={!loading} failed={!loading && (!!loadError || !heroFilmProperty?.images[0])} onReveal={entry.reveal} onFinish={entry.finish} />}
    <div className="site-content" inert={entry.active}>
    <a className="skip-link" href="#main">Pular para o conteúdo</a>
    <header className={`site-header ${landingPage ? 'is-landing' : ''} ${headerScrolled ? 'is-scrolled' : ''}`}>
      <nav className="main-nav" aria-label="Navegação principal">
        <Link href={base || '/'}>Início</Link>
        <Link href={`${base || '/'}#sobre`}>Sobre</Link>
        <Link href={catalogUrl(brand)}>{renting ? 'Aluguéis' : 'À venda'}</Link>
        <Link href={`${base || '/'}#servicos`}>Como funciona</Link>
        <Link href={`${base || '/'}#filmes`}>Vídeos</Link>
      </nav>
      <Link className="logo-link" href={base || '/'} aria-label={brand === 'acha' ? 'Acha Seu Imóvel, início' : 'Construalv, início'}><BrandMark brand={brand} sizes="(max-width: 759px) 114px, 144px" /></Link>
      <div className="header-right">
        <Link href={`${base}/favoritos`} className="saved-link"><Heart size={16} />Sua seleção{favorites.length > 0 && <span>{favorites.length}</span>}</Link>
        <button className="button header-contact" onClick={() => setContact(renting && detail ? detail : 'general')}>Falar com a equipe <ArrowUpRight size={17} /></button>
        <MobileNavigation brand={brand} open={mobileMenu} onOpenChange={setMobileMenu} savedCount={favorites.length} onContact={() => { setMobileMenu(false); setContact(renting && detail ? detail : 'general'); }} />
      </div>
    </header>
    <main id="main" tabIndex={-1} className={landingPage ? 'landing-page' : catalogPage ? 'catalog-page' : undefined}>
      {privacyPage ? <section className="privacy-page section-shell"><Link href={base || '/'} className="text-link">Voltar ao início <ArrowUpRight size={16} /></Link><h1>Seus dados, com cuidado.</h1><p>Quando você envia um formulário, registramos seu nome, WhatsApp, e-mail, quando informado, mensagem e imóvel de interesse para que a equipe possa responder à solicitação.{renting && ' Usamos a cidade de interesse para encaminhar sua consulta de aluguel à equipe local no Deskcomm.'}</p><p>Esses dados ficam disponíveis para a equipe responsável pelo atendimento. Quando a integração comercial estiver ativa, poderão ser encaminhados ao CRM usado pela empresa para acompanhar o seu interesse.</p><p>Contamos as visualizações por página, marca e dia, sem identificar visitantes. A seleção de favoritos fica salva apenas neste navegador. Players externos de música são carregados quando você decide abrir o player, e usam os serviços do provedor escolhido.</p><p>Para pedir correção ou exclusão das informações, envie uma solicitação pelo formulário de contato, informando que deseja tratar dos seus dados.</p><button className="button primary" onClick={() => setContact(renting && detail ? detail : 'general')}>Falar com a equipe <ArrowUpRight size={18} /></button></section> : detailId ? <>
        {loading ? <Loading /> : loadError ? <ErrorState message={loadError} onRetry={refresh} /> : !detail ? <div className="empty-state"><h1>Imóvel não encontrado.</h1><p>Este anúncio pode ter sido atualizado ou retirado do catálogo.</p><Link href={base || '/'} className="button primary">{renting ? 'Ver aluguéis' : 'Ver imóveis'} <ArrowRight size={17} /></Link></div> : <>
          <div className="detail-top section-shell"><Link href={catalogReturn} className="text-link"><ArrowRight className="flip" size={16} />{renting ? 'Voltar aos aluguéis' : 'Voltar aos imóveis'}</Link><span>{detail.type === 'casa' ? 'Casa' : 'Apartamento'} · {detail.city || 'Localização a confirmar'}</span></div>
          <section className="detail-heading section-shell"><div><p className="location-line"><MapPin size={15} />{detail.neighborhood}{detail.city ? `, ${detail.city} / ${detail.state}` : ''}</p><h1>{detail.title}{renting ? ' para alugar' : ' à venda'}</h1><p>{renting ? rentalDescription(detail) : detail.subtitle}</p></div><button className={`favorite-button detail-save ${favorites.includes(detail.id) ? 'is-saved' : ''}`} aria-label={favorites.includes(detail.id) ? 'Retirar da seleção' : 'Salvar imóvel'} onClick={() => toggleFavorite(detail.id)}><Heart fill={favorites.includes(detail.id) ? 'currentColor' : 'none'} size={20} />{favorites.includes(detail.id) ? 'Na sua seleção' : 'Salvar imóvel'}</button></section>
          <section className="detail-gallery section-shell"><button className="detail-main-photo" onClick={() => setGallery({ property: detail, index: 0 })} aria-label="Abrir galeria de fotos"><img src={detail.images[0]} alt={`Vista do imóvel ${detail.title}`} fetchPriority="high" /><span className="photo-action"><LayoutGrid size={16} />Ver todas as fotos</span></button><div className="detail-secondary-photos">{detail.images.slice(1, 3).map((src, i) => <button key={src} onClick={() => setGallery({ property: detail, index: i + 1 })} aria-label={`Abrir foto ${i + 2}`}><img src={src} alt={`${detail.title}, outro ambiente`} /></button>)}</div></section>
          <section className="detail-body section-shell"><div className="detail-story"><PropertyFacts p={detail} /><h2>{renting ? 'Conheça o imóvel para alugar.' : 'Um olhar por dentro.'}</h2><p className="detail-description">{detail.description}</p><h3>O que faz parte deste lugar</h3><ul className="feature-list">{detail.features.map(f => <li key={f}><Check size={16} />{f}</li>)}</ul>{detail.totalArea && <p className="muted">Área total: {detail.totalArea.toLocaleString('pt-BR')} m².</p>}{detail.video && <button className="detail-video-teaser" onClick={() => setVideo(detail)}><img src={detail.videoPoster || detail.images[0]} alt="" /><span><span className="play-disc"><Play size={22} fill="currentColor" /></span><strong>Conheça em vídeo</strong><small>Veja os espaços no seu tempo.</small></span><ArrowUpRight size={22} /></button>}</div><aside className="detail-contact-box"><span>{renting ? 'Aluguel mensal' : 'Valor de venda'}</span><strong className="detail-price">{renting ? rentalPrice(detail) : detail.priceVisibility === 'show' && detail.priceCents ? money(detail.priceCents) : 'Sob consulta'}</strong><p>{renting ? 'Consulte a disponibilidade, o valor mensal, o IPTU e eventuais taxas de condomínio com a equipe de locação.' : 'Consulte o preço de venda, a documentação e as condições para fazer uma proposta.'}</p><button className="button primary full-width" onClick={() => setContact(detail)}>{renting ? 'Consultar aluguel' : 'Consultar compra'} <ArrowUpRight size={18} /></button>{!renting && settings?.whatsapp && <a className="button secondary full-width" href={whatsappUrl(settings.whatsapp, detail.title)} target="_blank" rel="noreferrer">Conversar no WhatsApp <ArrowUpRight size={18} /></a>}<small>{renting ? 'Confirme as garantias aceitas e os horários de visita.' : 'A visita será confirmada pela equipe.'}</small></aside></section>
        </>}
      </> : <>
        {landingPage && <Hero brand={brand} property={heroFilmProperty} properties={properties} motion={motion} spotlightReady={!entry.active} videoEnabled={motion && entry.readyForSite} onSubmit={() => navigate(catalogUrl(brand, filters))} onContact={() => setContact(renting && detail ? detail : 'general')} search={search} onSearch={setSearch} type={type} onType={setType} budget={budget} onBudget={setBudget} bedrooms={bedrooms} onBedrooms={setBedrooms} />}
        {landingPage && <SoleiraSections brand={brand} properties={properties} featured={heroProperty} motion={motion} onGallery={setGallery} onChoose={(nextType, nextLifestyle) => navigate(catalogUrl(brand, { type: nextType, lifestyle: nextLifestyle }))} onNavigate={navigate} />}
        {catalogPage && <section className="catalog-intro section-shell"><Link href={`${base || '/'}#tipos`} className="text-link catalog-back"><ArrowRight className="flip" size={17} />Voltar às coleções</Link><div className="catalog-intro-heading"><h1 ref={catalogHeadingRef} tabIndex={-1}>{catalogHeading}</h1><p>{renting ? 'Filtre por bairro, número de quartos e valor mensal do aluguel.' : 'Compare as opções de compra por localização, dormitórios e preço de venda.'}</p></div><nav ref={collectionsRef} className="catalog-collections" aria-label="Coleções de imóveis">{[{ label: 'Todos os imóveis', values: {} }, { label: 'Casas', values: { type: 'casa' } }, { label: 'Apartamentos', values: { type: 'apartamento' } }, { label: 'Com jardim', values: { lifestyle: 'jardim' } }, { label: 'Com piscina', values: { lifestyle: 'piscina' } }].map(item => { const href = catalogUrl(brand, item.values); const active = (item.values.type || '') === type && (item.values.lifestyle || '') === lifestyle; return <Link key={item.label} href={href} aria-current={active ? 'page' : undefined}>{item.label}<ArrowUpRight size={15} /></Link>; })}</nav></section>}
        <section className="catalog section-shell" id="imoveis"><div className={`section-heading ${catalogPage ? 'sr-only' : ''}`} data-reveal=""><div><span className="mono-label">{renting ? 'Catálogo de locação' : favoritePage ? 'Guardados por você' : 'Casas e apartamentos'}</span><h2>{renting ? (favoritePage ? 'Aluguéis salvos.' : <>Casas e apartamentos<br /><em>para alugar.</em></>) : favoritePage ? <>Sua seleção<br />de imóveis.</> : <>Casas e apartamentos<br /><em>à venda.</em></>}</h2></div><p>{renting ? (favoritePage ? 'Reveja os imóveis que você salvou para alugar.' : 'Compare a área, os quartos e a localização. Consulte as condições de aluguel de cada imóvel.') : favoritePage ? 'Os imóveis que você salvou neste navegador, reunidos para olhar com calma.' : 'Compare os imóveis à venda, veja as fotos e salve as opções que você gostaria de visitar.'}</p></div>
          <details className="catalog-filter-panel"><summary><SlidersHorizontal size={17} />Refinar busca{[search, type, bedrooms, budget, lifestyle].filter(Boolean).length > 0 && <span className="filter-count">{[search, type, bedrooms, budget, lifestyle].filter(Boolean).length}</span>}<span className="filter-summary-arrow"><ArrowRight size={17} /></span></summary><div className="catalog-filter-content"><form className="search-bar" onSubmit={e => { e.preventDefault(); document.querySelector('#results')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }); }}><label className="search-location"><span>ONDE VOCÊ QUER MORAR?</span><div><MapPin size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cidade, bairro ou imóvel" maxLength={120} aria-label="Buscar cidade, bairro ou imóvel" /></div></label><label><span>TIPO DE IMÓVEL</span><select value={type} onChange={e => setType(e.target.value)} aria-label="Tipo de imóvel"><option value="">Todos os espaços</option><option value="casa">Casa</option><option value="apartamento">Apartamento</option></select></label><button className={`filter-button ${advanced ? 'is-active' : ''}`} type="button" onClick={() => setAdvanced(!advanced)} aria-expanded={advanced}><SlidersHorizontal size={18} />Filtros</button><button className="button primary search-submit" type="submit"><Search size={18} /><span>Encontrar</span></button></form>
          {advanced && <div className="advanced-filters"><label>Dormitórios<select value={bedrooms} onChange={e => setBedrooms(e.target.value)}><option value="">Qualquer quantidade</option><option value="2">2 ou mais</option><option value="3">3 ou mais</option><option value="4">4 ou mais</option></select></label><label>{renting ? 'Aluguel mensal máximo' : 'Preço máximo informado'}<select value={budget} onChange={e => setBudget(e.target.value)}><option value="">Todos, inclusive sob consulta</option><BudgetOptions renting={renting} /></select></label><button className="text-link" type="button" onClick={clearFilters}>Limpar filtros <X size={14} /></button></div>}
          <div className="lifestyle-filters" role="group" aria-label="Preferências de moradia"><span>O que importa para você?</span>{[{ key: '', name: 'Todos' }, { key: 'jardim', name: 'Com jardim' }, { key: 'piscina', name: 'Com piscina' }, { key: 'home office', name: 'Home office' }].map(f => <button key={f.key} className={lifestyle === f.key ? 'selected' : ''} onClick={() => setLifestyle(f.key)} aria-pressed={lifestyle === f.key}>{f.name}{lifestyle === f.key && <Check size={13} />}</button>)}</div>
          </div></details>
          <div id="results" className="catalog-results">{loading ? <Loading /> : loadError ? <ErrorState message={loadError} onRetry={refresh} /> : filtered.length ? <><div className="result-caption"><div className="result-summary"><span role="status" aria-live="polite">{filtered.length} {renting ? (filtered.length === 1 ? 'imóvel para alugar' : 'imóveis para alugar') : filtered.length === 1 ? 'imóvel à venda' : 'imóveis à venda'}</span><span className="result-note">{renting ? 'Consulte as condições de locação' : 'Disponibilidade e condições a confirmar'}</span></div><div className="catalog-toolbar">{!catalogPage && catalogView === 'grid' && filtered.length > 1 && <div className="catalog-rail-controls" role="group" aria-label="Navegar pelos imóveis"><button type="button" className="icon-button" aria-label="Imóveis anteriores" disabled={railEdges.start} onClick={() => moveCatalog(-1)}><ArrowRight className="flip" size={20} /></button><button type="button" className="icon-button" aria-label="Próximos imóveis" disabled={railEdges.end} onClick={() => moveCatalog(1)}><ArrowRight size={20} /></button></div>}<div className="catalog-view-switch" role="group" aria-label="Visualização do catálogo"><button type="button" aria-label="Ver em grade" title="Ver em grade" aria-pressed={catalogView === 'grid'} onClick={() => setCatalogView('grid')}><LayoutGrid size={17} /></button><button type="button" aria-label="Ver em lista" title="Ver em lista" aria-pressed={catalogView === 'list'} onClick={() => setCatalogView('list')}><List size={18} /></button></div></div></div><div ref={catalogRef} className={`property-grid ${catalogView === 'list' ? 'is-list' : ''}`}>{filtered.map((p, i) => <PropertyCard key={p.id} p={p} brand={brand} index={i} saved={favorites.includes(p.id)} onFavorite={() => toggleFavorite(p.id)} onVideo={() => setVideo(p)} />)}</div></> : <div className="empty-state"><Heart size={32} strokeWidth={1.2} /><h3>{emptySelection ? 'Sua seleção começa aqui.' : 'Ainda não encontramos esse espaço.'}</h3><p>{emptySelection ? 'Toque no coração de um imóvel para guardá-lo e voltar depois.' : 'Experimente outra cidade ou ajuste os filtros.'}</p>{emptySelection ? <Link className="button secondary" href={base || '/'}>Explorar imóveis <ArrowUpRight size={16} /></Link> : <button className="button secondary" onClick={clearFilters}>Limpar filtros <X size={16} /></button>}</div>}</div>
        </section>
        {landingPage && <>
          {heroProperty && <SoleiraServices key={brand} renting={renting} property={heroProperty} motion={motion} onContact={() => setContact(heroProperty)} onVideo={() => setVideo(heroProperty)} />}
          <section className="video-section" id="filmes"><div className="section-shell"><div className="section-heading" data-reveal=""><div><span className="section-label">{renting ? 'Aluguéis em vídeo' : 'Visitas em vídeo'}</span><h2 className="lumina-display"><span className="lumina-title-line">Entre.</span><em className="lumina-title-line">Sinta o espaço.</em></h2></div><p>{renting ? 'Veja os ambientes das casas e dos apartamentos para alugar antes de marcar uma visita.' : 'Veja a luz, acompanhe os ambientes e conheça os detalhes antes de combinar uma visita.'}</p></div><div className="video-grid">{properties.filter(p => p.video).map(p => <button key={p.id} className="video-card" onClick={() => setVideo(p)} aria-label={`Assistir ao vídeo de ${p.title}`}><div className="video-cover"><img src={p.images[0]} alt={`Ambiente de ${p.title}`} loading="lazy" width="900" height="1100" /><span className="video-play"><Play size={22} fill="currentColor" /></span><span className="video-watch">Assistir ao tour <ArrowUpRight size={16} /></span></div><div className="video-card-caption"><div><small>{p.city || 'Localização a confirmar'}</small><h3>{p.title}</h3></div><span>{p.area.toLocaleString('pt-BR')} m²</span></div></button>)}</div>{!loading && !loadError && !properties.some(p => p.video) && <p className="video-empty">Os próximos vídeos dos imóveis aparecerão aqui. Enquanto isso, conheça as fotos do catálogo.</p>}</div></section>
          <section className="soleira-contact section-shell closing" id="contato">
            <div className="soleira-contact-main"><div className="closing-content"><h2><span>{renting ? 'Onde você quer' : 'Vamos falar'}</span><em>{renting ? 'alugar?' : 'de compra?'}</em></h2><p>{renting ? 'Indique a cidade, o bairro e o valor que pretende pagar por mês. A equipe de locação poderá orientar sua busca.' : 'Conte onde quer comprar e quanto pretende investir. A equipe pode esclarecer dúvidas sobre os imóveis e combinar uma visita.'}</p></div>
              <div className="soleira-contact-form"><ContactForm cities={cities} key={brand} brand={brand} property={null} onClose={() => document.querySelector('#imoveis')?.scrollIntoView({ behavior: scrollBehavior() })} /></div>
            </div>
            <aside className="contact-guide"><BrandMark brand={brand} /><div><h3>{renting ? <>Dúvidas sobre<br /><em>o aluguel?</em></> : <>Escolha com calma.<br /><em>Conte com a equipe.</em></>}</h3><p>{renting ? 'Pergunte sobre o contrato, a documentação necessária e as garantias aceitas para o imóvel.' : 'Fotos, vídeos e detalhes para conhecer os espaços. Uma conversa para entender o próximo passo.'}</p></div><div className="contact-guide-links"><Link href={`${base}/favoritos`}>Rever minha seleção <Heart size={18} /></Link><Link href={catalogUrl(brand)}>{renting ? 'Explorar aluguéis' : 'Explorar o catálogo'} <ArrowUpRight size={19} /></Link></div><small>{renting ? 'Valores, encargos e disponibilidade dependem da confirmação da equipe de locação.' : 'Disponibilidade, condições e visitas serão confirmadas pela equipe.'}</small></aside>
          </section>
        </>}
      </>}
    </main>
    <PropertyFooter brand={brand} property={heroProperty} motion={motion} ready={!loading && !entry.active} onContact={() => setContact(renting && detail ? detail : 'general')} />
    {settings && <MusicPlayer key={settings.brand} settings={settings} />}{contact && <Contact cities={cities} brand={brand} property={contact === 'general' ? null : properties.find(p => p.id === contact.id) ?? contact} onClose={() => setContact(null)} />}{video && <VideoModal property={video} onClose={() => setVideo(null)} />}{gallery && <Gallery property={gallery.property} start={gallery.index} motion={motion} onClose={() => setGallery(null)} />}
    </div>
  </div>;
}
function MobileNavigation({ brand, open, onOpenChange, savedCount, onContact }: { brand: Brand; open: boolean; onOpenChange: (open: boolean) => void; savedCount: number; onContact: () => void }) {
  const base = brandRoot(brand);
  const contactHandoff = useRef(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1081px)');
    const closeOnDesktop = () => { if (wide.matches) onOpenChange(false); };
    closeOnDesktop();
    wide.addEventListener('change', closeOnDesktop);
    return () => wide.removeEventListener('change', closeOnDesktop);
  }, [onOpenChange]);
  return <Dialog.Root open={open} onOpenChange={next => { if (next) contactHandoff.current = false; onOpenChange(next); }}>
    <Dialog.Trigger asChild><button type="button" className="icon-button mobile-menu-toggle" aria-label="Abrir menu"><Menu /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="mobile-nav-overlay" /><Dialog.Content className="mobile-nav-panel" onCloseAutoFocus={event => { if (contactHandoff.current) { event.preventDefault(); contactHandoff.current = false; } }}>
      <Dialog.Title className="sr-only">Navegação {brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv'}</Dialog.Title>
      <Dialog.Description className="sr-only">Explore os imóveis, assista aos vídeos ou fale com a equipe.</Dialog.Description>
      <div className="mobile-nav-heading"><Link href={base || '/'} onClick={() => onOpenChange(false)}><BrandMark brand={brand} /></Link><Dialog.Close asChild><button type="button" className="icon-button" aria-label="Fechar menu"><X size={24} /></button></Dialog.Close></div>
      <nav className="mobile-nav-links" aria-label="Navegação móvel">{[
        { label: 'Início', href: base || '/' },
        { label: 'Sobre', href: `${base || '/'}#sobre` },
        { label: 'Como funciona', href: `${base || '/'}#servicos` },
        { label: brand === 'construalv' ? 'Aluguéis' : 'À venda', href: catalogUrl(brand) },
        { label: 'Vídeos', href: `${base || '/'}#filmes` },
        { label: `Sua seleção${savedCount ? ` (${savedCount})` : ''}`, href: `${base}/favoritos` },
      ].map(item => <Link key={item.href} href={item.href} onClick={() => onOpenChange(false)}>{item.label}<ArrowUpRight size={25} /></Link>)}</nav>
      <div className="mobile-nav-footer"><p>Casas e apartamentos.<br />Um lugar para chamar de seu.</p><button type="button" className="button primary mobile-nav-contact" onClick={() => { contactHandoff.current = true; onContact(); }}>Falar com a equipe <ArrowUpRight size={18} /></button></div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
// Editorial photographs belong to the same verified property. If its original
// media association is removed by the owner, use the current catalog instead.
function presentationImages(property: Property) {
  const curated = property.id === 'casa-teresopolis' && property.images[0] === '/assets/casa-teresopolis-hero.webp';
  return curated ? {
    hero: '/assets/teresopolis-living-fireplace.webp',
    inside: '/assets/teresopolis-living-fireplace.webp',
    alternate: '/assets/teresopolis-gourmet-window.webp',
    editorial: '/assets/teresopolis-living-fireplace.webp',
    closing: '/assets/teresopolis-pool-garden.webp',
  } : {
    hero: property.images[0], inside: property.images[1] || property.images[0],
    alternate: property.images[2] || property.images[0],
    editorial: property.images[1] || property.images[0], closing: property.images[0],
  };
}
function cinematicHeroProperty(properties: Property[], brand: Brand) {
  return properties.find(p => p.id === 'casa-araraquara' && p.status === 'published' && p.brands.includes(brand) && p.video === '/assets/casa-araraquara-tour.mp4' && p.images[0] === '/assets/casa-araraquara-hero.webp');
}
function Hero({ brand, property, properties, motion, spotlightReady, videoEnabled, onSubmit, onContact, search, onSearch, type, onType, budget, onBudget, bedrooms, onBedrooms }: {
  brand: Brand; property?: Property; properties: Property[]; motion: boolean; spotlightReady: boolean; videoEnabled: boolean; onSubmit: () => void; onContact: () => void; search: string; onSearch: (value: string) => void;
  type: string; onType: (value: string) => void; budget: string; onBudget: (value: string) => void; bedrooms: string; onBedrooms: (value: string) => void;
}) {
  const renting = brand === 'construalv';
  const [heroPlaying, setHeroPlaying] = useState(false);
  const cinematicProperty = cinematicHeroProperty(properties, brand);
  const filmProperty = cinematicProperty || property;
  const media = filmProperty ? presentationImages(filmProperty) : null;
  return <section className="hero" aria-labelledby="hero-title">
    <div className="hero-stage"><HeroMedia key={filmProperty?.id || 'empty'} source={cinematicProperty ? '/assets/araraquara-hero-cinematic.mp4' : filmProperty?.video} mobileSource={cinematicProperty ? '/assets/araraquara-hero-cinematic-mobile.mp4' : undefined} poster={media?.hero} enabled={videoEnabled} onPlaybackChange={setHeroPlaying} /><div className="soleira-hero-shade" aria-hidden="true" /></div>
    <div className="hero-top section-shell">
      <h1 id="hero-title"><MotionText text={renting ? 'Seu próximo lar' : 'Encontre seu imóvel'} /> <em><MotionText text={renting ? 'para alugar.' : 'para comprar.'} /></em></h1>
      <div className="hero-aside"><p>{renting ? 'Encontre casas e apartamentos para alugar. Compare bairros, veja os vídeos e fale com a equipe da sua cidade.' : 'Casas e apartamentos à venda. Compare bairros, veja os imóveis por dentro e consulte as condições de compra.'}</p></div>
      <div className="hero-actions"><Link href={catalogUrl(brand)} className="button hero-primary">{renting ? 'Ver aluguéis' : 'Ver imóveis'} <ArrowUpRight size={19} /></Link><button className="text-link hero-secondary" onClick={onContact}>Falar com a equipe <ArrowUpRight size={18} /></button><HeroCatalogSpotlight properties={properties} brand={brand} initialId={filmProperty?.id} enabled={spotlightReady && heroPlaying} motion={motion} /></div>
    </div>
    <form className="hero-search" role="search" aria-label="Busca rápida de imóveis" onSubmit={event => { event.preventDefault(); onSubmit(); }}>
      <label className="hero-search-location"><span>Localização</span><input type="search" maxLength={120} aria-label="Localização para busca rápida" placeholder="Cidade ou bairro" value={search} onChange={event => onSearch(event.target.value)} /></label>
      <label><span>Tipo de imóvel</span><select aria-label="Tipo na busca rápida" value={type} onChange={event => onType(event.target.value)}><option value="">Todos os imóveis</option><option value="casa">Casas</option><option value="apartamento">Apartamentos</option></select></label>
      <label><span>Dormitórios</span><select aria-label="Dormitórios na busca rápida" value={bedrooms} onChange={event => onBedrooms(event.target.value)}><option value="">Qualquer</option><option value="2">2 ou mais</option><option value="3">3 ou mais</option><option value="4">4 ou mais</option></select></label>
      <label><span>{renting ? 'Aluguel mensal' : 'Valor de venda'}</span><select aria-label={renting ? 'Aluguel mensal máximo' : 'Preço na busca rápida'} value={budget} onChange={event => onBudget(event.target.value)}><option value="">Todos os valores</option><BudgetOptions renting={renting} /></select></label>
      <button type="submit" className="button primary"><span>{renting ? 'Buscar aluguéis' : 'Buscar imóveis'}</span><ArrowUpRight size={18} aria-hidden="true" /></button>
    </form>
  </section>;
}
function BudgetOptions({ renting }: { renting: boolean }) {
  return renting ? [1500, 2500, 4000, 6000, 10000].map(n => <option key={n} value={n}>Até {money(n * 100)}</option>) : <><option value="500000">Até R$ 500 mil</option><option value="1000000">Até R$ 1 milhão</option><option value="2000000">Até R$ 2 milhões</option></>;
}
function PropertyFacts({ p }: { p: Property }) { return <div className="property-facts"><span><BedDouble size={17} />{p.bedrooms} dormitórios</span>{p.suites > 0 && <span><Bath size={17} />{p.suites} suíte</span>}<span><Maximize2 size={16} />{p.area.toLocaleString('pt-BR')} m²</span></div>; }
function PropertyCard({ p, brand, index, saved, onFavorite, onVideo }: { p: Property; brand: Brand; index: number; saved: boolean; onFavorite: () => void; onVideo: () => void }) {
  const renting = brand === 'construalv';
  return <article className={`property-card ${index === 0 ? 'property-card-featured' : ''}`} data-property={p.id}><div className="property-photo-wrap"><Link href={propertyUrl(brand, p.id)} className="property-photo-link"><img src={p.images[0]} alt={`Vista de ${p.title}`} loading="lazy" width="1400" height="1000" /></Link><button className={`favorite-button ${saved ? 'is-saved' : ''}`} onClick={onFavorite} aria-label={`${saved ? 'Retirar' : 'Salvar'} ${p.title}`} aria-pressed={saved}><Heart size={20} fill={saved ? 'currentColor' : 'none'} /></button>{p.video && <button className="property-video-link" onClick={onVideo}><Play size={13} fill="currentColor" />Conhecer em vídeo</button>}</div><div className="property-card-content"><div className="property-category">{p.type === 'casa' ? 'Casa' : 'Apartamento'}{renting ? ' para alugar' : ' à venda'}</div><p className="location-line"><MapPin size={14} />{[p.neighborhood, p.city ? `${p.city} / ${p.state}` : 'Localização a confirmar'].join(' · ')}</p><Link href={propertyUrl(brand, p.id)}><h3>{p.title}</h3></Link><p className="featured-description">{renting ? rentalDescription(p) : p.subtitle}</p><PropertyFacts p={p} /><div className="property-card-bottom"><span className="property-price">{renting ? rentalPrice(p) : p.priceVisibility === 'show' && p.priceCents ? money(p.priceCents) : 'Sob consulta'}</span><Link href={propertyUrl(brand, p.id)} className="text-link">{renting ? 'Ver aluguel' : 'Ver imóvel'} <ArrowUpRight size={18} /></Link></div></div></article>;
}
function Loading() { return <div className="loading-state" role="status"><span className="loading-dot" />Carregando os imóveis…</div>; }
function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) { return <div className="empty-state" role="alert"><h3>Vamos tentar de novo?</h3><p>{message}</p><button className="button secondary" onClick={onRetry}>Recarregar catálogo</button></div>; }
function whatsappUrl(phone: string, title: string) { return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel ${title}. Gostaria de mais informações.`)}`; }

