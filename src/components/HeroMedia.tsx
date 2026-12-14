import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/** Native video owns playback; GSAP owns only the surrounding scene.
 * Nothing can resume a user-paused film or interrupt a tour/music session. */
export function HeroMedia({ source, mobileSource, poster, enabled, onPlaybackChange }: { source?: string; mobileSource?: string; poster?: string; enabled: boolean; onPlaybackChange?: (playing: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [manualPlay, setManualPlay] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 759px)').matches);
  const selectedSource = narrow ? mobileSource || source : source;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const canLoad = !!source && !failed && ((enabled && !connection?.saveData) || manualPlay);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 759px)');
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!enabled) { setManualPlay(false); video.current?.pause(); }
  }, [enabled]);
  useEffect(() => { setFrameReady(false); }, [canLoad, selectedSource]);

  useEffect(() => {
    if (!region.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .05 });
    observer.observe(region.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const interrupt = () => { setBlocked(true); video.current?.pause(); };
    window.addEventListener('music-open', interrupt);
    window.addEventListener('property-video-play', interrupt);
    return () => {
      window.removeEventListener('music-open', interrupt);
      window.removeEventListener('property-video-play', interrupt);
    };
  }, []);
  useEffect(() => {
    const film = video.current;
    if (!film) return;
    let active = true;
    const sync = () => {
      if (!canLoad || !visible || document.hidden || userPaused || blocked) film.pause();
      else {
        film.muted = true;
        void film.play().catch(() => { if (active) setPlaying(false); });
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => { active = false; document.removeEventListener('visibilitychange', sync); film.pause(); };
  }, [canLoad, selectedSource, visible, userPaused, blocked]);

  return <>
    <div ref={region} className="hero-photo-layer" aria-hidden="true">
      {poster && <img className="hero-photo" src={poster} alt="" fetchPriority="high" width="2048" height="1365" />}
      {source && !failed && <video ref={video} className={`hero-film ${frameReady ? 'is-ready' : ''}`} src={canLoad ? selectedSource : undefined} poster={poster} muted autoPlay={canLoad && !userPaused && !blocked && visible} playsInline loop preload={canLoad ? 'auto' : 'none'} tabIndex={-1}
        onPlaying={() => { setPlaying(true); setFrameReady(true); onPlaybackChange?.(true); }} onPause={() => { setPlaying(false); onPlaybackChange?.(false); }}
        onCanPlay={event => {
          // A media load can interrupt the first play request. Retry once ready.
          if (canLoad && visible && !document.hidden && !userPaused && !blocked) {
            event.currentTarget.muted = true;
            void event.currentTarget.play().catch(() => setPlaying(false));
          }
        }}
        onError={() => { setFailed(true); setPlaying(false); setFrameReady(false); onPlaybackChange?.(false); }} />}
    </div>
    <div className="hero-bottom-blur" aria-hidden="true" />
    {source && !failed && <button className="hero-video-control" type="button" aria-label={onPlaybackChange ? playing ? 'Pausar apresentação' : 'Reproduzir apresentação' : playing ? 'Pausar vídeo de fundo' : 'Reproduzir vídeo de fundo'} title={onPlaybackChange ? 'Vídeo de fundo e imóveis em destaque' : undefined} onClick={() => {
      if (playing) { setUserPaused(true); video.current?.pause(); }
      else { setUserPaused(false); setBlocked(false); setManualPlay(true); if (canLoad) void video.current?.play().catch(() => setPlaying(false)); }
    }}>{playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}<span>{onPlaybackChange ? playing ? 'Pausar apresentação' : 'Reproduzir apresentação' : playing ? 'Pausar vídeo' : 'Reproduzir vídeo'}</span></button>}
  </>;
}
