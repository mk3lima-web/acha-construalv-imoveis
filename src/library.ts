export type Track = { title: string; url: string };
export type Library = { version: number; enabled: boolean; tracks: Track[] };
export type PageViews = { day: string; brand: 'acha' | 'construalv'; page: string; views: number };
export const emptyLibrary: Library = { version: 0, enabled: false, tracks: [] };

export function trackSource(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const spotify =
      url.hostname === 'open.spotify.com' &&
      url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]{10,40})\/?$/);
    if (spotify)
      return { kind: 'Spotify', src: 'https://open.spotify.com/embed/' + spotify[1] + '/' + spotify[2] };
    if (
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(
        url.hostname,
      )
    ) {
      const video = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
      const list = url.searchParams.get('list');
      const path =
        video && /^[\w-]{11}$/.test(video)
          ? video + '?'
          : list && /^[\w-]{10,120}$/.test(list)
            ? 'videoseries?list=' + list + '&'
            : '';
      if (path)
        return {
          kind: 'YouTube',
          src: 'https://www.youtube-nocookie.com/embed/' + path + 'autoplay=0&playsinline=1',
        };
    }
    if (/\.(mp3|m4a|wav|ogg|aac)$/i.test(url.pathname)) return { kind: 'Áudio', src: url.href };
  } catch {
    /* URL incomplete */
  }
  return null;
}
