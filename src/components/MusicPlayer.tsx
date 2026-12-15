import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  GripVertical,
  GripHorizontal,
  Film,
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
import { useMusicPosition } from './useMusicPosition';
import { MusicSource, type Controls } from './MusicSource';

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
function Artwork({ track }: { track: Track }) {
  const source = trackSource(track.videoUrl || track.url);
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

  const [pinned, setPinned] = useState(false);
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const root = useRef<HTMLElement>(null),
    controls = useRef<Controls | null>(null);
  const position = useMusicPosition(root);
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
  const allTracks: Track[] = [...(library?.enabled ? library.tracks : [])];
  if (settings.musicEnabled && settings.playlistId) {
    allTracks.push({
      title: settings.musicTitle,
      url:
        settings.musicProvider === 'spotify'
          ? 'https://open.spotify.com/playlist/' + settings.playlistId
          : 'https://www.youtube.com/playlist?list=' + settings.playlistId,
    });
  }
  const items = allTracks.filter((t) => {
    const kind = trackSource(t.url)?.kind;
    return kind === 'Áudio' || kind === 'Spotify' || kind === 'SoundCloud';
  });
  const links = allTracks.filter((t) => trackSource(t.url)?.kind === 'YouTube');
  const index = items[selection.index] ? selection.index : 0;
  const current = items[index],
    source = current && trackSource(current.url);
  const multiple = items.length > 1;

  function stop() {
    controls.current?.pause();
    running.current = false;
    setPlaying(false);
    setStarted(false);
    setMode('idle');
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
    if (!expanded || position.edge) return;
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
  }, [expanded, started, playing, pinned, index, position.edge]);
  useEffect(() => {
    if (!expanded || position.edge) return;
    const list = root.current?.querySelector<HTMLElement>('.music-list');
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list)
      list.scrollTop = active
        ? Math.max(0, active.offsetTop - (list.clientHeight - active.clientHeight) / 2)
        : 0;
  }, [expanded, index, search, position.edge]);
  // Some mobile browsers require a second gesture in the embedded player.
  useEffect(() => {
    if (!pending || source?.kind !== 'SoundCloud') return;
    const timer = window.setTimeout(() => {
      setPending(false);
      setError('Toque no botão de reprodução do SoundCloud para iniciar a faixa.');
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [pending, source?.kind, index]);
  if ((!source && !links.length) || source?.kind === 'YouTube') return null;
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
  const matches = (track: Track) =>
    normalize(track.title + ' ' + (track.artist || '')).includes(normalize(search));
  const filtered = items.map((track, i) => ({ track, i })).filter(({ track }) => matches(track));
  const clips = links.filter(matches);
  const compact = mode === 'dock';
  const single = allTracks.length === 1;
  const canWatch = current?.videoUrl && trackSource(current.videoUrl)?.kind === 'YouTube';
  function beforeVideo() {
    controls.current?.pause();
    onPause();
    collapse();
  }
  const grip = (
    <button
      className="dock-grip"
      aria-label="Recolher na borda"
      title="Arraste ou toque para recolher na borda"
      onClick={position.park}
    >
      <GripVertical size={18} />
    </button>
  );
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
      className={
        'music-widget ' +
        (expanded || position.style ? '' : 'auto-corner ') +
        (position.edge ? 'at-edge' : '')
      }
      style={position.style}
      {...position.bindings}
      aria-label="Música do site"
    >
      {position.edge && (
        <button
          className={'music-peek peek-' + position.edge}
          aria-label="Mostrar player de música"
          title="Mostrar player"
          onClick={position.reveal}
        >
          {position.edge === 'top' || position.edge === 'bottom' ? (
            <GripHorizontal size={20} />
          ) : (
            <GripVertical size={20} />
          )}
        </button>
      )}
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
            (single ? ' one-song' : '') +
            (playing ? ' is-playing' : '')
          }
        >
          {expanded && (
            <div className="queue-top">
              <div className="music-panel-head">
                {grip}
                <div className="queue-handle">
                  <strong>{single ? 'Sua trilha sonora' : 'Escolha sua música'}</strong>
                  <small>
                    {items.length > 1 ? items.length + ' faixas · ' : ''}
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
              {allTracks.length > 4 && (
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
                      single
                        ? playing
                          ? 'Pausar música'
                          : 'Reproduzir música'
                        : (i === index && playing ? 'Pausar ' : 'Ouvir ') +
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
                    {single ? (
                      <span className="single-action" aria-hidden="true">
                        {playing ? (
                          <Pause size={17} fill="currentColor" />
                        ) : (
                          <Play size={17} fill="currentColor" />
                        )}
                      </span>
                    ) : i === index && playing ? (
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
                {clips.map((track, i) => (
                  <a
                    className="music-clip"
                    key={i}
                    href={track.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={beforeVideo}
                  >
                    <Artwork track={track} />
                    <span className="song-name">
                      <b>{track.title}</b>
                      <small>Ver no YouTube</small>
                    </span>
                    <ArrowUpRight size={17} />
                  </a>
                ))}
                {!filtered.length && !clips.length && (
                  <small className="song-empty">Nenhuma faixa encontrada.</small>
                )}
              </div>
            </div>
          )}
          {source && (
            <div className="music-stage" hidden={compact || (source.kind === 'Spotify' && !error)}>
              <MusicSource
                key={attempt + '-' + index + '-' + source.src}
                source={source}
                title={current.title}
                events={{
                  controls,
                  showProvider: !!error,
                  start: selection.start,
                  playing: onPlay,
                  paused: onPause,
                  ended,
                  failed,
                  blocked,
                }}
              />
            </div>
          )}
          {expanded && source && (
            <>
              <p role="status" hidden={!error}>
                {error}
              </p>
              {pending && !playing && !error && (
                <small role="status" className="music-wait">
                  Carregando música…
                </small>
              )}
              {(canWatch || multiple || source.kind !== 'Áudio') && (
                <div className="queue-bottom">
                  {canWatch && (
                    <a href={current.videoUrl} target="_blank" rel="noreferrer" onClick={beforeVideo}>
                      <Film size={15} /> Ver clipe <ArrowUpRight size={13} />
                    </a>
                  )}
                  {source.kind !== 'Áudio' ? (
                    <a href={current.url} target="_blank" rel="noreferrer" onClick={beforeVideo}>
                      {source.kind === 'Spotify' ? 'Spotify · prévia' : source.kind}{' '}
                      <ArrowUpRight size={13} />
                    </a>
                  ) : (
                    !canWatch && (
                      <span>
                        {index + 1} de {items.length}
                      </span>
                    )
                  )}
                  {multiple && (
                    <div>
                      {step(-1)}
                      {playControl}
                      {step(1)}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          {compact && (
            <div className="music-dock">
              {grip}
              <button
                className="dock-title"
                aria-label={'Abrir seleção de músicas · ' + current.title}
                title={current.title}
                onClick={() => setMode('list')}
              >
                <Artwork track={current} />
                <span className="song-name">
                  <b>{current.title}</b>
                  <small>{current.artist || (playing ? 'Tocando' : 'Em pausa')}</small>
                </span>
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
