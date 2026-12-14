import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Music2, X } from 'lucide-react';
import { api } from '../api';
import { trackSource, type Library } from '../library';
import type { BrandSettings, Property } from '../types';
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
const GalleryCarousel = lazy(() => import('./GalleryCarousel'));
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
        <GalleryCarousel property={property} start={initial} motion={motion} />
      </Suspense>
    </Modal>
  );
}
export function MusicPlayer({ settings }: { settings: BrandSettings }) {
  const [open, setOpen] = useState(false),
    [interrupted, setInterrupted] = useState(false);
  useEffect(() => {
    setOpen(false);
    setInterrupted(false);
  }, [settings.brand, settings.playlistId]);
  useEffect(() => {
    const pause = () => {
      setOpen((wasOpen) => {
        if (wasOpen) setInterrupted(true);
        return false;
      });
    };
    window.addEventListener('property-video-play', pause);
    return () => window.removeEventListener('property-video-play', pause);
  }, []);
  const [library, setLibrary] = useState<Library>();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<Library>('/api/painel/music?brand=' + settings.brand, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setLibrary(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [settings.brand]);
  const items = [...(library?.enabled ? library.tracks : [])];
  if (settings.musicEnabled && settings.playlistId) {
    items.push({
      title: settings.musicTitle,
      url:
        settings.musicProvider === 'spotify'
          ? 'https://open.spotify.com/playlist/' + settings.playlistId
          : 'https://www.youtube.com/playlist?list=' + settings.playlistId,
    });
  }
  const current = items[index] || items[0];
  const source = current && trackSource(current.url);
  if (!source) return null;
  return (
    <aside className="music-widget" aria-label="Música do site">
      {open && (
        <div className="music-panel">
          <div className="music-panel-head">
            <strong>Escolha sua música</strong>
            <button
              className="icon-button"
              aria-label="Fechar e interromper música"
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="music-list">
            {items.map((item, n) => (
              <button key={n} aria-pressed={n === index} onClick={() => setIndex(n)}>
                <Music2 size={15} />
                {item.title}
              </button>
            ))}
          </div>
          {source.kind === 'Áudio' ? (
            <audio
              key={source.src}
              src={source.src}
              aria-label={current.title}
              controls
              preload="none"
              onPlay={() => window.dispatchEvent(new Event('music-open'))}
              onError={(ev) => ev.currentTarget.nextElementSibling?.removeAttribute('hidden')}
            />
          ) : (
            <iframe
              key={source.src}
              title={current.title}
              src={source.src}
              width="100%"
              height={source.kind === 'Spotify' ? 352 : 220}
              allow="encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
          {source.kind === 'Áudio' ? (
            <p key={'error-' + source.src} hidden>
              Esta faixa não está disponível no momento.
            </p>
          ) : (
            <a href={current.url} target="_blank" rel="noreferrer">
              Abrir no {source.kind}
              <ArrowUpRight size={14} />
            </a>
          )}
        </div>
      )}
      {interrupted && !open && (
        <p className="music-notice">Música interrompida durante o vídeo. Abra o player para retomar.</p>
      )}
      <button
        className="music-trigger"
        onClick={() => {
          if (!open) {
            window.dispatchEvent(new Event('music-open'));
            document.querySelectorAll('video').forEach((v) => v.pause());
          }
          setOpen(!open);
          setInterrupted(false);
        }}
        aria-expanded={open}
      >
        <Music2 size={17} />
        {open ? 'Fechar música' : 'Ouvir uma seleção'}
      </button>
    </aside>
  );
}
