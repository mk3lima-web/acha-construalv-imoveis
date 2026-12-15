import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { trackSource } from '../library';

type Source = Exclude<NonNullable<ReturnType<typeof trackSource>>, { kind: 'YouTube' }>;
export type Controls = { play: () => void; pause: () => void; seek?: (seconds: number) => void };
type Events = {
  start: boolean;
  showProvider: boolean;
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
type CloudWidget = {
  play(): void;
  pause(): void;
  seekTo(milliseconds: number): void;
  getDuration(callback: (ms: number) => void): void;
  bind(event: string, callback: (data: { currentPosition: number }) => void): void;
  unbind(event: string): void;
};
type SoundCloud = {
  Widget: {
    (frame: HTMLIFrameElement): CloudWidget;
    Events: Record<'READY' | 'PLAY' | 'PAUSE' | 'PLAY_PROGRESS' | 'ERROR' | 'FINISH', string>;
  };
};
type MusicAPIs = Window & {
  SC?: SoundCloud;
  onSpotifyIframeApiReady?: (api: SpotifyAPI) => void;
};
let spotify: Promise<SpotifyAPI> | undefined;
let soundcloud: Promise<SoundCloud> | undefined;
function loadSoundCloud() {
  const global = window as MusicAPIs;
  if (global.SC?.Widget) return Promise.resolve(global.SC);
  return (soundcloud ??= loadApi<SoundCloud>('https://w.soundcloud.com/player/api.js', (ready, script) => {
    script.onload = () => {
      if (global.SC?.Widget) ready(global.SC);
    };
  }).catch((error) => {
    soundcloud = undefined;
    throw error;
  }));
}

function loadApi<T>(src: string, install: (ready: (api: T) => void, script: HTMLScriptElement) => void) {
  return new Promise<T>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      script.remove();
      reject(new Error('Music provider unavailable'));
    }, 15000);
    install((api) => {
      window.clearTimeout(timer);
      resolve(api);
    }, script);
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
    } else if (source.kind === 'SoundCloud') {
      const frame = document.createElement('iframe');
      frame.title = title + ' · SoundCloud';
      frame.src = src;
      frame.allow = 'autoplay; encrypted-media';
      frame.loading = 'eager';
      host.replaceChildren(frame);
      const timeout = window.setTimeout(fail, 18000);
      cleanup = () => window.clearTimeout(timeout);
      loadSoundCloud()
        .then((api) => {
          if (!live) return;
          const player = api.Widget(frame);
          const events = api.Widget.Events;
          const bound: string[] = [];
          const listen = (event: string, handler: (data: { currentPosition: number }) => void) => {
            player.bind(event, (data) => {
              if (live) handler(data);
            });
            bound.push(event);
          };
          cleanup = () => {
            window.clearTimeout(timeout);
            bound.forEach((event) => player.unbind(event));
          };
          listen(events.PLAY, playing);
          listen(events.PAUSE, paused);
          listen(events.PLAY_PROGRESS, ({ currentPosition }) => {
            if (Number.isFinite(currentPosition)) setPosition(currentPosition / 1000);
          });
          listen(events.FINISH, () => {
            setPosition(0);
            ended();
          });
          listen(events.ERROR, () => {
            window.clearTimeout(timeout);
            fail();
          });
          listen(events.READY, () => {
            window.clearTimeout(timeout);
            controls.current = {
              play: () => player.play(),
              pause: () => player.pause(),
              seek: (seconds) => player.seekTo(seconds * 1000),
            };
            player.getDuration((ms) => {
              if (live && Number.isFinite(ms)) setDuration(ms / 1000);
            });
            if (requested) player.play();
          });
        })
        .catch(() => {
          window.clearTimeout(timeout);
          fail();
        });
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
              // Spotify may report the final sample without flagging it as paused.
              if (
                data.duration > 0 &&
                data.position >= data.duration &&
                source.uri.startsWith('spotify:track:')
              ) {
                ended();
              } else if (!data.isPaused) playing();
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
  return (
    <>
      {source.kind === 'Áudio' ? (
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
      ) : (
        <div
          ref={mount}
          className={'music-embed ' + (source.kind === 'Spotify' ? 'spotify-source' : 'soundcloud-source')}
          hidden={source.kind === 'SoundCloud' && !events.showProvider}
        />
      )}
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
              else events.controls.current?.seek?.(e.target.valueAsNumber);
              setPosition(e.target.valueAsNumber);
            }}
          />
          <span>{time(duration)}</span>
        </div>
      )}
    </>
  );
}
