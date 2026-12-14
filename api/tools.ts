import { handleUpload } from '@vercel/blob/client';
import { panelTools } from '../server/panel-tools.js';
import { forwardPublicRequest } from '../server/public-bridge.js';

export default {
  fetch(request: Request) {
    return panelTools(request, {
      async authorized() {
        const session = new Request(new URL('/api/gateway?route=admin/session', request.url), {
          headers: request.headers,
        });
        const result = await forwardPublicRequest(session, {
          origin: process.env.SITE_BACKEND_ORIGIN,
          token: process.env.SITE_BACKEND_TOKEN,
        });
        return result.ok && (await result.json()).authorized === true;
      },
      async data(acao, dados) {
        const { PANEL_DATA_KEY: key, PANEL_DATA_PUBLIC: apikey, PANEL_DATA_URL: base } = process.env;
        if (!key || !apikey || !base) throw new Error('Missing data configuration');
        const response = await fetch(base + '/rest/v1/rpc/imoveis_painel', {
          method: 'POST',
          headers: { apikey, 'x-painel-key': key, 'content-type': 'application/json' },
          body: JSON.stringify({ acao, dados }),
          redirect: 'error',
          signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) throw new Error('Panel service unavailable');
        return response.json();
      },
      async upload(body) {
        return handleUpload({
          body,
          request,
          async onBeforeGenerateToken(path) {
            const match = /^(fotos|videos|musica)\/[a-f0-9-]{36}\.([a-z0-9]+)$/.exec(path);
            const formats: Record<string, Record<string, string[]>> = {
              fotos: {
                jpg: ['image/jpeg'],
                jpeg: ['image/jpeg'],
                webp: ['image/webp'],
                png: ['image/png'],
                avif: ['image/avif'],
              },
              videos: { mp4: ['video/mp4'], webm: ['video/webm'] },
              musica: {
                mp3: ['audio/mpeg'],
                m4a: ['audio/mp4', 'audio/x-m4a'],
                wav: ['audio/wav', 'audio/x-wav'],
                ogg: ['audio/ogg'],
                aac: ['audio/aac'],
              },
            };
            const allowed = match && formats[match[1]][match[2]];
            if (!match || !Array.isArray(allowed)) throw new Error('Unsupported format');
            const size = match[1] === 'videos' ? 150 : match[1] === 'musica' ? 25 : 10;
            return {
              allowedContentTypes: allowed,
              maximumSizeInBytes: size * 1024 * 1024,
              addRandomSuffix: true,
              allowOverwrite: false,
              validUntil: Date.now() + 15 * 60000,
            };
          },
        });
      },
    });
  },
};
