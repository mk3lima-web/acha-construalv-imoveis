import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Brand } from '../types';
import { BrandMark } from './BrandMark';
import { createPixelDissolve } from './pixelDissolve';

gsap.registerPlugin(useGSAP);

const isPublic = (path: string) => !/^\/(admin|signin-|signout-)/.test(path);
type EntryState = { brand: Brand; path: string; active: boolean; revealed: boolean; framed: boolean };

export function useArchitecturalEntry(brand: Brand, path: string) {
  // Only document memory: every reload opens again, including a catalog/detail
  // deep link. Internal navigation does not interrupt browsing with an intro.
  const [entry, setEntry] = useState<EntryState>(() => ({ brand, path, active: isPublic(path), revealed: false, framed: false }));
  const samePage = entry.brand === brand && entry.path === path;
  useLayoutEffect(() => {
    if (!samePage) setEntry({ brand, path, active: false, revealed: true, framed: false });
  }, [brand, path, samePage]);
  const reveal = useCallback(() => {
    setEntry(current => current.brand === brand && current.path === path ? { ...current, revealed: true, framed: true } : current);
  }, [brand, path]);
  const finish = useCallback((played = false) => {
    setEntry(current => current.brand === brand && current.path === path ? { ...current, active: false, revealed: true, framed: current.framed || played } : current);
  }, [brand, path]);
  const active = samePage && entry.active;
  return { active, readyForSite: !active || entry.revealed, framedIntro: samePage && entry.framed, reveal, finish };
}

type Props = {
  brand: Brand;
  image?: string;
  ready: boolean;
  failed: boolean;
  motion: boolean;
  onReveal: () => void;
  onFinish: (played?: boolean) => void;
};

export function ArchitecturalPreloader({ brand, image, ready, failed, motion, onReveal, onFinish }: Props) {
  const scope = useRef<HTMLDivElement>(null);
  const completed = useRef(false);
  const playbackStarted = useRef(false);
  const [forceStart, setForceStart] = useState(false);
  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    onFinish(true);
  }, [onFinish]);

  useLayoutEffect(() => {
    completed.current = false;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = previous; };
  }, []);

  useEffect(() => {
    // If data or the photograph stalls, play the complete brand sequence anyway.
    // A loading failure never becomes a shortcut around the opening.
    const timer = window.setTimeout(() => { if (!playbackStarted.current) setForceStart(true); }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const canStart = ready || forceStart;
  useGSAP((_context, contextSafe) => {
    const root = scope.current;
    if (!root || !canStart || !contextSafe) return;
    let cancelled = false, started = false, resizeFrame = 0;
    let watchdog: number | undefined;
    let timeline: gsap.core.Timeline | undefined;
    const photo = root.querySelector<HTMLImageElement>('.architectural-window img');
    const canvas = root.querySelector<HTMLCanvasElement>('.entry-pixel-mask');
    const color = getComputedStyle(root).getPropertyValue('--entry-surface').trim() || '#020f59';
    const phase = { progress: 0 };
    let mask: ReturnType<typeof createPixelDissolve> = null;
    const resize = () => {
      if (!motion || !canvas) return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (cancelled || !started) return;
        mask = createPixelDissolve(canvas, color, root.clientWidth || window.innerWidth, root.clientHeight || window.innerHeight);
        mask?.draw(phase.progress);
      });
    };
    const visibility = () => {
      window.clearTimeout(watchdog);
      if (document.hidden) timeline?.pause();
      else if (timeline && !completed.current) {
        timeline.play();
        // Emergency release for a stalled runtime; ordinary completion is GSAP.
        watchdog = window.setTimeout(finish, 9000);
      }
    };
    const play = contextSafe(() => {
      if (cancelled || completed.current || started) return;
      started = true;
      playbackStarted.current = true;
      mask = motion && canvas ? createPixelDissolve(canvas, color, root.clientWidth || window.innerWidth, root.clientHeight || window.innerHeight) : null;
      mask?.draw(0);
      root.classList.toggle('is-painted', !!mask);
      timeline = gsap.timeline({ id: 'brand-pixel-preloader', paused: true, defaults: { ease: 'power2.inOut' }, onComplete: finish });
      timeline.addLabel('identity', 0);
      if (motion) timeline
        .fromTo('.entry-brand .brandmark', { y: 5 }, { y: 0, duration: .8, ease: 'power3.out' }, 'identity')
        .fromTo('.entry-line > span', { scaleX: 0 }, { scaleX: 1, duration: 1.05, ease: 'power2.out' }, .15);
      else timeline.set('.entry-line > span', { scaleX: 1 }, 0);
      timeline.addLabel('reveal', 1.05)
        .call(onReveal, [], 'reveal');
      if (mask) timeline
        .to('.entry-brand', { autoAlpha: 0, duration: .55 }, 1.2)
        .to('.entry-chrome', { autoAlpha: 0, duration: .5 }, 1.7)
        .to(phase, { progress: 1.15, duration: 2.9, ease: 'none', onUpdate: () => mask?.draw(phase.progress) }, 1.4);
      // Reduced motion and unavailable canvas keep the identity and duration,
      // with opacity only instead of a spatial/pixel animation.
      else timeline.to(root, { autoAlpha: 0, duration: .9 }, 3.6);
      timeline.to(root, { autoAlpha: 0, duration: .2 }, 4.3);
      visibility();
    });
    const loaded = async () => {
      try {
        if (typeof photo?.decode === 'function') await photo.decode();
        if (!cancelled && !completed.current) play();
      } catch { if (!cancelled) play(); }
    };
    const error = () => play();
    photo?.addEventListener('load', loaded);
    photo?.addEventListener('error', error);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('resize', resize);
    if (forceStart || failed || !photo) play();
    else if (photo.complete) void loaded();
    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      cancelAnimationFrame(resizeFrame);
      photo?.removeEventListener('load', loaded);
      photo?.removeEventListener('error', error);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('resize', resize);
      root.classList.remove('is-painted');
    };
  }, { scope, dependencies: [canStart, forceStart, motion, finish, onReveal], revertOnUpdate: true });

  return <div ref={scope} className="architectural-entry pixel-entry" data-preloader-brand={brand} role="region" aria-label={`Abertura ${brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv'}`}>
    <canvas className="entry-pixel-mask" aria-hidden="true" />
    <div className="architectural-window" aria-hidden="true">{image && <img src={image} alt="" fetchPriority="high" decoding="async" />}</div>
    <div className="entry-brand" aria-hidden="true"><BrandMark brand={brand} sizes="300px" /></div>
    <div className="entry-line entry-chrome" aria-hidden="true"><span /></div>
    <p className="architectural-note entry-chrome" role="status">Preparando sua visita.</p>
  </div>;
}
