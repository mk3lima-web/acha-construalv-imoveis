import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { trackSource } from '../library';

type Source = Exclude<NonNullable<ReturnType<typeof trackSource>>, { kind: 'YouTube' }>;
export type Controls = { play: () => void; pause: () => void };
type Events = {
  start: boolean;
  controls: MutableRefObject<Controls | null>;
  playing: () => void;
  paused: () => void;
  ended: () => void;
  failed: () => void;
  blocked: () => void;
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
  onSpotifyIframeApiReady?: (api: SpotifyAPI) => void;
};
let spotify: Promise<SpotifyAPI> | undefined;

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
    } else {
      const target = document.createElement('div');
      host.replaceChildren(target);
      // The SDK creates a lazy iframe. A compact audio controller has no visible
      // embed until an error, so request it as soon as the listener opens the queue.
      const observer = new MutationObserver(() => {
        const frame = host.querySelector('iframe');
        if (frame) {
          frame.loading = 'eager';
          observer.disconnect();
        }
      });
      observer.observe(host, { childList: true, subtree: true });
      const readyTimeout = window.setTimeout(fail, 18000);
      const disconnect = () => {
        observer.disconnect();
        window.clearTimeout(readyTimeout);
      };
      cleanup = disconnect;
      loadSpotify()
        .then((api) => {
          if (!live) return;
          api.createController(target, { uri: source.uri, width: '100%', height: 80 }, (player) => {
            if (!live) {
              player.destroy();
              return;
            }
            cleanup = () => {
              disconnect();
              player.destroy();
            };
            player.addListener('ready', () => {
              disconnect();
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
          disconnect();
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
    <div ref={mount} className="music-embed spotify-source" />
  );
}
