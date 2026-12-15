import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelTools } from './panel-tools';
import { trackSource } from '../src/library';
import { deletedProperty } from '../src/panelData';
import { validateProperty } from './validation';
import { forwardPublicRequest } from './public-bridge';
const origin = 'https://example.org';
const request = (tool: string, body?: unknown, site = origin) =>
  new Request(
    origin + '/api/tools?tool=' + tool + '&brand=acha',
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { origin: site, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
const access = {
  authorized: async () => false,
  upload: async () => {
    throw Error('unavailable');
  },
  data: async (action: string, args: object) => ({ action, args }),
};
test('Administrative analysis, files and playlists require a session, public music is separate', async () => {
  for (const tool of ['library', 'stats', 'save', 'upload']) {
    assert.equal(
      (await panelTools(request(tool, ['save', 'upload'].includes(tool) ? {} : undefined), access)).status,
      401,
    );
  }
  assert.equal((await panelTools(request('music'), access)).status, 200);
  assert.equal((await panelTools(request('stats'), { ...access, authorized: async () => true })).status, 200);
});
test('Page counter strips extra fields and rejects arbitrary paths, brands and third-party origins', async () => {
  const hit = { brand: 'construalv', page: 'imovel/ap-001' };
  let stored;
  const result = await panelTools(request('visit', { ...hit, email: 'ignored' }), {
    ...access,
    data: async (_, args) => {
      stored = args;
    },
  });
  assert.equal(result.status, 204);
  assert.deepEqual(stored, hit);
  for (const invalid of [
    { ...hit, page: 'admin' },
    { ...hit, page: 'imovel/xyz?ref=other' },
    { ...hit, brand: 'test' },
  ]) {
    assert.equal((await panelTools(request('visit', invalid), access)).status, 400);
  }
  assert.equal((await panelTools(request('visit', hit, 'https://another.org'), access)).status, 403);
});
test('Music sources support direct audio and provider embeds with manual playback', () => {
  assert.equal(trackSource('https://music.example/track.mp3?a=b')?.kind, 'Áudio');
  assert.match(trackSource('https://youtu.be/12345678901')!.src, /autoplay=0/);
  assert.equal(trackSource('https://open.spotify.com/intl-pt/track/12345678901234567890')?.kind, 'Spotify');
  for (const url of [
    'javascript:bad.mp3',
    'https://example.com/track.html',
    'http://example.com/song.mp3',
    'https://example.com@localhost/audio.wav',
  ])
    assert.equal(trackSource(url), null);
});
test('SoundCloud accepts only public track paths and keeps the player URL on the official host', () => {
  const source = trackSource('https://soundcloud.com/artist/song-name?si=abc&auto_play=true');
  assert.equal(source?.kind, 'SoundCloud');
  const url = new URL(source!.src);
  assert.equal(url.origin, 'https://w.soundcloud.com');
  assert.equal(url.searchParams.get('auto_play'), 'false');
  assert.equal(url.searchParams.get('url'), 'https://soundcloud.com/artist/song-name');
  for (const invalid of [
    'https://soundcloud.com/artist',
    'https://soundcloud.com/artist/sets/abc',
    'https://soundcloud.com/artist/song/s-private',
    'https://soundcloud.com.evil.example/artist/song',
    'https://soundcloud.com/a/b%2Fc',
  ]) {
    assert.equal(trackSource(invalid), null);
  }
});
test('Music edits validate capacity, preserve version and handle concurrent changes', async () => {
  const admin = { ...access, authorized: async () => true };
  const track = { title: ' Faixa ', url: 'https://example.com/song.mp3' };
  const lib = { brand: 'acha', version: 2, enabled: true, tracks: [track] };
  for (const tracks of [[], [{}], Array(31).fill(track)]) {
    assert.equal((await panelTools(request('save', { ...lib, tracks }), admin)).status, 400);
  }
  assert.equal(
    (await panelTools(request('save', lib), { ...admin, data: async () => ({ conflict: true }) })).status,
    409,
  );
  const saved = await (await panelTools(request('save', lib), admin)).json();
  assert.deepEqual(saved.args, { ...lib, tracks: [{ ...track, title: 'Faixa' }] });
  const withArt = {
    ...track,
    artist: ' Aurora ',
    videoUrl: 'https://youtu.be/12345678901',
    cover: 'https://example.com/album.jpg',
  };
  const updated = await (await panelTools(request('save', { ...lib, tracks: [withArt] }), admin)).json();
  assert.deepEqual(updated.args.tracks, [{ ...withArt, artist: 'Aurora', title: 'Faixa' }]);
  for (const invalid of [
    { videoUrl: 'https://example.com/video.mp3' },
    { videoUrl: 'javascript:bad' },
    { cover: 'javascript:alert(1)' },
    { artist: 'x'.repeat(81) },
  ]) {
    assert.equal(
      (await panelTools(request('save', { ...lib, tracks: [{ ...track, ...invalid }] }), admin)).status,
      400,
    );
  }
  assert.equal((await panelTools(request('upload', { type: 'invalid' }), admin)).status, 400);
});
test('Deletion keeps an archived reference, removes media and filters the admin response', async () => {
  const erased = validateProperty(deletedProperty('imovel-id', 5));
  assert.equal(erased.status, 'archived');
  assert.equal(erased.version, 5);
  assert.deepEqual(erased.images, ['/assets/removido.svg']);
  const suspended = { ...erased, id: 'suspended', description: 'Available later' };
  const response = await forwardPublicRequest(
    new Request(origin + '/api/gateway?route=admin/properties'),
    { origin: 'https://catalog.chatgpt.site', token: 'test' },
    async () => Response.json([erased, suspended]),
  );
  assert.deepEqual(await response.json(), [suspended]);
});
