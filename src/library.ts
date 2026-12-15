export type Track = { title: string; url: string; artist?: string; cover?: string; videoUrl?: string };
export type Library = { version: number; enabled: boolean; tracks: Track[] };
export type PageViews = { day: string; brand: 'acha' | 'construalv'; page: string; views: number };
export const emptyLibrary: Library = { version: 0, enabled: false, tracks: [] };

export function trackSource(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'].includes(url.hostname)) {
      const path = url.pathname.replace(/\/$/, '');
      if (
        !/^\/[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(path) ||
        /^\/(?:sets|discover|you|search|charts)\//i.test(path) ||
        /\/(?:tracks|sets|likes|reposts|following|followers)$/i.test(path)
      )
        return null;
      const permalink = 'https://soundcloud.com' + path;
      return {
        kind: 'SoundCloud' as const,
        src:
          'https://w.soundcloud.com/player/?url=' +
          encodeURIComponent(permalink) +
          '&auto_play=false&show_comments=false&show_reposts=false&show_teaser=false&color=%232449ae',
      };
    }
    const spotify =
      url.hostname === 'open.spotify.com' &&
      url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]{10,40})\/?$/);
    if (spotify)
      return {
        kind: 'Spotify' as const,
        uri: 'spotify:' + spotify[1] + ':' + spotify[2],
        src: 'https://open.spotify.com/embed/' + spotify[1] + '/' + spotify[2],
      };
    if (
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(
        url.hostname,
      )
    ) {
      const video =
        url.hostname === 'youtu.be'
          ? url.pathname.slice(1)
          : url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
      const list = url.searchParams.get('list');
      const path =
        video && /^[\w-]{11}$/.test(video)
          ? video + '?'
          : list && /^[\w-]{10,120}$/.test(list)
            ? 'videoseries?list=' + list + '&'
            : '';
      if (path)
        return {
          kind: 'YouTube' as const,
          thumbnail:
            video && /^[\w-]{11}$/.test(video)
              ? 'https://i.ytimg.com/vi/' + video + '/mqdefault.jpg'
              : undefined,
          src: 'https://www.youtube-nocookie.com/embed/' + path + 'autoplay=0&playsinline=1',
        };
    }
    if (/\.(mp3|m4a|wav|ogg|aac)$/i.test(url.pathname)) return { kind: 'Áudio' as const, src: url.href };
  } catch {
    /* URL incomplete */
  }
  return null;
}

export function validCover(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && value.length <= 1200;
  } catch {
    return false;
  }
}
