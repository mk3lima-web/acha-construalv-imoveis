import { Suspense, useId, useRef, useState, type MouseEvent } from 'react';
import { ArrowUpRight, BedDouble, Heart, Home, LayoutGrid, MapPin, Maximize2, Play, Plus } from 'lucide-react';
import * as Tabs from '@radix-ui/react-tabs';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Brand, Property } from '../types';
import { catalogUrl, emptyCatalogFilters, matchesCatalog } from '../catalogFilters';
import { GalleryCarousel } from './Media';
import FloatingDotsCta from '@/components/ui/floating-dots-cta';

gsap.registerPlugin(useGSAP);

// Only use the extra editorial shots with the original, unedited listing.
const originals = ['hero', 'pool', 'bedroom', 'living'].map(name => `/assets/casa-teresopolis-${name}.webp`);
const rooms = {
  sala: ['/assets/teresopolis-living-fireplace.webp', 'Sala'],
  gourmet: ['/assets/teresopolis-gourmet-window.webp', 'Churrasqueira'],
  piscina: ['/assets/teresopolis-pool-garden.webp', 'Piscina'],
  fachada: [originals[0], 'Fachada'],
  jardim: ['/assets/teresopolis-rear-architecture.webp', 'Jardim'],
  quarto: [originals[2], 'Quarto'],
};

function tour(property: Property, renting: boolean) {
  const { sala, gourmet, piscina, fachada, jardim, quarto } = rooms;
  const original = property.id === 'casa-teresopolis' && property.images.length === originals.length
    && property.images.every((src, i) => src === originals[i]);
  if (!original) return property.images.map((src, i) => [src, `Ambiente ${i + 1}`]);
  return renting ? [gourmet, jardim, sala, piscina, fachada, quarto] : [sala, gourmet, piscina, fachada, jardim, quarto];
}

type SectionsProps = {
  brand: Brand;
  properties: Property[];
  featured?: Property;
  motion: boolean;
  onGallery: (value: { property: Property; index: number }) => void;
  onChoose: (type: string, lifestyle: string) => void;
  onNavigate: (href: string) => void;
};

