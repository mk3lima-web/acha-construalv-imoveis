import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  GripVertical,
  ListMusic,
  Music2,
  Pause,
  Pin,
  Play,
  Search,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { api } from '../api';
import { trackSource, type Library, type Track } from '../library';
import type { BrandSettings } from '../types';
import { MusicSource, type Controls } from './MusicSource';

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
function Artwork({ track }: { track: Track }) {
  const source = trackSource(track.url);
  const src = track.cover || (source?.kind === 'YouTube' ? source.thumbnail : '');
  const [failed, setFailed] = useState('');
  return (
    <span className="song-cover" aria-hidden="true">
      {src && src !== failed ? (
        <img src={src} loading="lazy" alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} />
      ) : (
        <Music2 size={18} />
      )}
    </span>
  );
}

export function MusicPlayer({ settings }: { settings: BrandSettings }) {
  const [library, setLibrary] = useState<Library>();
  const [mode, setMode] = useState<'idle' | 'list' | 'dock'>('idle');
  const [selection, setSelection] = useState({ index: 0, start: false });
  const [playing, setPlaying] = useState(false),
    [started, setStarted] = useState(false);
  const [search, setSearch] = useState(''),
    [error, setError] = useState('');
  const [corner, setCorner] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const root = useRef<HTMLElement>(null),
    controls = useRef<Controls | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null),
    dragged = useRef(false);
  const running = useRef(false);
  const expanded = mode === 'list';
  useEffect(() => {
    const controller = new AbortController();
    api<Library>('/api/painel/music?brand=' + settings.brand, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setLibrary(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [settings.brand]);
  const items: Track[] = [...(library?.enabled ? library.tracks : [])];
  if (settings.musicEnabled && settings.playlistId) {
    items.push({
      title: settings.musicTitle,
      url:
        settings.musicProvider === 'spotify'
          ? 'https://open.spotify.com/playlist/' + settings.playlistId
          : 'https://www.youtube.com/playlist?list=' + settings.playlistId,
    });
  }
  const index = items[selection.index] ? selection.index : 0;
  const current = items[index],
    source = current && trackSource(current.url);
  const providerList = source?.kind === 'YouTube' && source.src.includes('videoseries?');
  const multiple = items.length > 1 || providerList;

  function stop() {
    controls.current?.pause();
    running.current = false;
    setPlaying(false);
    setStarted(false);
    setMode('idle');
    setCorner(null);
    setPinned(false);
    setPending(false);
    setError('');
    setSearch('');
    setSelection({ index, start: false });
  }
  function collapse() {
    setSearch('');
    setPinned(false);
    if (started || playing) setMode('dock');
    else stop();
  }
  useEffect(() => {
    const interrupt = () => {
      if (!started) {
        stop();
        return;
      }
      controls.current?.pause();
      running.current = false;
      setPlaying(false);
      setPending(false);
      setPinned(false);
      setMode('dock');
    };
    window.addEventListener('property-video-play', interrupt);
    return () => window.removeEventListener('property-video-play', interrupt);
  }, [started, index]);
  useEffect(() => {
    if (!expanded) return;
    const outside = (event: PointerEvent) => {
      if (!pinned && !root.current?.contains(event.target as Node)) collapse();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') collapse();
    };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    window.addEventListener('popstate', collapse);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('popstate', collapse);
    };
  }, [expanded, started, playing, pinned, index]);
  useEffect(() => {
    if (!expanded) return;
    const list = root.current?.querySelector<HTMLElement>('.music-list');
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list)
      list.scrollTop = active
        ? Math.max(0, active.offsetTop - (list.clientHeight - active.clientHeight) / 2)
        : 0;
  }, [expanded, index, search]);
  if (!source) return null;
  function play() {
    if (!controls.current) {
      setError('');
      setMode('list');
      setSelection({ index, start: true });
      setAttempt((n) => n + 1);
      return;
    }
    setError('');
    setPending(true);
    controls.current.play();
  }
  function select(n: number) {
    if (n === index) {
      if (playing) controls.current?.pause();
      else play();
      return;
    }
    controls.current?.pause();
    running.current = false;
    setPlaying(false);
    setPending(true);
    setError('');
    setSelection({ index: n, start: true });
  }
  function advance(delta: number) {
    if (items.length > 1) select((index + delta + items.length) % items.length);
    else if (providerList) (delta > 0 ? controls.current?.next : controls.current?.previous)?.();
  }
  function onPlay() {
    if (running.current) return;
    running.current = true;
    setPending(false);
    setPlaying(true);
    setStarted(true);
    setError('');
    if (!pinned) {
      setSearch('');
      setMode('dock');
    }
    window.dispatchEvent(new Event('music-open'));
    document.querySelectorAll('video').forEach((video) => video.pause());
  }
  function onPause() {
    running.current = false;
    setPlaying(false);
    setPending(false);
  }
  function ended() {
    onPause();
    if (items.length > 1) advance(1);
    else if (!pinned) setMode('dock');
  }
  function failed() {
    onPause();
    setError(
      source?.kind === 'Áudio'
        ? 'Não foi possível tocar esta faixa. Tente de novo ou escolha outra.'
        : 'Não foi possível iniciar a reprodução. Tente de novo ou abra no ' + source?.kind + '.',
    );
  }
  function blocked() {
    onPause();
    setError('Toque em reproduzir para ouvir esta faixa.');
  }
  const filtered = items
    .map((track, i) => ({ track, i }))
    .filter(({ track }) => normalize(track.title + ' ' + (track.artist || '')).includes(normalize(search)));
  const showVideo = source.kind === 'YouTube' && (expanded || playing || pending);
  const compact = mode === 'dock';
  const playControl = (
    <button
      className="dock-play"
      aria-label={error && compact ? 'Ver aviso da faixa' : playing ? 'Pausar música' : 'Reproduzir música'}
      onClick={() => (playing ? controls.current?.pause() : error && compact ? setMode('list') : play())}
    >
      {playing ? <Pause fill="currentColor" size={17} /> : <Play fill="currentColor" size={17} />}
    </button>
  );
  const step = (delta: number) =>
    multiple && (
      <button aria-label={delta < 0 ? 'Faixa anterior' : 'Próxima faixa'} onClick={() => advance(delta)}>
        {delta < 0 ? (
          <SkipBack size={16} fill="currentColor" />
        ) : (
          <SkipForward size={16} fill="currentColor" />
        )}
      </button>
    );
  return (
    <aside
      ref={root}
      className={'music-widget ' + (expanded ? '' : corner === null ? 'auto-corner' : 'corner-' + corner)}
      aria-label="Música do site"
    >
      {mode === 'idle' ? (
        <button
          className="music-trigger"
          onClick={() => setMode('list')}
          aria-label="Ouvir uma seleção"
          aria-expanded={false}
        >
          <Music2 size={17} />
          Ouvir uma seleção
        </button>
      ) : (
        <div
          className={
            'music-panel ' +
            (expanded ? 'is-expanded' : 'is-mini') +
            (showVideo ? ' with-video' : '') +
            (playing ? ' is-playing' : '')
          }
        >
          {expanded && (
            <div className="queue-top">
              <div className="music-panel-head">
                <div>
                  <strong>Escolha sua música</strong>
                  <small>
                    {items.length} {items.length === 1 ? 'faixa' : 'faixas'} ·{' '}
                    {settings.brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv'}
                  </small>
                </div>
                <button
                  className="pin-queue"
                  aria-pressed={pinned}
                  aria-label="Manter seleção aberta"
                  title="Manter seleção aberta"
                  onClick={() => setPinned(!pinned)}
                >
                  <Pin size={17} fill={pinned ? 'currentColor' : 'none'} />
                </button>
                <button
                  className="icon-button"
                  aria-label={started ? 'Recolher player' : 'Fechar seleção'}
                  onClick={collapse}
                >
                  {started ? <ChevronDown size={21} /> : <X size={20} />}
                </button>
              </div>
              {items.length > 4 && (
                <div className="song-filter">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Buscar música ou artista"
                    aria-label="Buscar música ou artista"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              )}
              <div className="music-list">
                {filtered.map(({ track, i }) => (
                  <button
                    key={i}
                    aria-label={
                      (i === index && playing ? 'Pausar ' : 'Ouvir ') +
                      track.title +
                      (track.artist ? ' · ' + track.artist : '')
                    }
                    aria-pressed={i === index}
                    onClick={() => select(i)}
                  >
                    <Artwork track={track} />
                    <span className="song-name">
                      <b>{track.title}</b>
                      <small>{track.artist || trackSource(track.url)?.kind}</small>
                    </span>
                    {i === index && playing ? (
                      <span className="sound-bars" aria-label="Tocando">
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      <Play size={14} fill="currentColor" />
                    )}
                  </button>
                ))}
                {!filtered.length && <small className="song-empty">Nenhuma faixa encontrada.</small>}
              </div>
            </div>
          )}
          <div className={'music-stage ' + (showVideo ? 'has-youtube' : '')} hidden={compact && !showVideo}>
            <MusicSource
              key={attempt + '-' + index + '-' + source.src}
              source={source}
              title={current.title}
              events={{
                controls,
                start: selection.start,
                playing: onPlay,
                paused: onPause,
                ended,
                failed,
                blocked,
              }}
            />
          </div>
          {expanded && (
            <>
              <p role="status" hidden={!error}>
                {error}
              </p>
              <div className="queue-bottom">
                {source.kind === 'Áudio' ? (
                  <span>
                    {index + 1} de {items.length}
                  </span>
                ) : (
                  <a href={current.url} target="_blank" rel="noreferrer">
                    Abrir no {source.kind} <ArrowUpRight size={13} />
                  </a>
                )}
                <div>
                  {step(-1)}
                  {playControl}
                  {step(1)}
                </div>
              </div>
            </>
          )}
          {compact && (
            <div className="music-dock">
              <button
                aria-label="Mover player para outro canto"
                title="Arraste ou toque para mover"
                className="dock-grip"
                onPointerDown={(event) => {
                  dragged.current = false;
                  pointer.current = { x: event.clientX, y: event.clientY };
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                }}
                onPointerUp={(event) => {
                  const start = pointer.current;
                  pointer.current = null;
                  if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) return;
                  dragged.current = true;
                  setCorner(
                    (event.clientX < window.innerWidth / 2 ? 1 : 0) +
                      (event.clientY < window.innerHeight / 2 ? 2 : 0),
                  );
                }}
                onClick={() => {
                  if (!dragged.current)
                    setCorner(
                      corner === null
                        ? root.current!.getBoundingClientRect().left < 40
                          ? 0
                          : 1
                        : (corner + 1) % 4,
                    );
                  dragged.current = false;
                }}
              >
                <GripVertical size={16} />
              </button>
              <button
                className="dock-title"
                aria-label={'Abrir seleção de músicas · ' + current.title}
                title={current.title}
                onClick={() => setMode('list')}
              >
                <Artwork track={current} />
                {!showVideo && (
                  <span className="song-name">
                    <b>{current.title}</b>
                    <small>{current.artist || (playing ? 'Tocando' : 'Em pausa')}</small>
                  </span>
                )}
                {error ? (
                  <span className="dock-warning" role="status" aria-label={error}>
                    !
                  </span>
                ) : (
                  <ListMusic className="dock-list" size={13} />
                )}
              </button>
              {step(-1)}
              {playControl}
              {step(1)}
              <button aria-label="Fechar e interromper música" onClick={stop}>
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
