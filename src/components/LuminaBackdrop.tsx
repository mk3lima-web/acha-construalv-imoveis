import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

/** Lumina's aura + falling beams, adapted to the site's blue photographic world.
 * Native layers keep property media independent of third-party WebGL runtimes. */
export function LuminaBackdrop({ enabled, global = false }: { enabled: boolean; global?: boolean }) {
  const scope = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!enabled || !scope.current) return;
    const root = scope.current;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const glow = gsap.to(root.querySelector('.lumina-aura'), {
        xPercent: 6, yPercent: -5, scale: 1.06, duration: 18,
        ease: 'sine.inOut', repeat: -1, yoyo: true, paused: true,
      });
      const beams = Array.from(root.querySelectorAll('.lumina-beam')).map((beam, index) => {
        const duration = [6, 8, 7][index];
        const loop = gsap.timeline({ repeat: -1, paused: true });
        loop.fromTo(beam, { yPercent: -160, opacity: 0 }, { yPercent: 460, duration, ease: 'none' }, 0)
          .to(beam, { opacity: .4, duration: .5 }, 0)
          .to(beam, { opacity: 0, duration: .7 }, duration - .7);
        loop.progress(index * .28);
        return loop;
      });
      const animations = [glow, ...beams];
      let active = true;
      let visible = false;
      const sync = () => {
        if (!active) return;
        const running = visible && !document.hidden;
        root.dataset.ambientState = running ? 'playing' : 'paused';
        animations.forEach(animation => running ? animation.resume() : animation.pause());
      };
      const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      });
      if (observer) observer.observe(root);
      else visible = true;
      document.addEventListener('visibilitychange', sync);
      sync();
      return () => {
        active = false;
        observer?.disconnect();
        document.removeEventListener('visibilitychange', sync);
        delete root.dataset.ambientState;
      };
    });
    return () => media.revert();
  }, { scope, dependencies: [enabled, global], revertOnUpdate: true });

  return <div ref={scope} className={`lumina-atmosphere${global ? ' is-global' : ''}`} aria-hidden="true">
    <div className="lumina-aura" />
    <div className="lumina-beam" /><div className="lumina-beam" /><div className="lumina-beam" />
  </div>;
}
