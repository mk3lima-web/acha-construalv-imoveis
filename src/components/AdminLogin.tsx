import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { api } from '../api';

export function AdminLogin({
  onSuccess,
  connectionError,
}: {
  onSuccess: () => void;
  connectionError: string;
}) {
  const [invite] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('convite') || '');
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [name, setName] = useState('');
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [help, setHelp] = useState(false);
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`/api/auth/${invite ? 'sign-up' : 'sign-in'}/email`, {
        method: 'POST',
        headers: invite ? { 'x-owner-invite': invite } : {},
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(invite ? { name: name.trim() } : {}),
          rememberMe: false,
        }),
      });
      setPassword('');
      window.history.replaceState(null, '', '/admin');
      onSuccess();
    } catch (err) {
      const message = (err as Error).message;
      setError(
        /invalid|credentials|password|email.*found/i.test(message)
          ? 'Confira seu e-mail e sua senha e tente novamente.'
          : /rate|too many/i.test(message)
            ? 'Muitas tentativas. Aguarde um minuto antes de tentar novamente.'
            : message,
      );
    } finally {
      setBusy(false);
    }
  }
  // Tabler sign-in-cover, adapted for both real estate sites.
  return (
    <main className="row g-0 panel-login">
      <section className="col-12 col-lg-5 d-flex flex-column bg-white login-column">
        <div className="brand-pair">
          <a href="/">
            <img src="/marcas/acha/logo-azul.svg" alt="Acha Seu Imóvel" />
          </a>
          <a href="/construalv">
            <img src="/marcas/construalv/logo-azul.svg" alt="Construalv Imóveis" />
          </a>
        </div>
        <div className="container container-tight my-auto px-0 py-5">
          <p className="eyebrow">
            <ShieldCheck size={16} /> Área do proprietário
          </p>
          <h1>{invite ? 'Ative sua conta' : 'Entrar no painel'}</h1>
          <p className="text-secondary mb-4">
            {invite
              ? 'Defina a senha para gerenciar os dois sites.'
              : 'Acompanhe os anúncios, as visitas e os contatos das duas marcas.'}
          </p>
          <form onSubmit={submit} className="panel-credentials">
            {invite && (
              <label>
                Seu nome
                <input
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Como podemos chamar você?"
                />
              </label>
            )}
            <label>
              E-mail
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </label>
            <label>
              Senha
              <div className="panel-password">
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete={invite ? 'new-password' : 'current-password'}
                  required
                  minLength={invite ? 12 : undefined}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby={invite ? 'password-help' : undefined}
                  placeholder={invite ? 'Crie uma senha segura' : 'Digite sua senha'}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={show}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {invite && (
              <small id="password-help">
                Use pelo menos 12 caracteres. Este convite ativa somente a conta autorizada.
              </small>
            )}
            {(error || connectionError) && (
              <p className="panel-login-error" role="alert">
                {error || connectionError}
              </p>
            )}
            <button className="btn btn-primary panel-login-submit" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={18} /> : <KeyRound size={18} />}
              {busy ? 'Conferindo acesso…' : invite ? 'Criar meu acesso' : 'Entrar no painel'}
              <ArrowUpRight size={18} />
            </button>
          </form>
          <button
            type="button"
            className="panel-access-help"
            onClick={() => setHelp(!help)}
            aria-expanded={help}
          >
            Precisa de ajuda para entrar?
          </button>
          {help && (
            <p className="panel-help-text">
              No primeiro acesso, use o convite de ativação fornecido pelo responsável pelos sites. Se perdeu
              sua senha, solicite a recuperação do acesso ao responsável pela administração.
            </p>
          )}
        </div>
        <a href="/" className="panel-back">
          <ArrowLeft size={16} /> Voltar ao site
        </a>
      </section>
      <aside className="col-lg-7 d-none d-lg-flex login-photo">
        <img src="/assets/teresopolis-living-fireplace.webp" alt="Sala de estar da casa em Teresópolis" />
        <div>
          <span>Porto Alegre, RS</span>
          <h2>Casa Teresópolis</h2>
        </div>
      </aside>
    </main>
  );
}
