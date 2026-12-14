import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, Home, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { api } from '../api';

export function AdminLogin({ onSuccess, connectionError }: { onSuccess: () => void; connectionError: string }) {
  const [invite] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('convite') || '');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [help, setHelp] = useState(false);
  useEffect(() => { if (window.location.hash) window.history.replaceState(null, '', window.location.pathname); }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api(`/api/auth/${invite ? 'sign-up' : 'sign-in'}/email`, { method: 'POST', headers: invite ? { 'x-owner-invite': invite } : {}, body: JSON.stringify({ email: email.trim(), password, ...(invite ? { name: name.trim() } : {}), rememberMe: false }) });
      setPassword(''); window.history.replaceState(null, '', '/admin'); onSuccess();
    } catch (err) {
      const message = (err as Error).message;
      setError(/invalid|credentials|password|email.*found/i.test(message) ? 'Confira seu e-mail e sua senha e tente novamente.' : /rate|too many/i.test(message) ? 'Muitas tentativas. Aguarde um minuto antes de tentar novamente.' : message);
    } finally { setBusy(false); }
  }
  return <main className="panel-login">
    <section className="panel-login-form">
      <a href="/" className="panel-wordmark"><span><Home size={23} /></span><div>Seu portfólio<small>Central do proprietário</small></div></a>
      <div className="panel-login-content">
        <span className="panel-access-label"><span />Acha Seu Imóvel + Construalv</span>
        <h1>{invite ? <>Seu próximo capítulo<br />começa <em>aqui.</em></> : <>Bom ter você<br />de <em>volta.</em></>}</h1>
        <p>{invite ? 'Ative seu acesso para cuidar dos imóveis, dos contatos e de cada detalhe dos seus sites.' : 'Entre para acompanhar os contatos e manter seus imóveis sempre atualizados.'}</p>
        <form onSubmit={submit} className="panel-credentials">
          {invite && <label>Seu nome<input autoComplete="name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Como podemos chamar você?" /></label>}
          <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com" /></label>
          <label>Senha<div className="panel-password"><input type={show ? 'text' : 'password'} autoComplete={invite ? 'new-password' : 'current-password'} required minLength={invite ? 12 : undefined} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} aria-describedby={invite ? 'password-help' : undefined} placeholder={invite ? 'Crie uma senha segura' : 'Digite sua senha'} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={show}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          {invite && <small id="password-help">Use pelo menos 12 caracteres. Este convite ativa somente a conta autorizada.</small>}
          {(error || connectionError) && <p className="panel-login-error" role="alert">{error || connectionError}</p>}
          <button className="panel-login-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <KeyRound size={18} />}{busy ? 'Conferindo acesso…' : invite ? 'Criar meu acesso' : 'Entrar no painel'}<ArrowUpRight size={18} /></button>
        </form>
        <button type="button" className="panel-access-help" onClick={() => setHelp(!help)} aria-expanded={help}>Precisa de ajuda para entrar?</button>
        {help && <p className="panel-help-text">No primeiro acesso, use o convite de ativação fornecido pelo responsável pelos sites. Se perdeu sua senha, solicite a recuperação do acesso ao responsável pela administração.</p>}
        <div className="panel-login-security"><ShieldCheck size={17} /><span>Acesso reservado ao proprietário. Seus dados ficam protegidos.</span></div>
      </div>
      <a href="/" className="panel-back"><ArrowLeft size={15} />Voltar ao site</a>
    </section>
    <aside className="panel-login-story" aria-label="Gestão das duas marcas">
      <img src="/assets/casa-araraquara-hero.webp" alt="Casa com jardim e arquitetura contemporânea no catálogo" />
      <div className="panel-story-top"><span>Dois sites.<br /><strong>Um só lugar para cuidar.</strong></span><span className="panel-story-mark">a<span>+</span>c</span></div>
      <div className="panel-story-bottom"><span className="panel-story-pill">Espaço para novas histórias</span><h2>Grandes encontros<br />começam com<br /><em>bons cuidados.</em></h2><div className="panel-story-brands"><span>Acha Seu Imóvel</span><span>Construalv</span></div></div>
    </aside>
  </main>;
}
