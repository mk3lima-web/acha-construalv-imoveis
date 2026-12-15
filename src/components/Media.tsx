import { lazy, Suspense, useEffect, useRef } from 'react';
import type { Property } from '../types';
import { Modal } from './Modal';
export function VideoModal({ property, onClose }: { property: Property; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const pause = () => ref.current?.pause();
    window.addEventListener('music-open', pause);
    return () => {
      window.removeEventListener('music-open', pause);
    };
  }, []);
  return (
    <Modal
      open
      onClose={onClose}
      title={property.title}
      description="Conheça os ambientes pelo vídeo do imóvel."
      className="video-modal"
    >
      <video
        ref={ref}
        src={property.video}
        poster={property.videoPoster || property.images[0]}
        controls
        playsInline
        preload="metadata"
        onPlay={() => {
          document.querySelectorAll('video').forEach((v) => {
            if (v !== ref.current) v.pause();
          });
          window.dispatchEvent(new Event('property-video-play'));
        }}
      />
      <div className="video-caption">
        <span>{property.neighborhood}</span>
        <span>Disponibilidade e condições a confirmar.</span>
      </div>
    </Modal>
  );
}
export const GalleryCarousel = lazy(() => import('./GalleryCarousel'));
export function Gallery({
  property,
  start = 0,
  motion = true,
  onClose,
}: {
  property: Property;
  start?: number;
  motion?: boolean;
  onClose: () => void;
}) {
  const initial = Math.max(0, Math.min(start, property.images.length - 1));
  return (
    <Modal
      open
      onClose={onClose}
      title={property.title}
      description="Explore as fotos e os ambientes do imóvel."
      className="gallery-modal"
    >
      <Suspense
        fallback={
          <>
            <p className="gallery-loading-state" role="status">
              Preparando a navegação das fotos…
            </p>
            <div className="gallery-image">
              {property.images[initial] && (
                <img src={property.images[initial]} alt={`${property.title}, ambiente ${initial + 1}`} />
              )}
            </div>
          </>
        }
      >
        <GalleryCarousel key={property.images.join('|')} property={property} start={initial} motion={motion} />
      </Suspense>
    </Modal>
  );
}
export { MusicPlayer } from './MusicPlayer';
