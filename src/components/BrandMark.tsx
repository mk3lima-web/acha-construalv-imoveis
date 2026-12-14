import type { Brand } from '../types';

export function BrandMark({ brand, light = false }: { brand: Brand; light?: boolean }) {
  return (
    <img
      className="brandmark"
      src={`/marcas/${brand}/logo-${light ? 'branca' : 'azul'}.svg`}
      alt={brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv Imóveis'}
      width={brand === 'acha' ? 170 : 256}
      height={66}
    />
  );
}
