import { useEffect, useState } from 'react';
import { api } from '../api';
import { rentalCity } from '../rentals';
import type { Brand, Property } from '../types';

type Contact = { id: string; phone?: string; email?: string };
type Rule = { members: Contact[] } | { sector: string };
export type Rules = Partial<Record<Brand, Rule>>;
type Directory = {
  rules: Rules;
  members: (Contact & { name: string })[];
  sectors: { id: string; name: string; size: number }[];
};

export function ListingRouting({ id, property, rules, onChange }: {
  id: string; property: Property; rules?: Rules; onChange: (rules: Rules) => void;
}) {
  const [directory, setDirectory] = useState<Directory>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<Directory>('/api/admin/routing?id=' + encodeURIComponent(id), { signal: controller.signal })
      .then(setDirectory).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id]);
  if (!directory) return <small role="status">{failed
    ? 'Equipe indisponível. As regras das marcas mantidas serão preservadas.'
    : 'Consultando equipe do Deskcomm…'}</small>;

  const selected = rules ?? directory.rules;
  return <fieldset>
    <legend>Atendimento no Deskcomm</legend>
    <small>A atribuição por pessoa, setor ou cidade gera um aviso individual na Central do Deskcomm. Com várias pessoas, o sistema distribui os contatos entre os integrantes ativos. Telefone e e-mail complementares ficam no painel.</small>
    {!rentalCity(property) && <strong role="status">Preencha cidade e UF para ativar a atribuição por imóvel.</strong>}
    {property.brands.map(brand => {
      const rule = selected[brand];
      const people = rule && 'members' in rule ? rule.members : [];
      const sector = rule && 'sector' in rule ? rule.sector : '';
      const sectors = directory.sectors.filter(s =>
        brand === 'construalv' || !s.name.trim().toLowerCase().startsWith('locação · '));
      const change = (next?: Rule) => onChange({ ...selected, [brand]: next });
      const update = (items: Contact[]) => change({ members: items });
      const missing = people.filter(p => !directory.members.some(m => m.id === p.id));
      return <div className="editor-price" key={brand}>
        <label>
          {brand === 'acha' ? 'Venda · Acha Seu Imóvel' : 'Locação · Construalv'}
          <select value={sector || (rule ? 'people' : '')}
            onChange={e => change(!e.target.value ? undefined : e.target.value === 'people'
              ? { members: [] } : { sector: e.target.value })}>
            <option value="">{brand === 'acha' ? 'Padrão do CRM' : 'Por cidade ou triagem'}</option>
            <option value="people">Escolher pessoas</option>
            {sector && !sectors.some(s => s.id === sector) && <option value={sector}>Setor indisponível</option>}
            {sectors.map(s => <option key={s.id} value={s.id} disabled={!s.size}>
              {s.name} · {s.size ? s.size + ' em atendimento' : 'sem atendentes'}
            </option>)}
          </select>
        </label>
        {sector && !sectors.some(s => s.id === sector && s.size) &&
          <strong role="status">Setor indisponível ou sem atendentes. Revise o atendimento antes de salvar.</strong>}
        {rule && !sector && <>
          {!people.length && <small>Selecione pelo menos uma pessoa ou volte à opção padrão.</small>}
          {missing.length > 0 && <button type="button" className="btn" onClick={() => update(people.filter(p => !missing.includes(p)))}>
            Remover integrantes indisponíveis ({missing.length})
          </button>}
          {directory.members.map(m => {
            const person = people.find(p => p.id === m.id);
            function edit(key: 'phone' | 'email', value: string) {
              update(people.map(p => p.id === m.id ? { ...p, [key]: value || undefined } : p));
            }
            return <div key={m.id}>
              <label className="checkbox-label">
                <input type="checkbox" checked={!!person} onChange={e => update(e.target.checked
                  ? [...people, { id: m.id }] : people.filter(p => p.id !== m.id))} />
                {m.name}
              </label>
              <small className="text-break">{[m.email, m.phone].filter(Boolean).join(' · ')}</small>
              {person && <div className="form-grid">
                {!m.phone && <label>Telefone opcional
                  <input type="tel" placeholder="+5511999999999" maxLength={16} value={person.phone ?? ''}
                    onChange={e => edit('phone', e.target.value.replace(/[\s()-]/g, ''))} />
                </label>}
                {!m.email && <label>E-mail opcional
                  <input type="email" maxLength={180} value={person.email ?? ''}
                    onChange={e => edit('email', e.target.value)} />
                </label>}
              </div>}
            </div>;
          })}
        </>}
      </div>;
    })}
  </fieldset>;
}
