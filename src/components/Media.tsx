import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Music2, Play, X } from 'lucide-react';
import type { BrandSettings, Property } from '../types';
import { Modal } from './Modal';
export function VideoModal({ property, onClose }: { property: Property; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const pause = () => ref.current?.pause(); window.addEventListener('music-open', pause); return () => { window.removeEventListener('music-open', pause); }; }, []);
  return <Modal open onClose={onClose} title={property.title} description="Conheça os ambientes pelo vídeo do imóvel." className="video-modal"><video ref={ref} src={property.video} poster={property.videoPoster || property.images[0]} controls playsInline preload="metadata" onPlay={() => { document.querySelectorAll('video').forEach(v => { if (v !== ref.current) v.pause(); }); window.dispatchEvent(new Event('property-video-play')); }} /><div className="video-caption"><span>{property.neighborhood}</span><span>Disponibilidade e condições a confirmar.</span></div></Modal>;
}
const GalleryCarousel = lazy(() => import('./GalleryCarousel'));
export function Gallery({ property, start = 0, motion = true, onClose }: { property: Property; start?: number; motion?: boolean; onClose: () => void }) {
  const initial = Math.max(0, Math.min(start, property.images.length - 1));
  return <Modal open onClose={onClose} title={property.title} description="Explore as fotos e os ambientes do imóvel." className="gallery-modal">
    <Suspense fallback={<><p className="gallery-loading-state" role="status">Preparando a navegação das fotos…</p><div className="gallery-image">{property.images[initial] && <img src={property.images[initial]} alt={`${property.title}, ambiente ${initial + 1}`} />}</div></>}>
      <GalleryCarousel property={property} start={initial} motion={motion} />
    </Suspense>
  </Modal>;
}
export function MusicPlayer({ settings }: { settings: BrandSettings }) {
  const [open, setOpen] = useState(false), [interrupted, setInterrupted] = useState(false);
  useEffect(() => { setOpen(false); setInterrupted(false); }, [settings.brand, settings.playlistId]);
  useEffect(() => {
    const pause = () => { setOpen(wasOpen => { if (wasOpen) setInterrupted(true); return false; }); };
    window.addEventListener('property-video-play', pause); return () => window.removeEventListener('property-video-play', pause);
  }, []);
  if (!settings.musicEnabled || !settings.playlistId) return null;
  const src = settings.musicProvider === 'spotify' ? `https://open.spotify.com/embed/playlist/${encodeURIComponent(settings.playlistId)}` : `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(settings.playlistId)}&autoplay=0&playsinline=1`;
  return <aside className="music-widget" aria-label="Música do site">{open && <div className="music-panel"><div className="music-panel-head"><strong>{settings.musicTitle}</strong><button className="icon-button" aria-label="Fechar e interromper música" onClick={() => setOpen(false)}><X size={18} /></button></div><iframe title={settings.musicTitle} src={src} width="100%" height={settings.musicProvider === 'spotify' ? 352 : 220} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /><a href={settings.playlistUrl} target="_blank" rel="noreferrer">Abrir no {settings.musicProvider === 'spotify' ? 'Spotify' : 'YouTube'} <ArrowUpRight size={14} /></a></div>}{interrupted && !open && <p className="music-notice">Música interrompida durante o vídeo. Abra o player para retomar.</p>}<button className="music-trigger" onClick={() => { const next = !open; if (next) { window.dispatchEvent(new Event('music-open')); document.querySelectorAll('video').forEach(v => v.pause()); } setOpen(next); setInterrupted(false); }} aria-expanded={open}><Music2 size={17} /><span>{open ? 'Fechar música' : 'Ouvir uma seleção'}</span></button></aside>;
}
