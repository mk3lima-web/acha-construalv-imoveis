// React adaptation of Tabler's layout-vertical, dashboard-crm and sign-in-cover.
// Copyright (c) 2018-2026 The Tabler Authors. See public/assets/licenses/tabler-MIT.txt.
import { BrandMark } from './components/BrandMark';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Image,
  Inbox,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Music2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings,
  X,
  Menu,
  Building2,
  Search,
  Pause,
  Play,
  Trash2,
  KeyRound,
  Copy,
  ArrowUp,
  ArrowDown,
  CalendarDays,
} from 'lucide-react';
import { rentalCity } from './rentals';
import { validMedia } from './listing';
import { api, amountToCents, money } from './api';
import type { Brand, BrandSettings, Lead, Property, Session } from './types';
import type { PageViews } from './library';
import { blankProperty, brands, brandNames, deletedProperty, isDeleted, leadInterest, statusLabel } from './panelData';
import { Modal } from './components/Modal';
import { AdminLogin, isRecoveryPage } from './components/AdminLogin';
import { ListingRouting, type Rules } from './panel/ListingRouting';
import { Overview } from './panel/Overview';
import { Tracks } from './panel/Tracks';
import { Upload } from './panel/Upload';
import '@tabler/core/dist/css/tabler.min.css';
import './admin.css';

