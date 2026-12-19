import { BrandMark } from './BrandMark';
import { useId, useRef, type AnchorHTMLAttributes } from 'react';
import { ArrowUpRight, Heart } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { catalogUrl, emptyCatalogFilters } from '../catalogFilters';
import { navigate } from '../navigation';
import type { Brand, Property } from '../types';
import { attachFooterLetterLoop } from './footerLetterLoop';
import { createFooterSignatureMorph, footerSignatureForms } from './footerSignatureMorph';

gsap.registerPlugin(useGSAP, ScrollTrigger);

function FooterLink({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} href={href} onClick={event => {
    props.onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target || !href?.startsWith('/') || href.startsWith('/admin')) return;
    event.preventDefault(); navigate(href);
  }} />;
}

function FooterChip({ children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <FooterLink {...props}><span className="footer-chip">{children}</span></FooterLink>;
}

export function PropertyFooter({ brand, property, motion, ready, onContact }: { brand: Brand; property?: Property; motion: boolean; ready: boolean; onContact: () => void }) {
  const scope = useRef<HTMLElement>(null);
  const maskId = `footer-photo-${useId().replace(/:/g, '')}`;
  const base = brand === 'construalv' ? '/construalv' : '';
  const name = brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv';
  const renting = brand === 'construalv';
  const otherRoot = brand === 'acha' ? '/construalv' : '/';
  const otherName = brand === 'acha' ? 'Alugar na Construalv' : 'Comprar no Acha';
  const curated = property?.id === 'casa-teresopolis' && property.images[0] === '/assets/casa-teresopolis-hero.webp';
  const image = curated ? '/assets/teresopolis-gourmet-window.webp' : property?.images[0];

  useGSAP((_context, contextSafe) => {
    const root = scope.current;
    if (!root || !motion || !ready || !contextSafe) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const photo = root.querySelector('.footer-photo img');
      if (photo) gsap.fromTo(photo, { yPercent: -20 }, { yPercent: 20, ease: 'none', scrollTrigger: { id: 'footer-photo-depth', trigger: root.querySelector('.footer-invitation'), start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    const mark = root.querySelector<HTMLAnchorElement>('.footer-wordmark')!;
    const arrow = mark.querySelector('.footer-signature-arrow');
    const signature = brand === 'construalv' ? createFooterSignatureMorph(mark, contextSafe) : undefined;
    const detachLetterLoop = attachFooterLetterLoop(mark, contextSafe, {
      id: `footer-${brand}-letter-loop`, onStart: signature?.start, onStop: signature?.stop,
    });
    let feedback: gsap.core.Timeline | undefined;
    const enter = contextSafe(() => {
      if (signature) return;
      feedback?.kill();
      feedback = gsap.timeline({ delay: .3 });
      feedback.fromTo(arrow, { scale: 2, rotation: -18, yPercent: -10 }, { scale: 1, rotation: 0, yPercent: 0, duration: 3, ease: 'elastic.out(0.5,0.9)', overwrite: true, immediateRender: false }, 0);
    });
    const leave = contextSafe(() => {
      if (signature) return;
      feedback?.kill();
      gsap.to(arrow, { scale: 1, rotation: 0, yPercent: 0, duration: 1.2, ease: 'elastic.out(0.5,0.9)', overwrite: true });
    });
    mark.addEventListener('pointerenter', enter); mark.addEventListener('pointerleave', leave);
    mark.addEventListener('focus', enter); mark.addEventListener('blur', leave);
    return () => {
      detachLetterLoop(); signature?.dispose();
      mark.removeEventListener('pointerenter', enter); mark.removeEventListener('pointerleave', leave);
      mark.removeEventListener('focus', enter); mark.removeEventListener('blur', leave);
      media.revert();
    };
  }, { scope, dependencies: [brand, motion, ready, image], revertOnUpdate: true });

  return <footer ref={scope} className="site-footer property-footer">
    <div className="footer-inner">
      <div className="footer-invitation">
        <svg className="footer-mask-defs" aria-hidden="true" width="0" height="0"><defs><clipPath id={maskId} clipPathUnits="objectBoundingBox" transform="scale(0.00078125,0.001488095238095)"><path d="M1166.5 0C1229.18 0 1280 50.8157 1280 113.5V558.5C1280 621.184 1229.18 672 1166.5 672C1119.02 672 1078.35 642.849 1061.42 601.47C1044.33 642.866 1003.57 672 956 672C908.356 672 867.54 642.772 850.5 601.27C833.46 642.772 792.644 672 745 672C697.816 672 657.329 643.334 640 602.469C622.671 643.334 582.184 672 535 672C487.356 672 446.54 642.772 429.5 601.27C412.46 642.772 371.644 672 324 672C276.433 672 235.672 642.866 218.583 601.47C201.645 642.849 160.977 672 113.5 672C50.8157 672 0 621.184 0 558.5V113.5C4.12437e-06 50.8157 50.8157 0 113.5 0C160.977 0 201.645 29.1504 218.583 70.5293C235.672 29.1332 276.433 0 324 0C371.644 0 412.46 29.2271 429.5 70.7295C446.54 29.2271 487.356 0 535 0C582.183 0 622.671 28.6651 640 69.5303C657.329 28.6651 697.817 0 745 0C792.644 0 833.46 29.2271 850.5 70.7295C867.54 29.2271 908.356 0 956 0C1003.57 0 1044.33 29.1334 1061.42 70.5293C1078.35 29.1502 1119.02 0 1166.5 0Z" /></clipPath></defs></svg>
        <div className="footer-photo" style={{ clipPath: `url(#${maskId})` }}>{image && <img src={image} alt={`Ambiente de ${property?.title}`} loading="lazy" width="2048" height="1367" />}</div>
        <div className="footer-invitation-copy"><h2>{renting ? <>Vamos<br />falar de<br />aluguel?</> : <>Vamos<br />falar de<br />compra?</>}</h2><button type="button" className="footer-pill" onClick={onContact}>Falar com a equipe <ArrowUpRight size={17} aria-hidden="true" /></button></div>
      </div>
      <div className="footer-top">
        <div className="footer-conversation"><p>{renting ? <>Quer alugar?<br />Fale com a equipe.</> : <>Quer comprar?<br />Fale com a equipe.</>}</p><FooterLink className="footer-pill" href={catalogUrl(brand)}>{renting ? 'Ver aluguéis' : 'Ver imóveis'} <ArrowUpRight size={17} aria-hidden="true" /></FooterLink><div className="footer-quick-links"><FooterLink href={`${base}/favoritos`} aria-label="Rever meus imóveis favoritos"><Heart size={27} aria-hidden="true" /></FooterLink><FooterLink href={otherRoot} aria-label={otherName}><ArrowUpRight size={29} aria-hidden="true" /></FooterLink></div></div>
        <div className="footer-navigation">
          <nav aria-label="Imóveis no rodapé"><span>{renting ? 'Aluguéis' : 'À venda'}</span>{[
            ['Casas', catalogUrl(brand, { ...emptyCatalogFilters, type: 'casa' })],
            ['Apartamentos', catalogUrl(brand, { ...emptyCatalogFilters, type: 'apartamento' })],
            ['Com jardim', catalogUrl(brand, { ...emptyCatalogFilters, lifestyle: 'jardim' })],
            ['Com piscina', catalogUrl(brand, { ...emptyCatalogFilters, lifestyle: 'piscina' })],
            ['Todos os imóveis', catalogUrl(brand)],
          ].map(([label, href]) => <FooterChip href={href} key={label}>{label}</FooterChip>)}</nav>
          <nav aria-label="Navegação do rodapé"><span>Explore</span><FooterChip href={`${base || '/'}#sobre`}>Sobre</FooterChip><FooterChip href={`${base || '/'}#tipos`}>Tipos de imóvel</FooterChip><FooterChip href={`${base || '/'}#filmes`}>Vídeos</FooterChip><FooterChip href={`${base}/favoritos`}>Sua seleção</FooterChip></nav>
          <div className="footer-bottom"><span>{name}<br />© {new Date().getFullYear()}</span><nav aria-label="Informações e acesso"><FooterChip href={`${base}/privacidade`}>Privacidade</FooterChip><FooterChip href="/admin">Área do proprietário</FooterChip><FooterChip href={otherRoot}>{otherName}</FooterChip></nav></div>
        </div>
      </div>
      <FooterLink className={`footer-wordmark ${brand}`} href={base || '/'} aria-label={`${name}, voltar ao início`}><span className="footer-type footer-letter" aria-hidden="true"><BrandMark brand={brand} sizes="(max-width: 720px) 65vw, 460px" /></span>{brand === 'construalv' ? <svg className="footer-signature-arrow" aria-hidden="true" focusable="false" viewBox="5 5 14 14" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">{footerSignatureForms[0].paths.map((d, index) => <path className="footer-signature-path" d={d} key={index} />)}</svg> : <ArrowUpRight className="footer-signature-arrow" aria-hidden="true" strokeWidth={1.3} viewBox="5 5 14 14" />}</FooterLink>
    </div>
  </footer>;
}