export function SoleiraSections({ brand, properties, featured, motion, onGallery, onChoose, onNavigate }: SectionsProps) {
  const renting = brand === 'construalv';
  const base = renting ? '/construalv' : '';
  const photos = featured ? tour(featured, renting) : [];
  const images = photos.map(([src]) => src);
  const gallery = featured && images.length ? { ...featured, images } : null;
  const listing = featured ? `${base}/imovel/${featured.id}` : '';
  const categories = [
    { title: 'Casas', copy: renting ? 'Casas para alugar.' : 'Casas à venda.', type: 'casa', lifestyle: '' },
    { title: 'Apartamentos', copy: renting ? 'Apartamentos para alugar.' : 'Apartamentos à venda.', type: 'apartamento', lifestyle: '' },
    { title: 'Com jardim', copy: 'Mais perto do lado de fora.', type: '', lifestyle: 'jardim' },
    { title: 'Com piscina', copy: 'Tempo para aproveitar.', type: '', lifestyle: 'piscina' },
  ];
  const open = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); onNavigate(href);
  };
  return <>
    <section id="sobre" className="soleira-about section-shell">
      <div className={`discovery ${renting ? 'discovery-rent' : 'discovery-sale'}`}>
        <div className="discovery-intro">
          <span className="section-label">{renting ? 'Imóvel para alugar' : 'Um olhar por dentro'}</span>
          <h2>{renting
            ? featured?.title || <>Encontre seu <em>próximo lar.</em></>
            : <>Antes de comprar,<br /><em>explore cada espaço.</em></>}</h2>
          {!renting && <p>Compare os ambientes e veja como os espaços se encaixam na sua rotina.</p>}
          {featured && <div className="discovery-facts">
            {featured.bedrooms > 0 && <span><BedDouble />{featured.bedrooms} {featured.bedrooms === 1 ? 'dormitório' : 'dormitórios'}</span>}
            {featured.area > 0 && <span><Maximize2 />{featured.area.toLocaleString('pt-BR')} m²</span>}
            {featured.city && <span><MapPin />{featured.city}</span>}
          </div>}
        </div>
        {gallery && <div className="discovery-photos">
          {renting ? (
            <div className="room-mosaic" data-count={Math.min(3, images.length)}>
              {photos.slice(0, 3).map(([src, label], index) =>
                <button key={src} type="button" aria-label={`Ampliar ${label} de ${gallery.title}`}
                  onClick={() => onGallery({ property: gallery, index })}>
                  <img src={src} alt="" loading="lazy" />
                  <span className="discovery-chip">{index === 2 ? <><LayoutGrid size={16} />{images.length} fotos</> : label}</span>
                </button>
              )}
            </div>
          ) : (
            <Suspense fallback={<div className="gallery-image"><img src={images[0]} alt={gallery.title} loading="lazy" /></div>}>
              <GalleryCarousel key={images.join('|')} property={gallery} motion={motion}
                preview={{ labels: photos.map(([, label]) => label), expand: index => onGallery({ property: gallery, index }) }} />
            </Suspense>
          )}
        </div>}
        <div className="discovery-actions">
          {renting && <p>Confira o aluguel, os encargos e a data de entrada.</p>}
          <FloatingDotsCta href={catalogUrl(brand)} onClick={(event: MouseEvent<HTMLAnchorElement>) => open(event, catalogUrl(brand))}
            label={renting ? 'Ver aluguéis' : 'Ver imóveis à venda'} />
          {featured && <a className="discovery-detail" href={listing} onClick={event => open(event, listing)}>
            {!renting && <strong>{featured.title}</strong>}<span>Ver imóvel <ArrowUpRight size={18} /></span>
          </a>}
        </div>
      </div>
      <div className="soleira-proof">{[
        { icon: Home, title: renting ? 'Escolha onde alugar' : 'Encontre seu espaço', copy: renting ? 'Consulte os aluguéis.' : 'Explore o catálogo.', href: catalogUrl(brand) },
        { icon: Play, title: 'Entre nos ambientes', copy: 'Assista aos tours reais.', href: `${base || '/'}#filmes` },
        { icon: Heart, title: 'Guarde suas escolhas', copy: 'Reveja seus favoritos.', href: `${base}/favoritos` },
      ].map(item => <a className="about-step" key={item.title} href={item.href} onClick={event => open(event, item.href)}><item.icon size={23} /><span><strong>{item.title}</strong><small>{item.copy}</small></span><ArrowUpRight size={19} /></a>)}</div>
    </section>
    <section id="tipos" className="space-board reference-story section-shell">
      <div className="section-heading space-board-intro"><div><span className="section-label">{renting ? 'Tipos de locação' : 'O jeito de morar'}</span><h2 id="space-title">{renting ? <>O que você quer<br /><em>alugar?</em></> : <>O que você quer<br /><em>comprar?</em></>}</h2></div><p>{renting ? 'Veja casas e apartamentos para alugar ou escolha um imóvel com jardim ou piscina.' : 'Uma casa, um apartamento ou um espaço ao ar livre. Escolha uma coleção para abrir o catálogo.'}</p></div>
      <div className="space-board-grid">{categories.map((item, index) => {
        const matches = properties.filter(p => matchesCatalog(p, { ...emptyCatalogFilters(), type: item.type, lifestyle: item.lifestyle }));
        const match = item.lifestyle === 'piscina' ? matches.find(p => p.images.includes('/assets/apartamento-rni-nacoes-pool.webp')) || matches[0] : matches[0];
        const curatedPool = item.lifestyle === 'piscina' && match?.images.includes('/assets/apartamento-rni-nacoes-pool.webp');
        const curatedGarden = item.lifestyle === 'jardim' && match?.id === 'casa-araraquara' && match.images[0] === '/assets/casa-araraquara-hero.webp';
        const image = curatedPool ? '/assets/apartamento-rni-nacoes-pool.webp' : curatedGarden ? '/assets/casa-araraquara-patio.webp' : match?.images[item.lifestyle ? Math.min(1, match.images.length - 1) : 0];
        const href = catalogUrl(brand, { type: item.type, lifestyle: item.lifestyle });
        return <a key={item.title} className={`soleira-category category-${index}`} href={href} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onChoose(item.type, item.lifestyle); }} aria-label={`${item.title}: ver catálogo, ${matches.length} ${matches.length === 1 ? 'imóvel' : 'imóveis'}`}>
          <div className="soleira-category-image">{image && <img src={image} alt="" loading="lazy" width="1000" height="900" />}{match && match.images.length > 1 && !curatedPool && !curatedGarden && <img className="soleira-category-alternate" src={match.images[item.lifestyle ? 0 : 1]} alt="" loading="lazy" width="1000" height="900" />}<span className="category-open-icon"><ArrowUpRight size={18} /></span></div>
          <div className="category-body"><div className="category-title-row"><strong>{item.title}</strong><span>{matches.length} {matches.length === 1 ? 'imóvel' : 'imóveis'}</span></div><p>{item.copy}</p><span className="category-action">Ver catálogo <ArrowUpRight size={17} /></span></div>
        </a>;
      })}</div>
    </section>
  </>;
}

