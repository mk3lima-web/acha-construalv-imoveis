import type { Library, Track } from '../src/library.js';
import { trackSource, validCover } from '../src/library.js';
import type { Brand } from '../src/types.js';

type Access = {
  authorized: () => Promise<boolean>;
  data: (action: string, params: object) => Promise<any>;
  upload: (body: any) => Promise<unknown>;
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
function validTrack(entry: Track) {
  return (
    typeof entry?.title === 'string' &&
    entry.title.trim().length > 0 &&
    entry.title.length <= 100 &&
    typeof entry.url === 'string' &&
    entry.url.length <= 1200 &&
    (entry.artist === undefined || (typeof entry.artist === 'string' && entry.artist.length <= 80)) &&
    (entry.cover === undefined || (typeof entry.cover === 'string' && validCover(entry.cover.trim()))) &&
    (entry.videoUrl === undefined ||
      entry.videoUrl === '' ||
      (typeof entry.videoUrl === 'string' &&
        entry.videoUrl.length <= 1200 &&
        trackSource(entry.videoUrl)?.kind === 'YouTube' &&
        trackSource(entry.url)?.kind !== 'YouTube')) &&
    !!trackSource(entry.url)
  );
}
export function validLibrary(data: Library) {
  return (
    Number.isSafeInteger(data?.version) &&
    data.version >= 0 &&
    typeof data.enabled === 'boolean' &&
    Array.isArray(data.tracks) &&
    data.tracks.length <= 30 &&
    (!data.enabled || data.tracks.length > 0) &&
    data.tracks.every(validTrack)
  );
}

export async function panelTools(request: Request, access: Access) {
  const url = new URL(request.url);
  const action = url.searchParams.get('tool') || '';
  const write = ['visit', 'save', 'upload'].includes(action);
  if (!write && !['stats', 'music', 'library'].includes(action))
    return json({ error: 'Rota desconhecida.' }, 404);
  if (request.method !== (write ? 'POST' : 'GET')) return json({ error: 'Método inválido.' }, 405);
  if (
    write &&
    (request.headers.get('origin') !== url.origin ||
      !request.headers.get('content-type')?.startsWith('application/json'))
  )
    return json({ error: 'Origem ou formato inválido.' }, 403);
  try {
    if (!['music', 'visit'].includes(action) && !(await access.authorized()))
      return json({ error: 'Entre no painel para continuar.' }, 401);
    if (action === 'stats') return json(await access.data(action, {}));
    let body: any;
    if (write) {
      const raw = await request.text();
      if (raw.length > (action === 'visit' ? 180 : 125000))
        return json({ error: 'Envio muito grande.' }, 413);
      try {
        body = JSON.parse(raw);
      } catch {
        return json({ error: 'Envio inválido.' }, 400);
      }
    }
    if (action === 'upload') {
      if (body?.type !== 'blob.generate-client-token') return json({ error: 'Envio inválido.' }, 400);
      return json(await access.upload(body));
    }
    const brand: Brand = body?.brand ?? url.searchParams.get('brand');
    if (!['acha', 'construalv'].includes(brand)) return json({ error: 'Marca inválida.' }, 400);
    if (action === 'visit') {
      if (
        typeof body?.page !== 'string' ||
        !/^(inicio|imoveis|favoritos|imovel\/[a-z0-9-]{3,80})$/.test(body.page)
      )
        return json({ error: 'Página inválida.' }, 400);
      await access.data(action, { brand, page: body.page });
      return new Response(null, { status: 204 });
    }
    if (action === 'save') {
      if (!validLibrary(body))
        return json(
          { error: 'Confira os nomes e links das faixas. Inclua ao menos uma antes de ativar.' },
          400,
        );
      const result = await access.data(action, {
        brand,
        enabled: body.enabled,
        version: body.version,
        tracks: body.tracks.map(({ title, url, artist, cover, videoUrl }: Track) => ({
          title: title.trim(),
          url: url.trim(),
          ...(artist?.trim() ? { artist: artist.trim() } : {}),
          ...(videoUrl?.trim() ? { videoUrl: videoUrl.trim() } : {}),
          ...(cover?.trim() ? { cover: cover.trim() } : {}),
        })),
      });
      if (result.conflict)
        return json({ error: 'Esta seleção foi alterada. Recarregue o painel antes de salvar.' }, 409);
      return json(result);
    }
    return json(await access.data(action, { brand }));
  } catch {
    return json(
      {
        error:
          action === 'upload'
            ? 'Não foi possível iniciar o envio do arquivo.'
            : 'Não foi possível consultar o serviço do painel. Tente novamente.',
      },
      503,
    );
  }
}
