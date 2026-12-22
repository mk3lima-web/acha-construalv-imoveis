import { useState } from 'react';
import { ArrowUpRight, Check, LoaderCircle } from 'lucide-react';
import { api } from '../api';
import type { Brand, Property } from '../types';
import { Modal } from './Modal';
export function Contact({ brand, cities = [], property, onClose }: { brand: Brand; cities?: string[]; property: Property | null; onClose: () => void }) {
  const renting = brand === 'construalv';
  const [success, setSuccess] = useState(false);
  return <Modal open onClose={onClose} title={success ? 'Interesse registrado.' : renting ? (property ? 'Consultar este aluguel' : 'Onde você quer alugar?') : property ? 'Vamos conhecer esse imóvel?' : 'Como podemos ajudar?'} description={success ? 'Sua solicitação está salva para a equipe dar continuidade ao atendimento.' : property ? property.title : renting ? 'Escolha a cidade para encaminharmos sua consulta de locação.' : 'Escolha compra, venda ou visita e deixe um contato para a equipe responder.'} className="contact-modal"><ContactForm brand={brand} cities={cities} property={property} onClose={onClose} onSuccess={() => setSuccess(true)} /></Modal>;
}
export function ContactForm({ brand, cities = [], property, onClose, onSuccess }: { brand: Brand; cities?: string[]; property: Property | null; onClose: () => void; onSuccess?: () => void }) {
  const renting = brand === 'construalv';
  const [interest, setInterest] = useState('informacoes');
  const [id] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('');
    const form = new FormData(e.currentTarget), values = Object.fromEntries(form);
    try {
      const params = new URLSearchParams(location.search), utm: Record<string, string> = {};
      params.forEach((v, k) => { if (k.startsWith('utm_')) utm[k] = v; });
      await api('/api/leads', { method: 'POST', body: JSON.stringify({ ...values, externalId: id, brand, propertyId: property?.id, privacyConsent: form.get('privacyConsent') === 'on', utm }) });
      setSuccess(true); onSuccess?.();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return <>{success ? <div className="success-message" role="status"><h3>Interesse registrado.</h3><span className="success-icon"><Check /></span><p>{interest === 'visita' ? 'Recebemos seu pedido de visita. A equipe vai combinar o horário com você.' : 'Obrigado pelo contato. A equipe vai responder à sua solicitação.'}</p><button className="button primary" onClick={onClose}>Continuar explorando <ArrowUpRight size={18} /></button></div> : <form onSubmit={submit} className="contact-form">
      {property && <div className="contact-property"><img src={property.images[0]} alt="" /><div><strong>{property.title}</strong><span>{[property.neighborhood, property.city].filter(Boolean).join(', ')}</span></div></div>}
      {renting && !property && <label>Cidade de interesse<select name="city" required defaultValue="">
        <option disabled value="">Escolha a cidade</option>
        {cities.map(city => <option key={city} value={city}>{city}</option>)}
        <option value="other">Outra cidade ou ainda não decidi</option>
      </select></label>}
      <label>Seu nome<input name="name" required maxLength={120} autoComplete="name" placeholder="Como podemos chamar você?" /></label>
      <div className="form-grid"><label>WhatsApp<input name="phone" required type="tel" defaultValue="+55 " autoComplete="tel" placeholder="+55 51 99999-9999" /></label><label><span>E-mail <span className="muted">(opcional)</span></span><input name="email" type="email" autoComplete="email" maxLength={180} placeholder="voce@exemplo.com" /></label></div>
      <label>O que você deseja?
        <select name="interest" value={interest} onChange={e => setInterest(e.target.value)}>
          <option value="informacoes">{renting ? 'Consultar aluguel e encargos' : 'Consultar condições de compra'}</option>
          {!renting && !property && <option value="venda">Quero vender meu imóvel</option>}
          <option value="visita">Solicitar uma visita</option>
        </select>
      </label>
      <label>Sua mensagem<textarea name="message" rows={3} maxLength={renting ? 1900 : 2000} placeholder={interest === 'venda' ? 'Conte onde fica o imóvel e descreva suas características.' : renting ? 'Informe o bairro, o orçamento mensal e quando pretende se mudar.' : 'O que é importante para você no próximo imóvel?'} /></label>
      <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="checkbox-label"><input type="checkbox" name="privacyConsent" required /><span>Autorizo o uso destes dados para responder ao meu interesse. <a href={renting ? '/construalv/privacidade' : '/privacidade'} target="_blank" rel="noreferrer">Como usamos seus dados</a>.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button primary full-width" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <ArrowUpRight size={18} />}{busy ? 'Registrando…' : interest === 'visita' ? 'Solicitar visita' : interest === 'venda' ? 'Enviar pedido de venda' : renting ? 'Consultar locação' : 'Consultar compra'}</button>
    </form>}
  </>;
}
