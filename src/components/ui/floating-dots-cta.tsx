"use client";

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FloatingDotsCtaProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  href?: never;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; label: string };

export default function FloatingDotsCta({
  label = 'Sign Up',
  className,
  ...props
}: FloatingDotsCtaProps | LinkProps) {
  const classes = cn('fdc-button', className);
  const content = <>
    <span className="fdc-points_wrapper" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} className="fdc-point" style={{ '--i': i } as CSSProperties} />)}
    </span>
    <span className="fdc-inner">
      {label}
      <ArrowRight className="fdc-icon" strokeWidth={1.5} aria-hidden="true" />
    </span>
  </>;

  return props.href !== undefined
    ? <a className={classes} {...props}>{content}</a>
    : <button type="button" className={classes} {...props}>{content}</button>;
}
