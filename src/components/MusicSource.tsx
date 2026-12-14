import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { trackSource } from '../library';

type Source = NonNullable<ReturnType<typeof trackSource>>;
export type Controls = { play: () => void; pause: () => void; next?: () => void; previous?: () => void };
type Events = {
  start: boolean;
  controls: MutableRefObject<Controls | null>;
  playing: () => void;
  paused: () => void;
  ended: () => void;
  failed: () => void;
  blocked: () => void;
};
type YoutubePlayer = {
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
  nextVideo(): void;
  previousVideo(): void;
  getPlaylist(): string[] | null;
  getPlaylistIndex(): number;
  getPlayerState(): number;
};
type YoutubeAPI = {
  Player: new (
    node: HTMLIFrameElement,
    options: { host: string; events: Record<string, (event: { data: number }) => void> },
  ) => YoutubePlayer;
};
type SpotifyPlayer = {
  play(): void;
  pause(): void;
  destroy(): void;
  addListener(
    name: string,
    fn: (event: {
      data: { isPaused: boolean; isBuffering: boolean; position: number; duration: number };
    }) => void,
  ): void;
};
type SpotifyAPI = {
  createController(
    node: HTMLElement,
    options: { uri: string; width: string; height: number },
    done: (v: SpotifyPlayer) => void,
  ): void;
};
type MusicAPIs = Window & {
  YT?: YoutubeAPI;
  onYouTubeIframeAPIReady?: () => void;
  onSpotifyIframeApiReady?: (api: SpotifyAPI) => void;
};
let youtube: Promise<YoutubeAPI> | undefined, spotify: Promise<SpotifyAPI> | undefined;

function loadApi<T>(src: string, install: (ready: (api: T) => void) => void) {
  return new Promise<T>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      script.remove();
      reject(new Error('Music provider unavailable'));
    }, 15000);
    install((api) => {
      window.clearTimeout(timer);
      resolve(api);
    });
    script.async = true;
    script.src = src;
    script.onerror = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error('Music provider unavailable'));
    };
    document.head.appendChild(script);
  });
}
function loadYoutube() {
  const host = window as MusicAPIs;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  return (youtube ??= loadApi<YoutubeAPI>('https://www.youtube.com/iframe_api', (ready) => {
    const previous = host.onYouTubeIframeAPIReady;
    host.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (host.YT) ready(host.YT);
    };
  }).catch((error) => {
    youtube = undefined;
    throw error;
  }));
}
function loadSpotify() {
  return (spotify ??= loadApi<SpotifyAPI>('https://open.spotify.com/embed/iframe-api/v1', (ready) => {
    (window as MusicAPIs).onSpotifyIframeApiReady = ready;
  }).catch((error) => {
    spotify = undefined;
    throw error;
  }));
}

// The provider owns only the children of this stable host. Opening the list,
// moving the dock or navigating within the site never recreates that host.
export function MusicSource({ source, title, events }: { source: Source; title: string; events: Events }) {
  const mount = useRef<HTMLDivElement>(null),
    audio = useRef<HTMLAudioElement>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const latest = useRef(events);
  latest.current = events;
  const src = source.src;
  useEffect(() => {
    let live = true;
    const controls = latest.current.controls;
    let requested = latest.current.start;
    controls.current = {
      play: () => {
        requested = true;
      },
      pause: () => {
        requested = false;
      },
    };
    const blocked = () => {
      if (live) latest.current.blocked();
    };
    const fail = () => {
      if (live) {
        controls.current = null;
        latest.current.failed();
      }
    };
    let cleanup = () => {};
    let began = false;
    const playing = () => {
      if (live) {
        began = true;
        latest.current.playing();
      }
    };
    const paused = () => {
      if (live && began) latest.current.paused();
    };
    const ended = () => {
      if (live && began) {
        began = false;
        latest.current.ended();
      }
    };
    const host = mount.current!;
    if (source.kind === 'Áudio') {
      const player = audio.current!;
      controls.current = {
        pause: () => player.pause(),
        play: () => {
          void player.play()?.catch(blocked);
        },
      };
      if (requested) controls.current.play();
      cleanup = () => player.pause();
    } else if (source.kind === 'YouTube') {
      const frame = document.createElement('iframe');
      frame.title = title;
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = src + '&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
      host.replaceChildren(frame);
      loadYoutube()
        .then((api) => {
          if (!live) return;
          const player = new api.Player(frame, {
            host: 'https://www.youtube-nocookie.com',
            events: {
              onReady: () => {
                if (!live) return;
                const list = src.includes('videoseries?');
                controls.current = {
                  play: () => player.playVideo(),
                  pause: () => player.pauseVideo(),
                  ...(list ? { next: () => player.nextVideo(), previous: () => player.previousVideo() } : {}),
                };
                if (player.getPlayerState() === 1) playing();
                else if (requested && !began) player.playVideo();
              },
              onStateChange: ({ data }) => {
                if (data === 1) playing();
                if (data === 2) paused();
                if (
                  data === 0 &&
                  (!src.includes('videoseries?') ||
                    player.getPlaylistIndex() + 1 >= (player.getPlaylist()?.length || 0))
                )
                  ended();
              },
              onAutoplayBlocked: blocked,
              onError: fail,
            },
          });
          cleanup = () => player.destroy();
        })
        .catch(fail);
    } else {
      const target = document.createElement('div');
      host.replaceChildren(target);
      loadSpotify()
        .then((api) => {
          if (!live) return;
          api.createController(target, { uri: source.uri, width: '100%', height: 80 }, (player) => {
            if (!live) {
              player.destroy();
              return;
            }
            cleanup = () => player.destroy();
            player.addListener('ready', () => {
              if (!live) return;
              controls.current = { play: () => player.play(), pause: () => player.pause() };
              if (requested) player.play();
            });
            player.addListener('playback_update', ({ data }) => {
              if (data.isBuffering) return;
              if (!data.isPaused) playing();
              else if (
                data.duration > 0 &&
                data.position >= data.duration - 250 &&
                source.uri.startsWith('spotify:track:')
              )
                ended();
              else paused();
            });
          });
        })
        .catch(() => {
          if (!live) return;
          const frame = document.createElement('iframe');
          frame.title = title;
          frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
          frame.src = src;
          host.replaceChildren(frame);
          fail();
        });
    }
    return () => {
      live = false;
      controls.current = null;
      cleanup();
      host?.replaceChildren();
    };
  }, [src]);
  const time = (seconds: number) =>
    Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  return source.kind === 'Áudio' ? (
    <>
      <audio
        ref={audio}
        src={src}
        aria-label={title}
        preload="none"
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onDurationChange={(e) =>
          setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
        }
        onPlaying={events.playing}
        onPause={events.paused}
        onEnded={events.ended}
        onError={events.failed}
      />
      {duration > 0 && (
        <div className="song-timeline">
          <span>{time(position)}</span>
          <input
            type="range"
            min="0"
            max={duration}
            step="0.1"
            value={position}
            aria-label="Posição da música"
            aria-valuetext={time(position)}
            onChange={(e) => {
              if (audio.current) audio.current.currentTime = e.target.valueAsNumber;
              setPosition(e.target.valueAsNumber);
            }}
          />
          <span>{time(duration)}</span>
        </div>
      )}
    </>
  ) : (
    <div
      ref={mount}
      className={'music-embed ' + (source.kind === 'YouTube' ? 'video-source' : 'spotify-source')}
    />
  );
}
