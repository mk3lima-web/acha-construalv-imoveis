import { gsap } from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// The first pair reproduces the project's original ArrowUpRight geometry.
// The other pairs are simple property-related linework, not third-party logos.
export const footerSignatureForms = [
  { name: 'arrow', paths: ['M7 17L17 7', 'M7 7H17V17'] },
  { name: 'home', paths: ['M6.5 10.5L12 6L17.5 10.5V18H6.5Z', 'M10.5 18V12H13.5V18'] },
  { name: 'key', paths: ['M15 6A3 3 0 1 1 15 12A3 3 0 1 1 15 6Z', 'M12.9 11.1L6 18H9V15H12V12'] },
  { name: 'location', paths: ['M17.5 10.5C17.5 14.5 12 18.5 12 18.5S6.5 14.5 6.5 10.5A5.5 5.5 0 0 1 17.5 10.5Z', 'M14 10.5A2 2 0 1 1 10 10.5A2 2 0 1 1 14 10.5Z'] },
] as const;

/** One reusable SVG sequence; the letter controller owns its interaction lifecycle. */
export function createFooterSignatureMorph(mark: HTMLElement, safe: (callback: () => void) => () => void) {
  const svg = mark.querySelector<SVGSVGElement>('.footer-signature-arrow');
  const paths = Array.from(mark.querySelectorAll<SVGPathElement>('.footer-signature-path'));
  if (!svg || paths.length !== 2) return undefined;
  let returning: gsap.core.Timeline | undefined;
  const reset = () => paths.forEach((path, index) => path.setAttribute('d', footerSignatureForms[0].paths[index]));
  const cycle = gsap.timeline({ id: 'footer-construalv-signature-morph', paused: true, delay: .3, repeat: -1, onComplete: reset });
  for (let step = 0; step < 4; step++) {
    const form = footerSignatureForms[(step + 1) % footerSignatureForms.length];
    const at = step * 1.15;
    cycle.addLabel(form.name, at);
    paths.forEach((path, index) => cycle.to(path, { morphSVG: { shape: form.paths[index], shapeIndex: 'auto' }, duration: .65, ease: 'power3.inOut' }, at));
  }
  // Hold each resolved symbol long enough to recognize it, including the final arrow.
  cycle.to({}, { duration: .5 }, 4.1);
  return {
    start(preview: boolean) {
      returning?.kill();
      if (!cycle.paused() && cycle.isActive()) { cycle.repeat(preview ? 0 : -1); return; }
      reset(); cycle.invalidate().repeat(preview ? 0 : -1).restart(true);
    },
    stop(immediate: boolean) {
      safe(() => {
        cycle.pause(); returning?.kill();
        if (immediate) { reset(); return; }
        returning = gsap.timeline({ onComplete: reset });
        // The cycle is paused. Overwriting here would delete its reusable child tweens.
        paths.forEach((path, index) => returning!.to(path, { morphSVG: { shape: footerSignatureForms[0].paths[index], shapeIndex: 'auto' }, duration: .4, ease: 'power3.out' }, 0));
      })();
    },
    dispose() { cycle.kill(); returning?.kill(); reset(); },
  };
}
