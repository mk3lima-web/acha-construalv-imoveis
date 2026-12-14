// Adapted from Tabler's dashboard-crm and CrmStats (MIT).
import { useState } from 'react';
import { Building2, CalendarDays, Eye, Users, type LucideIcon } from 'lucide-react';
import type { Brand, Lead, Property } from '../types';
import { dateKey, brandNames, brands } from '../panelData';
import type { PageViews } from '../library';

function Metric({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string;
  value: number | null;
  icon: LucideIcon;
  color: string;
}) {
  return (
    <div className="col-6 col-xl-3">
      <div className="card card-sm h-100">
        <div className="card-body">
          <div className="row align-items-center g-3">
            <div className="col-auto">
              <span className={'avatar avatar-square bg-' + color + '-lt'}>
                <Icon size={21} />
              </span>
            </div>
            <div className="col">
              <div className="text-secondary">{title}</div>
              <strong className="metric">{value === null ? '—' : value.toLocaleString('pt-BR')}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export function Overview({
  properties,
  leads,
  stats,
  edit,
  showLeads,
}: {
  properties: Property[];
  leads: Lead[];
  stats: PageViews[] | null;
  edit: (p: Property) => void;
  showLeads: () => void;
}) {
  const [brand, setBrand] = useState<Brand | 'all'>('all'),
    [period, setPeriod] = useState(7);
  const days = Array.from({ length: period }, (_, i) =>
    dateKey(new Date(Date.now() - (period - i - 1) * 86400000)),
  );
  const visible = properties.filter((p) => brand === 'all' || p.brands.includes(brand));
  const rows = (stats || []).filter((s) => days.includes(s.day) && (brand === 'all' || s.brand === brand));
  const contacts = leads.filter(
    (l) => days.includes(dateKey(new Date(l.created_at))) && (brand === 'all' || l.brand === brand),
  );
  const visits = contacts.filter((l) => JSON.parse(l.payload).tipo_interesse === 'visita');
  const sum = (items: PageViews[]) => items.reduce((acc, r) => acc + r.views, 0);
  const daily = days.map((day) => ({
    day,
    counts: brands.map((b) => sum(rows.filter((r) => r.day === day && r.brand === b))),
  }));
  const max = Math.max(1, ...daily.map((d) => d.counts[0] + d.counts[1]));
  const ranking = visible
    .map((p) => ({
      p,
      count: sum(rows.filter((r) => r.page === 'imovel/' + p.id)),
      contacts: contacts.filter((l) => l.property_id === p.id).length,
    }))
    .sort((a, b) => b.count - a.count || b.contacts - a.contacts);
  const [focus, setFocus] = useState('');
  const picked = daily.find((d) => d.day === focus) || daily.at(-1)!;
  const format = (date: string) => date.slice(8) + '/' + date.slice(5, 7);
  return (
    <>
      <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">
        <div className="btn-group filter-sites">
          {(['all', ...brands] as const).map((b) => (
            <button
              className={'btn ' + (brand === b ? 'btn-primary' : '')}
              key={b}
              aria-pressed={brand === b}
              onClick={() => setBrand(b)}
            >
              {b === 'all' ? 'Ambos' : brandNames[b]}
            </button>
          ))}
        </div>
        <select
          className="form-select w-auto"
          aria-label="Período"
          value={period}
          onChange={(e) => setPeriod(+e.target.value)}
        >
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              Últimos {n} dias
            </option>
          ))}
        </select>
      </div>
      <div className="row row-cards">
        <Metric title="Visualizações" value={stats ? sum(rows) : null} icon={Eye} color="blue" />
        <Metric
          title="Publicados"
          value={visible.filter((p) => p.status === 'published').length}
          icon={Building2}
          color="purple"
        />
        <Metric title="Contatos" value={contacts.length} icon={Users} color="teal" />
        <Metric title="Pedidos de visita" value={visits.length} icon={CalendarDays} color="orange" />
        <div className="col-xl-8">
          <div className="card h-100">
            <div className="card-header">
              <h2 className="card-title">Visualizações por dia</h2>
            </div>
            <div className="card-body">
              <div className="chart-legend">
                <b>{format(picked.day)}</b>
                {brands.map(
                  (b, i) =>
                    (brand === 'all' || brand === b) && (
                      <span key={b}>
                        <i className={b} />
                        {brandNames[b]} <b>{stats ? picked.counts[i] : '—'}</b>
                      </span>
                    ),
                )}
              </div>
              {stats && rows.length ? (
                <>
                  <div className="activity-chart">
                    {daily.map(({ day, counts }) => (
                      <button
                        key={day}
                        aria-label={format(day) + ', ' + (counts[0] + counts[1]) + ' visualizações'}
                        onFocus={() => setFocus(day)}
                        onMouseEnter={() => setFocus(day)}
                        onClick={() => setFocus(day)}
                      >
                        {brands.map((b, i) => (
                          <i className={b} key={b} style={{ height: (100 * counts[i]) / max + '%' }} />
                        ))}
                      </button>
                    ))}
                  </div>
                  <div className="d-flex justify-content-between text-secondary mt-2">
                    {[0, Math.floor((period - 1) / 2), period - 1].map((n) => (
                      <small key={n}>{format(days[n])}</small>
                    ))}
                  </div>
                </>
              ) : (
                <div className="chart-empty">
                  {stats
                    ? 'Ainda não há visualizações no período.'
                    : 'Não foi possível carregar as visualizações.'}
                </div>
              )}
              <div className="text-secondary mt-3 small">
                Cada página aberta conta uma visualização. Horário de Brasília.
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="card h-100">
            <div className="card-header">
              <h2 className="card-title">Atendimento</h2>
            </div>
            <div className="card-body">
              {(
                [
                  ['Enviados ao Deskcomm', contacts.filter((l) => l.status === 'sent').length, 'bg-teal'],
                  [
                    'Aguardando envio',
                    contacts.filter((l) => !['error', 'sent'].includes(l.status)).length,
                    'bg-azure',
                  ],
                  ['Falhas de envio', contacts.filter((l) => l.status === 'error').length, 'bg-orange'],
                ] as const
              ).map(([label, n, color]) => (
                <div className="mb-4" key={label}>
                  <div className="d-flex justify-content-between mb-2">
                    <span>{label}</span>
                    <strong>{n}</strong>
                  </div>
                  <div className="progress progress-sm">
                    <div
                      className={'progress-bar ' + color}
                      style={{ width: (100 * n) / Math.max(1, contacts.length) + '%' }}
                    />
                  </div>
                </div>
              ))}
              <button className="btn w-100" onClick={showLeads}>
                Ver contatos e visitas
              </button>
              <small className="text-secondary d-block mt-2">
                Dados dos últimos 200 contatos. Pedidos de visita aguardam confirmação da equipe.
              </small>
            </div>
          </div>
        </div>
        <div className="col-12">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Desempenho dos imóveis</h2>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Imóvel</th>
                    <th>Visualizações</th>
                    <th>Contatos</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map(({ p, count, contacts }) => (
                    <tr key={p.id}>
                      <td>
                        <button className="media-link" onClick={() => edit(p)}>
                          <img src={p.images[0]} alt="" />
                          <span>
                            {p.title}
                            <small>{p.city || 'Cidade a confirmar'}</small>
                          </span>
                        </button>
                      </td>
                      <td>{stats ? count : '—'}</td>
                      <td>{contacts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!ranking.length && <div className="card-body">Nenhum imóvel cadastrado para este site.</div>}
          </div>
        </div>
      </div>
    </>
  );
}
