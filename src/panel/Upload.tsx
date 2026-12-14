import { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { upload } from '@vercel/blob/client';

const formats = {
  fotos: '.jpg,.jpeg,.png,.webp,.avif',
  videos: '.mp4,.webm',
  musica: '.mp3,.wav,.ogg,.m4a,.aac',
};
export function Upload({
  area,
  label,
  onFile,
  onBusy,
}: {
  area: keyof typeof formats;
  label: string;
  onFile: (url: string, name: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState('');
  async function send(file: File) {
    const ext = file.name.split('.').pop()!.toLowerCase();
    const max = { fotos: 10, videos: 150, musica: 25 }[area];
    setError('');
    if (!formats[area].split(',').includes('.' + ext) || !file.size || file.size > max * 1024 * 1024)
      return setError('Confira o formato e o tamanho máximo de ' + max + ' MB.');
    onBusy(true);
    setProgress(0);
    try {
      const result = await upload(area + '/' + crypto.randomUUID() + '.' + ext, file, {
        access: 'public',
        handleUploadUrl: '/api/painel/upload',
        multipart: file.size > 5 * 1024 * 1024,
        onUploadProgress: (event) => setProgress(Math.round(event.percentage)),
      });
      onFile(result.url, file.name.replace(/\.[^.]*$/, '').slice(0, 100));
    } catch {
      setError('Falha no envio. Confira sua sessão, o tamanho e o formato ou use um link HTTPS.');
    } finally {
      setProgress(null);
      onBusy(false);
    }
  }
  return (
    <div>
      <label className="btn btn-outline-primary upload-file">
        <UploadCloud size={16} />
        {progress === null ? label : progress + '%'}
        <input
          type="file"
          accept={formats[area]}
          disabled={progress !== null}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void send(file);
          }}
        />
      </label>
      {error && (
        <div role="alert" className="form-error">
          {error}
        </div>
      )}
    </div>
  );
}
