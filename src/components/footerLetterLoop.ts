import { gsap } from 'gsap';

/** The reference's center-out wave, repeated every 300ms while engaged. */
export function attachFooterLetterLoop(mark: HTMLElement, safe: (callback: () => void) => () => void, options: {
  id: string;
  onStart?: (preview: boolean) => void;
  onStop?: (immediate: boolean) => void;
}) {
  const letters = mark.querySelectorAll<HTMLElement>('.footer-letter');
  if (!letters.length) return () => {};
  let disposed = false, hovered = false, focused = false, visible = true;
  let previewEligible = false, previewPlayed = false;
  let mode: 'engaged' | 'preview' | null = null;
  let settle: gsap.core.Tween | undefined;
  const nonHover = window.matchMedia('(hover: none)').matches;

  // Two reusable lanes overlap just like the reference's 300ms scheduler.
  // This keeps a long hover bounded instead of allocating tweens each cycle.
  const wave = () => gsap.timeline({ paused: true })
    .fromTo(letters, { yPercent: 0 }, { yPercent: -10, duration: .2, stagger: { each: .02, from: 'center' }, ease: 'power4.inOut', immediateRender: false }, 0)
    .to(letters, { yPercent: 0, duration: .1, stagger: { each: .02, from: 'center' }, ease: 'power4.inOut' }, .2);
  const first = wave(), second = wave();
  const clock = { tick: 0 };
  const loop = gsap.timeline({ id: options.id, paused: true, delay: .3, repeat: -1, onComplete: () => { mode = null; } })
    .call(() => first.restart(), [], 0)
    .call(() => second.restart(), [], .3)
    .to(clock, { tick: 1, duration: .6, ease: 'none' }, 0);

  const stop = safe(() => {
    options.onStop?.(document.hidden || !visible);
    mode = null;
    loop.pause(0, true); first.pause(0, true); second.pause(0, true);
    settle?.kill();
    if (document.hidden || !visible) gsap.set(letters, { yPercent: 0 });
    else settle = gsap.to(letters, { yPercent: 0, duration: .3, stagger: .1, ease: 'power4.inOut' });
  });
  const sync = safe(() => {
    if (disposed) return;
    if (!visible || document.hidden) { stop(); return; }
    const engaged = hovered || focused;
    if (engaged) {
      if (mode === 'engaged') return;
      settle?.kill();
      if (mode === 'preview' && loop.isActive()) loop.repeat(-1);
      else {
        first.pause(0, true); second.pause(0, true);
        loop.repeat(-1).restart(true);
      }
      mode = 'engaged';
      options.onStart?.(false);
    } else if (nonHover && previewEligible && !previewPlayed) {
      settle?.kill(); previewPlayed = true;
      first.pause(0, true); second.pause(0, true);
      loop.repeat(1).restart(true); // Four waves, then the letters settle.
      mode = 'preview';
      options.onStart?.(true);
    } else if (mode === 'engaged') stop();
  });
  const enter = () => { hovered = true; sync(); };
  const leave = () => { hovered = false; sync(); };
  const focus = () => { focused = true; sync(); };
  const blur = () => { focused = false; sync(); };
  const visibility = () => { if (document.hidden) previewPlayed = false; sync(); };
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    const entry = entries[0];
    if (!entry || disposed) return;
    visible = entry.isIntersecting;
    previewEligible = entry.intersectionRatio >= .6;
    if (!visible) previewPlayed = false;
    sync();
  }, { threshold: [0, .6] });
  observer?.observe(mark);
  mark.addEventListener('pointerenter', enter); mark.addEventListener('pointerleave', leave);
  mark.addEventListener('focus', focus); mark.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    disposed = true;
    observer?.disconnect(); loop.kill(); first.kill(); second.kill(); settle?.kill();
    mark.removeEventListener('pointerenter', enter); mark.removeEventListener('pointerleave', leave);
    mark.removeEventListener('focus', focus); mark.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', visibility);
  };
}
