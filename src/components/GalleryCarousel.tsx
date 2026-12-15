import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Keyboard } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper';
import type { Property } from '../types';
type Props = {
  property: Property;
  start?: number;
  motion?: boolean;
  preview?: { labels: string[]; expand: (index: number) => void };
};

export default function GalleryCarousel({ property, start = 0, motion = true, preview }: Props) {
  const count = property.images.length;
  const initial = Math.max(0, Math.min(start, count - 1));
  const [index, setIndex] = useState(initial);
  const [viewer, setViewer] = useState<SwiperInstance | null>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const multiple = count > 1;
  const speed = motion ? 600 : 0;
  useEffect(() => {
    const rail = thumbs.current;
    const selected = rail?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!rail || !selected || rail.clientWidth === 0) return;
    const left = selected.offsetLeft - rail.offsetLeft;
    if (left < rail.scrollLeft || left + selected.offsetWidth > rail.scrollLeft + rail.clientWidth) {
      rail.scrollTo({ left: Math.max(0, left - rail.clientWidth / 2 + selected.offsetWidth / 2), behavior: 'auto' });
    }
  }, [index]);
  return <>
    {!count ? <p>As fotos deste imóvel estão sendo atualizadas.</p> : <>
      {!preview && <div className="gallery-toolbar"><span>{property.neighborhood || property.city || 'Ambientes do imóvel'}</span><span role="status" aria-live="polite" aria-atomic="true">Foto {index + 1} de {count}</span></div>}
      <div className="gallery-image">
        <Swiper className="gallery-swiper" modules={[A11y, Keyboard]} slidesPerView={1} spaceBetween={0} initialSlide={initial} loop={multiple && !preview} rewind={!!preview} speed={speed} watchOverflow grabCursor={multiple} keyboard={{ enabled: multiple && !preview, onlyInViewport: false, pageUpDown: false }} a11y={{ enabled: true, containerRole: 'region', containerRoleDescriptionMessage: 'Galeria de fotos', itemRoleDescriptionMessage: 'Foto', firstSlideMessage: 'Primeira foto', lastSlideMessage: 'Última foto', slideLabelMessage: 'Foto {{index}} de {{slidesLength}}', prevSlideMessage: 'Foto anterior', nextSlideMessage: 'Próxima foto' }} onTap={instance => preview?.expand(instance.realIndex)} onSwiper={setViewer} onSlideChange={instance => setIndex(instance.realIndex)} aria-label={`Fotos de ${property.title}`}>
          {property.images.map((src, i) => <SwiperSlide key={src}><img src={src} alt={`${property.title}, ambiente ${i + 1}`} loading={!preview && i === initial ? 'eager' : 'lazy'} draggable={false} /></SwiperSlide>)}
        </Swiper>
        {preview && <>
          <span className="discovery-chip photo-count" role="status">
            {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')} · {preview.labels[index]}
          </span>
          <button type="button" className="discovery-chip expand-photo" aria-label="Ampliar foto" onClick={() => preview.expand(index)}>
            <Expand size={19} />
          </button>
        </>}
        {multiple && <><button type="button" className="icon-button gallery-prev" aria-label="Foto anterior" onClick={() => viewer?.slidePrev(speed)}><ChevronLeft /></button><button type="button" className="icon-button gallery-next" aria-label="Próxima foto" onClick={() => viewer?.slideNext(speed)}><ChevronRight /></button></>}
      </div>
      {multiple && <div ref={thumbs} className="gallery-thumbs" aria-label="Escolher uma foto">{property.images.map((src, i) => <button type="button" key={src} aria-label={preview ? `Ver ${preview.labels[i]}` : `Ver foto ${i + 1}`} aria-pressed={i === index} onClick={() => preview ? viewer?.slideTo(i, speed) : viewer?.slideToLoop(i, speed)}><img src={src} alt="" loading="lazy" /></button>)}</div>}
    </>}
  </>;
}