const tabs = [
  { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
  { id: 'properties', label: 'Imóveis', icon: Building2 },
  { id: 'leads', label: 'Contatos e visitas', icon: Inbox },
  { id: 'tracks', label: 'Música', icon: Music2 },
  { id: 'settings', label: 'Configurações', icon: Settings },
] as const;
type Tab = (typeof tabs)[number]['id'];
const normalized = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export default function Admin() {
  const [session, setSession] = useState<Session | null>(null),
    [sessionError, setSessionError] = useState('');
  const [properties, setProperties] = useState<Property[]>([]),
    [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<PageViews[] | null>(null),
    [settings, setSettings] = useState<BrandSettings[]>([]),
    [crm, setCrm] = useState({ acha: false, construalv: false });
  const [tab, setTab] = useState<Tab>('overview'),
    [drawer, setDrawer] = useState(false);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Property | null>(null),
    [security, setSecurity] = useState(false);
  const [action, setAction] = useState<{ p: Property; kind: 'delete' | 'pause' | 'publish' } | null>(null);
  const [confirmation, setConfirmation] = useState(''),
    [busyId, setBusyId] = useState(''),
    [problem, setProblem] = useState('');
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [site, setSite] = useState('');
  async function load() {
    setLoading(true);
    setError('');
    try {
      const [p, l, s, views] = await Promise.all([
        api<Property[]>('/api/admin/properties'),
        api<Lead[]>('/api/admin/leads'),
        api<{ brands: BrandSettings[]; crm: typeof crm }>('/api/admin/settings'),
        api<PageViews[]>('/api/painel/stats').catch(() => null),
      ]);
      setProperties(p.filter((item) => !isDeleted(item)));
      setLeads(l);
      setSettings(s.brands);
      setCrm(s.crm);
      setStats(views);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  function loadSession() {
    if (isRecoveryPage() || new URLSearchParams(window.location.hash.slice(1)).has('recuperar')) {
      setSession({ authenticated: false, authorized: false, canClaim: false, name: '', email: '' });
      return;
    }
    setSessionError('');
    api<Session>('/api/admin/session')
      .then(setSession)
      .catch((e) => setSessionError(e.message));
  }
  useEffect(loadSession, []);
  useEffect(() => {
    if (session?.authorized) void load();
  }, [session?.authorized]);
  async function logout() {
    try {
      await api('/api/auth/sign-out', { method: 'POST', body: '{}' });
      window.location.replace('/admin');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function retry(id: string) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await api('/api/admin/leads/' + id + '/send', { method: 'POST', body: '{}' });
      await load();
      setNotice('Entrega ao Deskcomm confirmada.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId('');
    }
  }
  async function save(p: Property, rules?: Rules) {
    const fresh = !p.version;
    const result = await api<Property>('/api/admin/properties' + (fresh ? '' : '/' + p.id), {
      method: fresh ? 'POST' : 'PUT',
      body: JSON.stringify({ ...p, rules }),
    });
    setProperties((old) => [result, ...old.filter((i) => i.id !== result.id)].filter((i) => !isDeleted(i)));
    setEditing(null);
    setError('');
    setNotice(isDeleted(result) ? 'Anúncio excluído.' : result.title + ' · ' + statusLabel[result.status]);
  }
  async function changeStatus() {
    if (!action) return;
    const { p, kind } = action;
    if (kind === 'delete' && confirmation !== p.id) return;
    setBusyId(p.id);
    setProblem('');
    try {
      await save(
        kind === 'delete'
          ? deletedProperty(p.id, p.version)
          : { ...p, status: kind === 'pause' ? 'archived' : 'published' },
      );
      setAction(null);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusyId('');
    }
  }
  function go(next: Tab) {
    setTab(next);
    setDrawer(false);
    setNotice('');
    setSearch('');
    setFilter('');
    setSite('');
    window.scrollTo(0, 0);
  }
  if (!session && !sessionError)
    return (
      <div role="status" className="p-4">
        Verificando acesso…
      </div>
    );
  if (!session?.authorized)
    return (
      <AdminLogin
        onSuccess={(reset) => {
          if (reset) setNotice('Senha salva. No próximo acesso, use seu e-mail e senha ou entre com o Google.');
          loadSession();
        }}
        connectionError={sessionError}
      />
    );
  const visible = properties.filter(
    (p) =>
      (!site || p.brands.includes(site as Brand)) &&
      (!filter || filter === p.status) &&
      normalized([p.id, p.title, p.city, p.neighborhood].join(' ')).includes(normalized(search)),
  );
  const contacts = leads
    .map((l) => ({ l, data: JSON.parse(l.payload) }))
    .filter(
      ({ l, data }) =>
        (!site || site === l.brand) &&
        (!filter || filter === l.status || filter === leadInterest(l.brand, data.tipo_interesse)) &&
        normalized([data.name, data.phone, data.imovel_titulo, data.mensagem].join(' ')).includes(
          normalized(search),
        ),
    );
  const title = tabs.find((t) => t.id === tab)!.label;
  const pending = leads.filter((l) => l.status !== 'sent').length;
  const filters = (
    <div className="card-header search-tools">
      <div className="input-icon flex-fill">
        <span className="input-icon-addon">
          <Search size={18} />
        </span>
        <input
          type="search"
          className="form-control"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            tab === 'properties' ? 'Buscar imóvel, cidade ou referência' : 'Buscar nome, telefone ou imóvel'
          }
        />
      </div>
      <select
        className="form-select w-auto"
        aria-label="Filtrar por site"
        value={site}
        onChange={(e) => setSite(e.target.value)}
      >
        <option value="">Ambos os sites</option>
        {brands.map((b) => (
          <option key={b} value={b}>
            {brandNames[b]}
          </option>
        ))}
      </select>
      <select
        className="form-select w-auto"
        aria-label="Filtrar por situação"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">{tab === 'leads' ? 'Todos os interesses e status' : 'Todos os status'}</option>
        {Object.entries(
          tab === 'properties'
            ? statusLabel
            : {
                Compra: 'Compra',
                Venda: 'Venda',
                Locação: 'Locação',
                Agendamento: 'Agendamento de visita',
                sent: 'Enviados',
                pending: 'Aguardando',
                sending: 'Enviando',
                error: 'Falha no envio',
              },
        ).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <div className="page dashboard">
      <aside className="navbar navbar-vertical navbar-expand-lg" data-bs-theme="dark">
        <div className="container-fluid">
          <div className="navbar-brand">
            <span className="brand-tile">
              <Building2 size={23} />
            </span>
            <span>
              Imóveis<small>Central de gestão</small>
            </span>
          </div>
          <button
            className="navbar-toggler"
            aria-label="Menu do painel"
            aria-expanded={drawer}
            onClick={() => setDrawer(!drawer)}
          >
            {drawer ? <X /> : <Menu />}
          </button>
          <nav className={'collapse navbar-collapse ' + (drawer ? 'show' : '')} aria-label="Menu principal">
            <ul className="navbar-nav">
              {tabs.map((t) => (
                <li key={t.id} className={'nav-item ' + (tab === t.id ? 'active' : '')}>
                  <button
                    className="nav-link"
                    aria-current={tab === t.id ? 'page' : undefined}
                    onClick={() => go(t.id)}
                  >
                    <t.icon size={19} />
                    {t.label}
                    {t.id === 'leads' && !!pending && (
                      <span className="badge bg-orange text-white ms-auto">{pending}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="nav-sites">
              <small>Sites publicados</small>
              {brands.map((b) => (
                <a key={b} href={b === 'acha' ? '/' : '/construalv'} target="_blank" rel="noreferrer">
                  <BrandMark brand={b} symbol />
                  <ExternalLink size={15} />
                </a>
              ))}
            </div>
            <div className="navbar-side user-actions">
              <span>{session.name || session.email}</span>
              <button
                onClick={() => {
                  setSecurity(true);
                  setDrawer(false);
                }}
              >
                <KeyRound size={16} />
                Alterar senha
              </button>
              <button onClick={logout}>
                <LogOut size={16} />
                Sair do painel
              </button>
            </div>
          </nav>
        </div>
      </aside>
      <div className="page-wrapper">
        <main className="container-xl panel-container">
          <div className="page-header">
            <div className="row g-2 align-items-center">
              <div className="col">
                <div className="page-pretitle">Vendas e locações</div>
                <h1 className="page-title">{title}</h1>
              </div>
              <div className="col-auto d-flex gap-2">
                <button
                  title="Atualizar dados"
                  aria-label="Atualizar dados"
                  className="btn btn-icon"
                  disabled={loading}
                  onClick={load}
                >
                  <RefreshCw className={loading ? 'spin' : ''} size={17} />
                </button>
                {(tab === 'overview' || tab === 'properties') && (
                  <button className="btn btn-primary" onClick={() => setEditing(blankProperty())}>
                    <Plus size={17} />
                    Novo imóvel
                  </button>
                )}
              </div>
            </div>
          </div>
          {error && (
            <div role="alert" className="alert alert-danger">
              {error}
            </div>
          )}
          {notice && (
            <div className="alert alert-success" role="status">
              {notice}
              <button aria-label="Dispensar" className="btn-close" onClick={() => setNotice('')} />
            </div>
          )}
          {loading && !settings.length ? (
            <div className="card card-body">Carregando o painel…</div>
          ) : (
            <>
              {tab === 'overview' && (
                <Overview
                  properties={properties}
                  stats={stats}
                  leads={leads}
                  edit={setEditing}
                  showLeads={() => go('leads')}
                />
              )}
              {tab === 'properties' && (
                <section className="card">
                  {filters}
                  {!visible.length && <div className="empty">Nenhum imóvel encontrado.</div>}
                  {visible.map((p) => (
                    <article key={p.id} className="listing-row">
                      <button className="media-link" onClick={() => setEditing(p)}>
                        <img src={p.images[0]} alt="" />
                        <span>
                          {p.title}
                          <small>
                            {[p.city, p.state].filter(Boolean).join(' / ') || 'Cidade a confirmar'} · {p.id}
                          </small>
                          {p.brands.includes('construalv') && !rentalCity(p) && (
                            <small className="text-warning-emphasis">Locação em triagem · Confira cidade e UF</small>
                          )}
                        </span>
                      </button>
                      <div className="listing-details">
                        <strong>
                          {p.priceVisibility === 'show' && p.priceCents
                            ? money(p.priceCents) + (p.brands.includes('acha') ? '' : '/mês')
                            : 'Sob consulta'}
                        </strong>
                        <small>{p.brands.map((b) => brandNames[b]).join(' · ')}</small>
                      </div>
                      <span className={'pill ' + p.status}>{statusLabel[p.status]}</span>
                      <div className="actions">
                        <button
                          className="mini"
                          title="Editar imóvel"
                          aria-label={'Editar ' + p.title}
                          onClick={() => setEditing(p)}
                        >
                          <Pencil />
                        </button>
                        <button
                          className="mini"
                          title="Duplicar como rascunho"
                          aria-label={'Duplicar ' + p.title}
                          onClick={() =>
                            setEditing({
                              ...p,
                              id: '',
                              version: 0,
                              status: 'draft',
                              title: (p.title + ' (cópia)').slice(0, 120),
                            })
                          }
                        >
                          <Copy />
                        </button>
                        <button
                          className="mini"
                          title={p.status === 'published' ? 'Suspender anúncio' : 'Publicar anúncio'}
                          aria-label={(p.status === 'published' ? 'Suspender ' : 'Publicar ') + p.title}
                          onClick={() => {
                            setProblem('');
                            setAction({ p, kind: p.status === 'published' ? 'pause' : 'publish' });
                          }}
                        >
                          {p.status === 'published' ? <Pause /> : <Play />}
                        </button>
                        <button
                          className="mini text-danger"
                          title="Excluir anúncio"
                          aria-label={'Excluir ' + p.title}
                          onClick={() => {
                            setConfirmation('');
                            setProblem('');
                            setAction({ p, kind: 'delete' });
                          }}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
              {tab === 'leads' && (
                <section className="card">
                  {filters}
                  {!contacts.length && <div className="empty">Nenhum contato encontrado.</div>}
                  {contacts.map(({ l, data }) => (
                    <article key={l.id} className="lead-row">
                      <div className="d-flex gap-2 justify-content-between flex-wrap">
                        <div>
                          <small>
                            {brandNames[l.brand]} · {new Date(l.created_at).toLocaleString('pt-BR')}
                          </small>
                          <h3>{data.name}</h3>
                        </div>
                        <span
                          className={
                            'pill ' +
                            (l.status === 'sent' ? 'published' : l.status === 'error' ? 'archived' : 'draft')
                          }
                        >
                          {l.status === 'sent'
                            ? 'Enviado ao Deskcomm'
                            : l.status === 'error'
                              ? 'Falha no envio'
                              : l.status === 'sending'
                                ? 'Em envio'
                                : 'Aguardando envio'}
                        </span>
                      </div>
                      <strong>
                        {data.tipo_interesse === 'visita' && <CalendarDays size={16} aria-hidden />}{' '}
                        {leadInterest(l.brand, data.tipo_interesse)}{' '}
                        · {data.imovel_titulo || 'Contato geral'}
                      </strong>
                      {l.routing && <p className="mt-2 mb-0">
                        {l.routing.owner ? 'Na entrada · ' + l.routing.owner : 'Sem responsável identificado na entrada'} · {l.routing.reason}
                        {!l.routing.alert && ' · Sem aviso vinculado'}
                        {l.routing.alert && ' · Central ' + ({ open: 'com aviso aberto', ack: 'com aviso reconhecido', resolved: 'com aviso resolvido' }[l.routing.alert] || l.routing.alert)}
                      </p>}
                      <p className="text-secondary mt-2">{data.mensagem}</p>
                      <div className="d-flex gap-3 align-items-center flex-wrap">
                        <a
                          href={'https://wa.me/' + data.phone.replace(/\D/g, '')}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {data.phone} <ArrowUpRight size={14} />
                        </a>
                        {data.email && <a href={'mailto:' + data.email}>{data.email}</a>}
                        {l.status !== 'sent' && (
                          <button
                            className="btn btn-sm"
                            disabled={!crm[l.brand] || l.status === 'sending' || !!busyId}
                            onClick={() => retry(l.id)}
                          >
                            {busyId === l.id ? 'Enviando…' : 'Enviar ao CRM'}
                          </button>
                        )}
                      </div>
                      {l.error && <p className="form-error">{l.error}</p>}
                    </article>
                  ))}
                </section>
              )}
              {tab === 'tracks' && (
                <div className="two-panels">
                  {brands.map((b) => (
                    <Tracks key={b} brand={b} />
                  ))}
                </div>
              )}
              {tab === 'settings' && (
                <div className="two-panels">
                  {settings.map((s) => (
                    <SettingsForm
                      key={s.brand}
                      value={s}
                      crmReady={crm[s.brand]}
                      onSave={async (next) => {
                        const updated = await api<BrandSettings>('/api/admin/settings/' + s.brand, {
                          method: 'PUT',
                          body: JSON.stringify(next),
                        });
                        setSettings((old) => old.map((item) => (item.brand === s.brand ? updated : item)));
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {security && <PasswordSettings onClose={() => setSecurity(false)} />}
      {editing && <PropertyEditor property={editing} onClose={() => setEditing(null)} onSave={save} />}
      {action && (
        <Modal
          open
          onClose={() => {
            if (!busyId) setAction(null);
          }}
          title={
            action.kind === 'delete'
              ? 'Excluir anúncio?'
              : action.kind === 'pause'
                ? 'Suspender anúncio?'
                : 'Publicar anúncio?'
          }
          description={action.p.title}
        >
          {action.kind === 'delete' ? (
            <>
              <p>
                O anúncio e os dados dele serão removidos dos sites e do painel. A referência permanece
                reservada para o histórico dos contatos. Os arquivos enviados permanecem no armazenamento.
                Esta ação é irreversível.
              </p>
              <label>
                Digite <b>{action.p.id}</b> para confirmar
                <input
                  className="form-control mt-2"
                  autoComplete="off"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
            </>
          ) : (
            <p>
              {action.kind === 'pause'
                ? 'O imóvel sairá dos sites. Você poderá republicá-lo depois.'
                : 'O anúncio ficará visível em ' +
                  action.p.brands.map((b) => brandNames[b]).join(' e ') +
                  '.'}
            </p>
          )}
          {problem && (
            <p role="alert" className="form-error">
              {problem}
            </p>
          )}
          <div className="d-flex gap-2 mt-4">
            <button className="btn" disabled={!!busyId} onClick={() => setAction(null)}>
              Cancelar
            </button>
            <button
              className={'btn ' + (action.kind === 'delete' ? 'btn-danger' : 'btn-primary')}
              disabled={!!busyId || (action.kind === 'delete' && confirmation !== action.p.id)}
              onClick={changeStatus}
            >
              {action.kind === 'delete'
                ? 'Excluir definitivamente'
                : action.kind === 'pause'
                  ? 'Suspender'
                  : 'Publicar'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PropertyEditor({
  property,
  onClose,
  onSave,
}: {
  property: Property;
  onClose: () => void;
  onSave: (p: Property, rules?: Rules) => Promise<void>;
}) {
  const [p, setP] = useState<Property>(property);
  const [rules, setRules] = useState<Rules>();
  const [uploading, setUploading] = useState(false);
  const [photo, setPhoto] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const rentOnly = p.brands.includes('construalv') && !p.brands.includes('acha');
  function toggleBrand(b: Brand, checked: boolean) {
    const brands = checked ? [...p.brands, b] : p.brands.filter((x) => x !== b);
    const reset = rentOnly !== (brands.includes('construalv') && !brands.includes('acha'));
    if (reset) setPrice('');
    setP({ ...p, brands, ...(reset ? { priceCents: null, priceVisibility: 'on_request' as const } : {}) });
  }
  const [price, setPrice] = useState(
    property?.priceCents
      ? (property.priceCents / 100).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '',
  );
  const [images, setImages] = useState(p.images),
    [features, setFeatures] = useState(p.features.join('\n'));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const change = (key: keyof Property, value: any) => setP((current) => ({ ...current, [key]: value }));
  function addPhoto(url: string) {
    if (!validMedia(url)) {
      setError('Confira o link da foto. Use um endereço HTTPS completo ou um arquivo em /assets/.');
      return;
    }
    setError('');
    if (selected !== null) setImages((old) => old.map((item, i) => (i === selected ? url : item)));
    else setImages((old) => [...old, url]);
    setPhoto('');
    setSelected(null);
  }
  function movePhoto(index: number, target: number) {
    const next = [...images];
    next.splice(target, 0, ...next.splice(index, 1));
    setImages(next);
    setSelected(null);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!images.length) throw new Error('Adicione pelo menos uma foto.');
      const badPhoto = images.findIndex(url => !validMedia(url));
      if (badPhoto !== -1) throw new Error(`Confira o link da foto ${badPhoto + 1}. Use um endereço HTTPS completo ou um arquivo em /assets/.`);
      if (photo) throw new Error('Adicione o link de foto ou limpe o campo.');
      const cents = p.priceVisibility === 'show' ? amountToCents(price) : p.priceCents;
      await onSave({
        ...p,
        priceCents: cents,
        features: features
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        images,
      }, rules && Object.fromEntries(p.brands.map(b => [b, rules[b]])));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      onClose={() => {
        if (!busy && !uploading) onClose();
      }}
      title={property.version ? 'Editar imóvel' : 'Novo imóvel'}
      description="Atualize os dados do anúncio e escolha onde publicar."
      className="editor-modal"
    >
      <form onSubmit={submit} className="editor-form">
        <div className="editor-price">
          <div>
            <span className="eyebrow">Preço e publicação</span>
            <h3>Você define as condições.</h3>
            {p.brands.includes('construalv') && (
              <p>
                {rentOnly
                  ? 'Informe o aluguel mensal. Sem equipe específica, a locação segue a cidade e a UF.'
                  : 'Nos dois sites, o preço de venda aparece apenas no Acha. Para informar um aluguel mensal, use um anúncio exclusivo da Construalv. Preencha cidade e UF para o atendimento local.'}
              </p>
            )}
          </div>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={p.priceVisibility === 'on_request'}
              onChange={(e) => change('priceVisibility', e.target.checked ? 'on_request' : 'show')}
            />
            Exibir “Sob consulta”
          </label>
          <div className="form-grid">
            <label>
              {rentOnly ? 'Aluguel mensal (R$)' : 'Preço de venda (R$)'}
              <input
                inputMode="decimal"
                placeholder={rentOnly ? '2.500,00' : '850.000,00'}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={p.priceVisibility === 'on_request'}
                required={p.priceVisibility === 'show'}
              />
            </label>
            <label>
              Publicação
              <select value={p.status} onChange={(e) => change('status', e.target.value)}>
                <option value="draft">Rascunho</option>
                <option value="published">Publicado</option>
                <option value="archived">Suspenso</option>
              </select>
            </label>
          </div>
          <fieldset className="brands-field">
            <legend>Exibir nos sites</legend>
            {(['acha', 'construalv'] as Brand[]).map((b) => (
              <label key={b} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={p.brands.includes(b)}
                  onChange={(e) => toggleBrand(b, e.target.checked)}
                />
                {b === 'acha' ? 'Acha Seu Imóvel' : 'Construalv'}
              </label>
            ))}
          </fieldset>
        </div>
        <ListingRouting id={property.id} property={p} rules={rules} onChange={setRules} />
        <fieldset>
          <legend>O imóvel</legend>
          <div className="form-grid">
            <label>
              Nome do anúncio
              <input
                required
                value={p.title}
                maxLength={120}
                onChange={(e) => change('title', e.target.value)}
              />
            </label>
            <label>
              Referência
              <input
                required
                disabled={!!property.version}
                value={p.id}
                pattern="[a-z0-9-]{3,80}"
                placeholder="casa-jardim-das-roseiras"
                onChange={(e) => change('id', e.target.value)}
              />
            </label>
          </div>
          <label>
            Uma frase sobre o imóvel
            <input value={p.subtitle} maxLength={160} onChange={(e) => change('subtitle', e.target.value)} />
          </label>
          <label>
            Descrição
            <textarea
              rows={4}
              required
              value={p.description}
              onChange={(e) => change('description', e.target.value)}
              maxLength={5000}
            />
          </label>
          <div className="form-grid three">
            <label>
              Tipo
              <select value={p.type} onChange={(e) => change('type', e.target.value)}>
                <option value="casa">Casa</option>
                <option value="apartamento">Apartamento</option>
              </select>
            </label>
            <label>
              Cidade
              <input value={p.city} onChange={(e) => change('city', e.target.value)} />
            </label>
            <label>
              UF
              <input
                value={p.state}
                maxLength={2}
                onChange={(e) => change('state', e.target.value.toUpperCase())}
              />
            </label>
          </div>
          {p.brands.includes('construalv') && !rentalCity(p) && (
            <p className="alert alert-warning" role="status">
              Informe a cidade e a UF para encaminhar os contatos de locação à equipe local. Sem esses dados, o Deskcomm envia as consultas para a triagem.
            </p>
          )}
          <div className="form-grid">
            <label>
              Bairro
              <input value={p.neighborhood} onChange={(e) => change('neighborhood', e.target.value)} />
            </label>
            <label>
              Endereço
              <input value={p.address} onChange={(e) => change('address', e.target.value)} />
            </label>
          </div>
          <div className="form-grid three">
            {(
              [
                { key: 'bedrooms', label: 'Dormitórios' },
                { key: 'suites', label: 'Suítes' },
                { key: 'parking', label: 'Vagas' },
                { key: 'area', label: 'Área privativa (m²)' },
                { key: 'totalArea', label: 'Área total (m²)' },
              ] as const
            ).map((f) => (
              <label key={f.key}>
                {f.label}
                <input
                  type="number"
                  min="0"
                  step={f.key.includes('rea') ? '0.01' : '1'}
                  value={p[f.key] ?? ''}
                  onChange={(e) =>
                    change(
                      f.key,
                      e.target.value === '' && ['parking', 'totalArea'].includes(f.key)
                        ? null
                        : Number(e.target.value),
                    )
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Características, uma por linha
            <textarea
              rows={3}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              placeholder={'Jardim\nPiscina\nHome office'}
            />
          </label>
        </fieldset>
        <fieldset>
          <legend>
            <Image size={17} />
            Fotos e vídeo
          </legend>
          <fieldset disabled={uploading || busy} className="media-editor">
            <div className="photo-grid">
              {images.map((url, i) => (
                <div key={i} className={'photo-item ' + (selected === i ? 'selected' : '')}>
                  <img src={url} alt={'Foto ' + (i + 1)} />
                  <div className="actions">
                    <button
                      type="button"
                      className="mini"
                      disabled={!i}
                      title="Mover para cima"
                      aria-label={'Adiantar foto ' + (i + 1)}
                      onClick={() => movePhoto(i, i - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      className="mini"
                      disabled={i === images.length - 1}
                      title="Mover para baixo"
                      aria-label={'Adiar foto ' + (i + 1)}
                      onClick={() => movePhoto(i, i + 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      type="button"
                      className="mini"
                      title="Substituir"
                      aria-label={'Trocar foto ' + (i + 1)}
                      onClick={() => {
                        setSelected(i);
                        setPhoto('');
                      }}
                    >
                      <Pencil />
                    </button>
                    <button
                      type="button"
                      className="mini text-danger"
                      title="Remover"
                      aria-label={'Remover foto ' + (i + 1)}
                      onClick={() => {
                        setImages(images.filter((_, n) => n !== i));
                        setSelected(null);
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  <small>{i === 0 ? 'Capa' : 'Foto ' + (i + 1)}</small>
                </div>
              ))}
            </div>
            {selected !== null && (
              <div>
                Substituir foto {selected + 1}{' '}
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setPhoto('');
                  }}
                >
                  Cancelar troca
                </button>
              </div>
            )}
            {(selected !== null || images.length < 30) && (
              <>
                <div className="photo-url">
                  <input
                    aria-label="Link da foto"
                    placeholder="https://… ou /assets/…"
                    value={photo}
                    onChange={(e) => setPhoto(e.target.value)}
                  />
                  <button
                    className="btn"
                    type="button"
                    disabled={!photo.trim()}
                    onClick={() => addPhoto(photo.trim())}
                  >
                    {selected !== null ? 'Trocar' : 'Adicionar'} por link
                  </button>
                </div>
                <Upload
                  area="fotos"
                  label={selected !== null ? 'Enviar substituta' : 'Enviar foto'}
                  onBusy={setUploading}
                  onFile={addPhoto}
                />
              </>
            )}
            <small>
              Até 30 fotos de 10 MB cada. A primeira é a capa. Arquivos enviados ficam em endereço público,
              mesmo antes de salvar.
            </small>
            <label>
              Vídeo do imóvel
              <input
                value={p.video}
                onChange={(e) => change('video', e.target.value)}
                placeholder="Link HTTPS ou /assets/…"
              />
            </label>
            <Upload
              area="videos"
              label="Enviar vídeo"
              onBusy={setUploading}
              onFile={(url) => change('video', url)}
            />
            <small>MP4 ou WebM de até 150 MB.</small>
            <label>
              Capa do vídeo (opcional)
              <input
                value={p.videoPoster || ''}
                onChange={(e) => change('videoPoster', e.target.value)}
                placeholder="Link HTTPS ou /assets/…"
              />
            </label>
            <Upload
              area="fotos"
              label="Enviar capa do vídeo"
              onBusy={setUploading}
              onFile={(url) => change('videoPoster', url)}
            />
          </fieldset>
        </fieldset>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="editor-actions">
          <button className="button secondary" type="button" disabled={busy || uploading} onClick={onClose}>
            Cancelar
          </button>
          <button className="button primary" disabled={busy || uploading}>
            {busy ? <LoaderCircle className="spin" size={18} /> : <Save size={18} />}
            {busy ? 'Salvando…' : 'Salvar imóvel'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function SettingsForm({
  value,
  crmReady,
  onSave,
}: {
  value: BrandSettings;
  crmReady: boolean;
  onSave: (s: BrandSettings) => Promise<void>;
}) {
  const [s, setS] = useState(value),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  useEffect(() => setS(value), [value]);
  const set = (key: keyof BrandSettings, v: any) => {
    setS((c) => ({ ...c, [key]: v }));
    setSaved(false);
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(s);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="card card-body settings-card" onSubmit={submit}>
      <div className="settings-card-heading">
        <BrandMark brand={s.brand} symbol decorative className="brand-mini" />
        <div>
          <h2>{s.brand === 'acha' ? 'Acha Seu Imóvel' : 'Construalv'}</h2>
          <a href={s.brand === 'acha' ? '/' : '/construalv'} target="_blank" rel="noreferrer">
            Abrir site <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
      <label>
        WhatsApp comercial
        <input
          value={s.whatsapp}
          onChange={(e) => set('whatsapp', e.target.value)}
          placeholder="+55 51 99999-9999"
          type="tel"
        />
      </label>
      <p className="field-help">
        {s.brand === 'acha'
          ? 'O número é usado no botão de atendimento do anúncio.'
          : 'As consultas de locação seguem para o Deskcomm por cidade.'}
      </p>
      <div className="settings-section">
        <h3>
          <Music2 size={18} />
          Playlist externa
        </h3>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={s.musicEnabled}
            onChange={(e) => set('musicEnabled', e.target.checked)}
          />
          Habilitar player musical
        </label>
        <label>
          Provedor
          <select value={s.musicProvider} onChange={(e) => set('musicProvider', e.target.value)}>
            <option value="spotify">Spotify</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>
        <label>
          Link da playlist
          <input
            value={s.playlistUrl}
            onChange={(e) => set('playlistUrl', e.target.value)}
            placeholder={
              s.musicProvider === 'spotify'
                ? 'https://open.spotify.com/playlist/…'
                : 'https://www.youtube.com/playlist?list=…'
            }
            type="url"
          />
        </label>
        <label>
          Título da seleção
          <input
            value={s.musicTitle}
            onChange={(e) => set('musicTitle', e.target.value)}
            maxLength={100}
            placeholder="Mozart e outras boas companhias"
          />
        </label>
        <p className="field-help">
          O visitante decide quando ouvir. A música é interrompida ao assistir a um vídeo do imóvel.
        </p>
      </div>
      <div className="integration-state">
        <span className={`status ${crmReady ? 'published' : 'draft'}`}>
          {crmReady ? 'CRM configurado' : 'CRM aguardando instalação'}
        </span>
        <p>
          {crmReady
            ? 'A captação usa a fonte configurada para esta marca.'
            : 'As solicitações ficam salvas no painel enquanto a instalação do DeskcommCRM é concluída.'}
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full-width" disabled={busy}>
        {busy ? (
          <LoaderCircle className="spin" size={16} />
        ) : saved ? (
          <Check size={16} />
        ) : (
          <Save size={16} />
        )}
        {busy ? 'Salvando…' : saved ? 'Configurações salvas' : 'Salvar configurações'}
      </button>
    </form>
  );
}

function PasswordSettings({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState(''),
    [newPassword, setNewPassword] = useState(''),
    [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmation) {
      setError('As novas senhas precisam ser iguais.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setSaved(true);
    } catch {
      setError('Não foi possível alterar a senha. Confira sua senha atual e tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Sua senha, seu acesso"
      description="Escolha uma senha exclusiva. Ao salvar, as outras sessões serão encerradas."
    >
      <form onSubmit={submit} className="panel-password-form">
        {saved ? (
          <p role="status">Senha atualizada. Use a nova senha no próximo acesso.</p>
        ) : (
          <>
            <a href="/admin/recuperar">Criar ou redefinir senha sem a senha atual</a>
            <label>
              Senha atual
              <input
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
            <label>
              Nova senha
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label>
              Repita a nova senha
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </label>
            <small>Pelo menos 12 caracteres.</small>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary" disabled={busy}>
              {busy ? 'Salvando…' : 'Atualizar senha'}
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}
