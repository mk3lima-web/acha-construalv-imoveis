import { Fragment } from 'react';

/** Stable React-owned words preserve natural wrapping and one accessible copy.
 * GSAP animates only the decorative glyphs, never mutating React's text nodes. */
export function MotionText({ text }: { text: string }) {
  return <><span className="sr-only">{text}</span><span aria-hidden="true" className="motion-copy">{text.split(' ').map((word, index) => <Fragment key={`${index}-${word}`}>{index > 0 && ' '}<span className="motion-word">{Array.from(word).map((letter, i) => <span className="motion-mask" key={i}><span className="motion-char">{letter}</span></span>)}</span></Fragment>)}</span></>;
}
