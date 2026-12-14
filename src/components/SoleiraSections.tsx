import { useRef, useState, type MouseEvent } from 'react';
import { ArrowUpRight, Check, Heart, Home, Play } from 'lucide-react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Brand, Property } from '../types';
import { catalogUrl, emptyCatalogFilters, matchesCatalog } from '../catalogFilters';

gsap.registerPlugin(useGSAP);
const smooth = () => document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth';

export function SoleiraSections({ brand, properties, onChoose, onNavigate }: { brand: Brand; properties: Property[]; onChoose: (type: string, lifestyle: string) => void; onNavigate: (href: string) => void }) {
  const renting = brand === 'construalv';
  const base = brand === 'construalv' ? '/construalv' : '';
  const featured = properties.find(property => property.id === 'casa-teresopolis') || properties[0];
  const curated = featured?.id === 'casa-teresopolis' && featured.images.includes('/assets/casa-teresopolis-hero.webp');
  const mainPhoto = curated ? '/assets/teresopolis-living-fireplace.webp' : featured?.images[0];
  const detailPhoto = curated ? '/assets/teresopolis-gourmet-window.webp' : featured?.images[1];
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
      <div className={`about-layout ${featured ? 'has-media' : ''}`}>
        <div className="about-copy"><span className="section-label">{renting ? 'Locação residencial' : 'Imóveis à venda'}</span><h2>{renting ? <>O que importa<br /><em>no seu aluguel?</em></> : <>Antes de comprar,<br /><em>conheça cada espaço.</em></>}</h2><p>{renting ? 'Um quarto para trabalhar, uma varanda ou um quintal para as crianças? Compare as plantas e os espaços. Antes de decidir, consulte o custo mensal com aluguel, condomínio e IPTU.' : 'A luz que entra. O espaço para receber. A rotina que você quer ter. Conheça os ambientes por fotos e vídeos, compare os detalhes e salve seus favoritos.'}</p><a className="button primary" href={catalogUrl(brand)} onClick={event => open(event, catalogUrl(brand))}>{renting ? 'Ver imóveis para alugar' : 'Ver imóveis à venda'} <ArrowUpRight size={19} /></a></div>
        {featured && <a className="about-editorial" href={`${base}/imovel/${featured.id}`} onClick={event => open(event, `${base}/imovel/${featured.id}`)} aria-label={`Conhecer os ambientes de ${featured.title}`}><span className="about-main-frame"><img className="about-main-photo" src={mainPhoto} alt={`Ambiente de ${featured.title}`} loading="lazy" width="1100" height="1200" /></span>{detailPhoto && <img className="about-detail-photo" src={detailPhoto} alt={`Outro ambiente de ${featured.title}`} loading="lazy" width="600" height="700" />}<span className="about-photo-caption"><span>{featured.title}<small>{featured.city || 'Conheça os ambientes'}</small></span><ArrowUpRight size={21} /></span></a>}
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
        const curatedGarden = item.lifestyle === 'jardim' && match?.id === 'casa-araraquara' && match.images.includes('/assets/casa-araraquara-hero.webp');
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

export function SoleiraServices({ renting, property, onContact, onVideo, motion = true }: { renting: boolean; property: Property; onContact: () => void; onVideo: () => void; motion?: boolean }) {
  const [selected, setSelected] = useState(0);
  const scope = useRef<HTMLDivElement>(null);
  const steps = renting ? [
    { tab: 'Explorar', title: 'Escolha o bairro e o orçamento.', copy: 'Compare os imóveis para alugar e reserve uma parte do orçamento para os encargos mensais.', tags: ['Localização', 'Aluguel mensal', 'Número de quartos'], action: 'Ver aluguéis', image: property.images[0] },
    { tab: 'Conhecer', title: 'Conheça o imóvel antes da visita.', copy: 'Confira a distribuição dos quartos e as áreas comuns. Fale com a equipe sobre as regras do condomínio.', tags: ['Vídeo do imóvel', 'Fotos', 'Visita a combinar'], action: property.video ? 'Assistir ao vídeo' : 'Consultar aluguel', image: property.images[1] || property.images[0] },
    { tab: 'Conversar', title: 'Confirme as condições do aluguel.', copy: 'Pergunte à equipe local sobre o prazo do contrato, as garantias aceitas e a data prevista para a mudança.', tags: ['Garantias', 'Documentos', 'Prazo de locação'], action: 'Falar com a equipe', image: property.images[2] || property.images[0] },
  ] : [
    { tab: 'Explorar', title: 'Compare os imóveis à venda.', copy: 'Compare as características, veja as fotos e salve os imóveis que você quer conhecer melhor.', tags: ['Busca por localização', 'Filtros do catálogo', 'Seleção de favoritos'], action: 'Explorar imóveis', image: property.images[0] },
    { tab: 'Conhecer', title: 'Entre nos ambientes, de onde estiver.', copy: 'Assista ao vídeo do imóvel e percorra a galeria para observar os espaços antes de conversar sobre uma visita.', tags: ['Vídeos reais', 'Galeria de fotos', 'Detalhes dos ambientes'], action: property.video ? 'Assistir ao vídeo' : 'Conversar sobre o imóvel', image: property.images[1] || property.images[0] },
    { tab: 'Conversar', title: 'O próximo passo começa com uma conversa.', copy: 'Consulte o preço de venda e os documentos do imóvel. Se quiser fazer uma proposta, converse com a equipe.', tags: ['Contato com a equipe', 'Informações do imóvel', 'Solicitação de visita'], action: 'Falar com a equipe', image: property.images[2] || property.images[0] },
  ];
  useGSAP(() => {
    if (!motion) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.space-board-photo > img', { opacity: 0, scale: 1.06, duration: .7, ease: 'soleira-out', clearProps: 'transform,opacity' });
      gsap.from('.soleira-service-copy > *', { opacity: 0, y: 18, duration: .5, stagger: .05, ease: 'soleira-out', clearProps: 'transform,opacity' });
    });
    return () => media.revert();
  }, { scope, dependencies: [selected, motion], revertOnUpdate: true });
  const current = steps[selected];
  return <section id="servicos" className="soleira-services section-shell">
    <div className="soleira-service-heading"><span className="section-label">Como podemos ajudar</span><h2>{renting ? <>Como alugar<br /><em>com a Construalv.</em></> : <>Da busca<br /><em>à proposta de compra.</em></>}</h2></div>
    <div className="soleira-service-layout" ref={scope}>
      <div className="space-board-photo"><img key={current.image} src={current.image} alt={`Ambiente de ${property.title}`} loading="lazy" width="1000" height="1200" /><div className="soleira-service-switch" role="group" aria-label="Etapas para conhecer seu imóvel">{steps.map((step, index) => <button key={step.tab} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{step.tab}</button>)}</div></div>
      <div className="soleira-service-copy"><span className="soleira-step-count">0{selected + 1} / 03</span><h3>{current.title}</h3><p>{current.copy}</p><ul>{current.tags.map(tag => <li key={tag}><Check size={17} />{tag}</li>)}</ul><button className="button primary" onClick={() => { if (selected === 0) document.querySelector('#imoveis')?.scrollIntoView({ behavior: smooth() }); else if (selected === 1 && property.video) onVideo(); else onContact(); }}>{current.action}<ArrowUpRight size={19} /></button></div>
    </div>
  </section>;
}