type ServicesProps = {
  renting: boolean;
  property: Property;
  onContact: () => void;
  onVideo: () => void;
  motion: boolean;
};

export function SoleiraServices({ renting, property, onContact, onVideo, motion }: ServicesProps) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  const scope = useRef<HTMLElement>(null);
  const photos = tour(property, renting);
  const localTeam = property.city ? `a equipe de ${property.city}` : 'a equipe local';
  const steps = renting ? [
    { title: 'Quanto vou pagar por mês?', copy: 'Some aluguel, condomínio e IPTU. Confirme com a equipe quais despesas estão incluídas no valor anunciado.', photo: 2 },
    { title: 'O espaço atende à minha rotina?', copy: 'Veja onde cabem os móveis e confira as áreas de uso comum. Se tiver pets, pergunte sobre as regras da locação.', photo: 3 },
    { title: 'Quando posso me mudar?', copy: `Consulte ${localTeam} sobre a data de entrada, as garantias aceitas e o prazo do contrato para o imóvel ${property.title}.`, photo: 4 },
  ] : [
    { title: 'O que cabe no seu orçamento?', copy: 'Compare metragem, bairro e preço de venda. Guarde os imóveis que quer rever nos favoritos.', photo: 3 },
    { title: 'Como é o imóvel por dentro?', copy: 'Observe a luz na sala, o espaço dos quartos e a circulação entre os ambientes. Leve as dúvidas para a visita.', photo: 0 },
    { title: 'Como fazer uma proposta?', copy: `Confirme o preço e a documentação com ${localTeam} antes de enviar sua proposta para o imóvel ${property.title}.`, photo: 4 },
  ];
  const current = steps[selected];
  const image = photos[current.photo] || photos[selected] || photos[0];
  const labels = ['Explorar', 'Conhecer', 'Conversar'];
  const showVideo = selected === 1 && !!property.video;
  const action = selected === 0 ? (renting ? 'Ver aluguéis' : 'Ver imóveis à venda')
    : showVideo ? 'Assistir ao vídeo' : renting ? 'Consultar disponibilidade' : 'Falar com a equipe';

  useGSAP(() => {
    if (!motion) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (image) gsap.from('.guide-photo img', { opacity: .55, scale: 1.05, duration: .65, ease: 'soleira-out', clearProps: 'transform,opacity' });
    });
    return () => media.revert();
  }, { scope, dependencies: [motion, image?.[0]], revertOnUpdate: true });

  const answer = <div className="guide-answer">
    {!renting && <h3>{current.title}</h3>}
    <p>{current.copy}</p>
    <FloatingDotsCta label={action} onClick={() => {
      if (selected === 0) document.getElementById('imoveis')?.scrollIntoView({ behavior: motion ? 'smooth' : 'auto' });
      else if (showVideo) onVideo();
      else onContact();
    }} />
  </div>;

  return <section ref={scope} id="servicos" className={`property-guide section-shell ${renting ? 'guide-rent' : 'guide-sale'}`}>
    <div className="guide-title">
      <span className="section-label">{renting ? 'Antes de alugar' : 'Como podemos ajudar'}</span>
      <h2>{renting ? <>Dúvidas sobre<br /><em>o aluguel?</em></> : <>Da busca<br /><em>à proposta de compra.</em></>}</h2>
    </div>
    {image && <div className="guide-photo">
      <img key={image[0]} src={image[0]} alt={`${image[1]} de ${property.title}`} loading="lazy" />
      {!renting && <span className="discovery-chip">0{selected + 1} / 03</span>}
    </div>}
    {renting ? (
      <div className="guide-questions">
        {steps.map(({ title }, i) => {
          const active = selected === i && expanded;
          const panel = `${id}-answer-${i}`;
          return <div className="guide-question" key={title}>
            <h3><button type="button" aria-expanded={active} aria-controls={panel}
              onClick={() => { setSelected(i); setExpanded(!active); }}>
              <small aria-hidden="true">0{i + 1}</small>{title}<Plus size={20} aria-hidden="true" />
            </button></h3>
            <div id={panel} hidden={!active}>{active && answer}</div>
          </div>;
        })}
      </div>
    ) : (
      <Tabs.Root className="guide-tabs" value={String(selected)} onValueChange={value => setSelected(Number(value))}>
        <Tabs.List aria-label="Etapas da compra">
          {labels.map((label, i) => <Tabs.Trigger key={label} value={String(i)}>{label}</Tabs.Trigger>)}
        </Tabs.List>
        {labels.map((label, i) => <Tabs.Content key={label} value={String(i)}>{selected === i && answer}</Tabs.Content>)}
      </Tabs.Root>
    )}
  </section>;
}
