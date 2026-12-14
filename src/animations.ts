import type { RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, useGSAP, CustomEase);
// Source Soleira's declared CSS curve, shared across the adapted scenes.
CustomEase.create('soleira-out', '.2,.7,.2,1');
CustomEase.create('lumina-out', '.2,.8,.2,1');
CustomEase.create('architectural-out', '.2,.7,.2,1');
CustomEase.create('architectural-in-out', '.2,.7,.2,1');

type Scope = RefObject<HTMLDivElement | null>;
type Options = { enabled: boolean; ready: boolean; route: string; framedIntro?: boolean };
type CatalogOptions = Options & { catalogKey: string };

// One animation owner. Every media branch and listener reverts with its React
// context, including StrictMode, route changes and the visitor's motion switch.
export function useSiteAnimations(scope: Scope, { enabled, ready, route, framedIntro = false }: Options) {
  useGSAP(() => {
    const root = scope.current;
    if (!root || !enabled || !ready) return;
    const media = gsap.matchMedia();
    media.add({ allowed: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 901px)' }, context => {
      if (!context.conditions?.allowed) return;
      const select = gsap.utils.selector(root);
      if (root.querySelector('.hero')) {
        const intro = gsap.timeline({ defaults: { duration: 1, ease: 'soleira-out' } });
        // React owns the text; only decorative glyphs move inside their masks.
        // A fixed total stagger keeps long headlines within the same cadence.
        intro.from(select('.hero .motion-char'), { yPercent: 105, opacity: 0, duration: 1.05, stagger: { amount: .32 }, clearProps: 'transform,opacity' }, .1);
        intro.from(select('.hero .motion-word'), { filter: 'blur(8px)', duration: 1.1, ease: 'lumina-out', stagger: { amount: .18 }, clearProps: 'filter' }, .1);
        intro.from(select('.hero-aside, .hero-actions, .hero-search'), { y: 22, opacity: 0, duration: .95, stagger: .12, clearProps: 'transform,opacity' }, .3);
        // The loader already opened this exact photograph; don't mask it twice.
        if (!framedIntro) intro.from(select('.hero-photo-layer'), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.45, ease: 'architectural-in-out' }, 0);
        if (context.conditions.wide) {
          gsap.fromTo(select('.hero-photo-layer'), { y: -12 }, {
            y: 12, ease: 'none',
            scrollTrigger: { id: 'site-hero-depth', trigger: root.querySelector('.hero'), start: 'top bottom', end: 'bottom top', scrub: 1.2 },
          });
        }
      }
      select('.section-heading h2:not(.lumina-display), .space-board-intro h2, .closing h2 > span').forEach((element: Element) => {
        gsap.from(element, { opacity: 0, y: 32, duration: .95, ease: 'architectural-out', scrollTrigger: { trigger: element, start: 'top 92%', once: true } });
      });
      const filmTitle = root.querySelector('.lumina-display');
      if (filmTitle) gsap.from(filmTitle.querySelectorAll('.lumina-title-line'), {
        opacity: 0, y: 30, filter: 'blur(8px)', duration: 1, stagger: .14,
        ease: 'lumina-out', clearProps: 'transform,opacity,filter',
        scrollTrigger: { trigger: filmTitle, start: 'top 92%', once: true },
      });
      select('.space-board-grid > a, .video-card').forEach((element: Element, index: number) => {
        gsap.from(element, { opacity: 0, y: 32, duration: .95, delay: (index % 3) * .07, ease: 'architectural-out', scrollTrigger: { trigger: element, start: 'top 94%', once: true } });
      });
      const editorial = root.querySelector('.space-board-photo');
      if (editorial) {
        gsap.from(editorial, { opacity: 0, y: 32, duration: .95, ease: 'soleira-out', scrollTrigger: { trigger: editorial, start: 'top 94%', once: true } });
      }
      const closingPhoto = root.querySelector('.closing-image img');
      if (closingPhoto) gsap.from(closingPhoto, { scale: 1.08, duration: 1.7, ease: 'power2.out', scrollTrigger: { trigger: closingPhoto, start: 'top 94%', once: true } });

      let active = true;
      let frame = 0;
      const refresh = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => { if (active) ScrollTrigger.refresh(); });
      };
      const images = Array.from(root.querySelectorAll('img')).filter(image => !image.complete);
      images.forEach(image => image.addEventListener('load', refresh));
      document.fonts?.ready.then(() => { if (active) refresh(); });
      let lastSize = '';
      const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) => {
        const size = `${entry.contentRect.width}:${entry.contentRect.height}`;
        if (size !== lastSize) { lastSize = size; refresh(); }
      });
      observer?.observe(root);
      refresh();
      return () => {
        active = false;
        cancelAnimationFrame(frame);
        observer?.disconnect();
        images.forEach(image => image.removeEventListener('load', refresh));
      };
    });
    return () => media.revert();
  }, { scope, dependencies: [enabled, ready, route, framedIntro], revertOnUpdate: true });
}

