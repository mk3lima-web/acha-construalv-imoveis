import type { Brand } from '../types';
import { listingLogo } from '../listing';

const artwork = {
  acha: { name: 'Ache Sua Casa', logo: [1374, 1145], symbol: [570, 746] },
  construalv: { name: 'Construalv', logo: [1536, 1024], symbol: [679, 567] },
} as const;

interface BrandMarkProps {
  brand: Brand;
  symbol?: boolean;
  sizes?: string;
  className?: string;
  decorative?: boolean;
}

export function BrandMark({ brand, symbol, sizes = '240px', className = 'brandmark', decorative }: BrandMarkProps) {
  const mark = artwork[brand];
  const [width, height] = symbol ? mark.symbol : mark.logo;
  const base = `/marcas/${brand}`;
  return (
    <img
      className={className}
      src={symbol ? `${base}/simbolo.png` : listingLogo(brand)}
      srcSet={symbol ? `${base}/simbolo.webp 1x` : `${base}/logo-480.webp 480w, ${base}/logo-960.webp 960w`}
      sizes={symbol ? undefined : sizes}
      alt={decorative ? '' : mark.name}
      width={width}
      height={height}
    />
  );
}
