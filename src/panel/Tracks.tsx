import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Music2, Pencil, Plus, Save, X } from 'lucide-react';
import { api } from '../api';
import { validCover, trackSource, type Library, type Track } from '../library';
import type { Brand } from '../types';
import { brandNames } from '../panelData';
import { Upload } from './Upload';

export function Tracks({ brand }: { brand: Brand }) {
  const [lib, setLib] = useState<Library>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  const [track, setTrack] = useState<Track>({ title: '', url: '' });
  const [editing, setEditing] = useState<number | null>(null);
  const pending = !!(
    track.url ||
    track.title ||
    track.artist ||
    track.cover ||
    track.videoUrl ||
    editing !== null
  );
  function clear() {
    setEditing(null);
    setTrack({ title: '', url: '' });
    setError('');
  }
  function fetchLibrary() {
    setError('');
    api<Library>('/api/painel/library?brand=' + brand)
      .then(setLib)
      .catch((e) => setError(e.message));
  }
  useEffect(fetchLibrary, [brand]);
  function update(changes: Partial<Library>) {
    if (lib) setLib({ ...lib, ...changes });
    setSaved(false);
    setError('');
  }
  function move(index: number, to: number) {
    const items = lib!.tracks.slice();
    items.splice(to, 0, ...items.splice(index, 1));
    update({ tracks: items });
  }
  function add(item: Track) {
    if (!lib) return;
    if (!item.url.trim() && item.videoUrl && trackSource(item.videoUrl)?.kind === 'YouTube')
      item = { ...item, url: item.videoUrl, videoUrl: undefined };
    if (!trackSource(item.url) || !item.title.trim())
      return setError('Informe o título e um link de áudio, SoundCloud, YouTube ou Spotify válido.');
    if (
      item.videoUrl?.trim() &&
      (trackSource(item.videoUrl)?.kind !== 'YouTube' || trackSource(item.url)?.kind === 'YouTube')
    )
      return setError(
        'Use um link de áudio, SoundCloud ou Spotify para ouvir e um link do YouTube para o clipe.',
      );
    if (!validCover(item.cover?.trim() || '')) return setError('Use uma imagem com endereço HTTPS.');
    update({
      tracks:
        editing === null ? [...lib.tracks, item] : lib.tracks.map((old, i) => (i === editing ? item : old)),
      enabled: lib.tracks.length ? lib.enabled : true,
    });
    clear();
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      const result = await api<Library>('/api/painel/save', {
        method: 'POST',
        body: JSON.stringify({ ...lib, brand }),
      });
      setLib(result);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!lib)
    return (
      <div className="card card-body">
        {error ? (
          <button className="btn" onClick={fetchLibrary}>
            {error} Tentar novamente
          </button>
        ) : (
          'Carregando faixas…'
        )}
      </div>
    );
  return (
    <section className="card">
      <div className="card-header">
        <img className="brand-mini" src={'/marcas/' + brand + '/logo-azul.svg'} alt={brandNames[brand]} />
      </div>
      <div className="card-body">
        <fieldset disabled={busy}>
          <label className="form-check form-switch">
            <input
              type="checkbox"
              className="form-check-input"
              checked={lib.enabled}
              onChange={(e) => update({ enabled: e.target.checked })}
            />
            <span className="form-check-label">Exibir seleção de faixas</span>
          </label>
          <p className="text-secondary">
            O visitante escolhe a faixa e inicia a reprodução. A playlist das configurações continua
            disponível.
          </p>
          <fieldset className="track-rows" disabled={editing !== null}>
            {lib.tracks.map((t, i) => (
              <div key={i} className="song-row">
                {t.cover ? <img src={t.cover} alt="" className="song-admin-art" /> : <Music2 size={16} />}
                <div className="flex-fill text-truncate">
                  <strong>{t.title}</strong>
                  <small className="d-block text-truncate text-secondary">
                    {[t.artist, trackSource(t.url)?.kind].filter(Boolean).join(' · ')}
                  </small>
                </div>
                <button
                  className="mini"
                  aria-label={'Editar ' + t.title}
                  disabled={pending}
                  onClick={(e) => {
                    const area = e.currentTarget.closest('section');
                    setTrack(trackSource(t.url)?.kind === 'YouTube' ? { ...t, videoUrl: t.url, url: '' } : t);
                    setEditing(i);
                    setSaved(false);
                    requestAnimationFrame(() =>
                      area?.querySelector<HTMLInputElement>('.track-add input')?.focus(),
                    );
                  }}
                >
                  <Pencil />
                </button>
                <button
                  className="mini"
                  aria-label={'Subir ' + t.title}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  className="mini"
                  aria-label={'Descer ' + t.title}
                  disabled={i === lib.tracks.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  className="mini"
                  aria-label={'Remover ' + t.title}
                  onClick={() =>
                    update({
                      tracks: lib.tracks.filter((_, n) => n !== i),
                      enabled: lib.enabled && lib.tracks.length > 1,
                    })
                  }
                >
                  <X />
                </button>
              </div>
            ))}
          </fieldset>
          {(editing !== null || lib.tracks.length < 30) && (
            <div className="track-add">
              <strong>{editing === null ? 'Adicionar faixa' : 'Editar faixa ' + (editing + 1)}</strong>
              <label className="form-label">
                Nome da faixa
                <input
                  className="form-control mt-1"
                  value={track.title}
                  maxLength={100}
                  placeholder="Título ou nome do artista"
                  onChange={(e) => setTrack({ ...track, title: e.target.value })}
                />
              </label>
              <label className="form-label">
                Artista (opcional)
                <input
                  className="form-control mt-1"
                  value={track.artist || ''}
                  maxLength={80}
                  placeholder="Nome do artista"
                  onChange={(e) => setTrack({ ...track, artist: e.target.value })}
                />
              </label>
              <label className="form-label">
                Capa (opcional)
                <input
                  className="form-control mt-1"
                  type="url"
                  value={track.cover || ''}
                  maxLength={1200}
                  placeholder="https://…"
                  onChange={(e) => setTrack({ ...track, cover: e.target.value })}
                />
              </label>
              <div className="d-flex gap-2 align-items-center flex-wrap">
                {track.cover && validCover(track.cover) && (
                  <img className="song-admin-art" alt="Capa da faixa" src={track.cover} />
                )}
                <Upload
                  area="fotos"
                  label="Enviar capa"
                  onBusy={setBusy}
                  onFile={(url) => setTrack({ ...track, cover: url })}
                />
                {track.cover && (
                  <button className="btn btn-link" onClick={() => setTrack({ ...track, cover: '' })}>
                    Remover capa
                  </button>
                )}
              </div>
              <small className="text-secondary">
                Sem capa, usamos a miniatura do clipe quando disponível.
              </small>
              <label className="form-label">
                Link de áudio, SoundCloud ou Spotify
                <input
                  type="url"
                  className="form-control mt-1"
                  value={track.url}
                  maxLength={1200}
                  placeholder="https://"
                  onChange={(e) => setTrack({ ...track, url: e.target.value })}
                />
              </label>
              <small className="text-secondary">
                Para tocar a faixa inteira, envie um arquivo autorizado ou cole o link público de uma faixa
                completa do SoundCloud. O Spotify pode limitar a reprodução a uma prévia. O YouTube abre
                apenas o clipe.
              </small>
              <label className="form-label">
                Clipe do YouTube (opcional)
                <input
                  className="form-control mt-1"
                  type="url"
                  maxLength={1200}
                  placeholder="https://youtu.be/…"
                  value={track.videoUrl || ''}
                  onChange={(e) => setTrack({ ...track, videoUrl: e.target.value })}
                />
              </label>
              <div className="d-flex gap-2 flex-wrap">
                <button className="btn" onClick={() => add(track)}>
                  {editing === null ? (
                    <>
                      <Plus size={16} />
                      Adicionar link
                    </>
                  ) : (
                    <>Aplicar alterações</>
                  )}
                </button>
                <Upload
                  area="musica"
                  label="Enviar áudio"
                  onBusy={setBusy}
                  onFile={(url, title) => add({ ...track, title: track.title.trim() || title, url })}
                />
              </div>
              <small className="text-secondary d-block mt-2">
                Até 25 MB por faixa. Envie apenas músicas autorizadas para reprodução pública.
              </small>
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="btn btn-primary w-100 mt-3"
            disabled={busy || pending || (lib.enabled && !lib.tracks.length)}
            onClick={save}
          >
            <Save size={16} />
            {saved ? 'Seleção salva' : 'Salvar seleção'} · {lib.tracks.length}/30
          </button>
          {pending && (
            <small>
              {editing === null ? 'Adicione a faixa ou' : 'Aplique as alterações ou'}{' '}
              <button className="btn btn-link px-1" onClick={clear}>
                {editing === null ? 'limpe os campos' : 'cancele a edição'}
              </button>{' '}
              antes de salvar.
            </small>
          )}
        </fieldset>
      </div>
    </section>
  );
}
