import { Home } from 'lucide-react';
import type { Brand } from '../types';

export function BrandMark({ brand }: { brand: Brand }) {
  return <span className="brandmark"><span className="brand-symbol"><Home size={23} strokeWidth={1.3} /></span>{brand === 'acha' ? <span>acha<span className="brand-sub">seu imóvel</span></span> : <span className="construalv-word">construalv<span className="brand-sub">imóveis</span></span>}</span>;
}
