import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { navigate } from '../navigation';
import type { Brand, Property } from '../types';

gsap.registerPlugin(useGSAP);

/** Photo, name and destination always change in one render. */
export function HeroCatalogSpotlight({ properties, brand, initialId, enabled, motion }: {
  properties: Property[]; brand: Brand; initialId?: string; enabled: boolean; motion: boolean;
}) {
  const items = properties.filter(property => property.status === 'published' && property.brands.includes(brand));
  const [selectedId, setSelectedId] = useState(initialId);
  const [hovered, setHovered] = useState(false), [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true), [hidden, setHidden] = useState(document.hidden);
  const scope = useRef<HTMLAnchorElement>(null);
  const active = items.find(property => property.id === selectedId) || items.find(property => property.id === initialId) || items[0];
  const identity = items.map(property => property.id).join('|');

  useEffect(() => {
    if (!active || !enabled || !motion || items.length < 2) return;
    const next = items[(items.findIndex(property => property.id === active.id) + 1) % items.length];
    if (next.images[0]) { const image = new window.Image(); image.decoding = 'async'; image.src = next.images[0]; }
  }, [active?.id, identity, enabled, motion]);

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (scope.current) observer?.observe(scope.current);
    return () => { document.removeEventListener('visibilitychange', sync); observer?.disconnect(); };
  }, [!!active]);

  useGSAP((_context, contextSafe) => {
    const link = scope.current;
    if (!link || !active || items.length < 2 || !enabled || !motion || !visible || hidden || hovered || focused || !contextSafe) return;
    const content = link.querySelectorAll('img,.hero-spotlight-copy');
    const next = contextSafe(() => setSelectedId(previous => {
      const currentId = items.some(property => property.id === previous) ? previous : active.id;
      const index = items.findIndex(property => property.id === currentId);
      return items[(index + 1) % items.length].id;
    }));
    gsap.timeline({ id: `hero-${brand}-catalog-rotation`, repeat: -1 })
      .to(content, { opacity: 0, y: -4, duration: .3, ease: 'power2.in' }, 5.7)
      .call(next, [], 6)
      .fromTo(content, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: .45, ease: 'power3.out', immediateRender: false }, 6.05);
  }, { scope, dependencies: [identity, brand, enabled, motion, visible, hidden, hovered, focused], revertOnUpdate: true });

  if (!active) return null;
  const href = `${brand === 'construalv' ? '/construalv' : ''}/imovel/${active.id}`;
  return <a ref={scope} className="hero-property-caption hero-catalog-spotlight" href={href}
    aria-label={`Conhecer ${active.title}`} title={active.title} data-property={active.id}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault(); navigate(href);
    }}>
    {active.images[0] && <img src={active.images[0]} alt="" width="44" height="44" decoding="async" />}
    <span className="hero-spotlight-copy"><strong>{active.title}</strong><small>{active.city || active.neighborhood}</small></span>
    <ArrowUpRight size={17} aria-hidden="true" />
  </a>;
}