// Changing the filters restarts only this catalog's effects, never the opening.
export function useCatalogAnimations(scope: Scope, { enabled, ready, route, catalogKey }: CatalogOptions) {
  useGSAP(() => {
    const root = scope.current;
    if (!root || !enabled || !ready) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      root.querySelectorAll('.property-card').forEach((card, index) => {
        // Keep the whole card together; the image hover is owned separately.
        gsap.from(card, { opacity: 0, y: 32, duration: .95, delay: (index % 3) * .1, ease: 'architectural-out', clearProps: 'transform,opacity', scrollTrigger: { trigger: card, start: 'top 96%', once: true } });
      });
      ScrollTrigger.refresh();
    });
    return () => media.revert();
  }, { scope, dependencies: [enabled, ready, route, catalogKey], revertOnUpdate: true });
}

export function useSiteInteractions(scope: Scope, { enabled, ready, route, catalogKey }: CatalogOptions) {
  useGSAP(() => {
    const root = scope.current;
    if (!root || !enabled || !ready) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', (_context, contextSafe) => {
      if (!contextSafe) return;
      const safe = (callback: EventListener) => contextSafe(callback) as EventListener;
      const cleanups: Array<() => void> = [];
      root.querySelectorAll<HTMLElement>('.space-board-grid > a, .video-card, .property-photo-wrap, .about-editorial').forEach(element => {
        const arrow = element.querySelector('.space-board-arrow, .video-play, .category-open-icon, .about-photo-caption > svg');
        const image = element.matches('.soleira-category') ? null : element.querySelector('img');
        const title = element.matches('.soleira-category') ? null : element.querySelector('strong');
        const enter = safe(() => {
          if (arrow) gsap.to(arrow, { x: element.matches('a') ? 3 : 0, y: element.matches('a') ? -3 : 0, scale: element.matches('a') ? 1 : 1.08, duration: .5, ease: 'power2.out', overwrite: 'auto' });
          if (image) gsap.to(image, { scale: 1.035, duration: .85, ease: 'power2.out', overwrite: 'auto' });
          if (title) gsap.to(title, { x: 5, duration: .45, ease: 'power2.out', overwrite: 'auto' });
        });
        const leave = safe(() => {
          if (arrow) gsap.to(arrow, { x: 0, y: 0, scale: 1, duration: .55, ease: 'power2.out', overwrite: 'auto' });
          if (image) gsap.to(image, { scale: 1, duration: .95, ease: 'power2.out', overwrite: 'auto' });
          if (title) gsap.to(title, { x: 0, duration: .5, ease: 'power2.out', overwrite: 'auto' });
        });
        element.addEventListener('pointerenter', enter);
        element.addEventListener('pointerleave', leave);
        element.addEventListener('focusin', enter);
        element.addEventListener('focusout', leave);
        cleanups.push(() => {
          element.removeEventListener('pointerenter', enter); element.removeEventListener('pointerleave', leave);
          element.removeEventListener('focusin', enter); element.removeEventListener('focusout', leave);
        });
      });
      const favoriteFeedback = safe((event: Event) => {
        const heart = (event.target as Element).closest('.favorite-button')?.querySelector('svg');
        if (heart) gsap.fromTo(heart, { scale: .86 }, { scale: 1, duration: .55, ease: 'power3.out', overwrite: 'auto' });
      });
      root.addEventListener('click', favoriteFeedback);
      return () => { cleanups.forEach(cleanup => cleanup()); root.removeEventListener('click', favoriteFeedback); };
    });
    return () => media.revert();
  }, { scope, dependencies: [enabled, ready, route, catalogKey], revertOnUpdate: true });
}
