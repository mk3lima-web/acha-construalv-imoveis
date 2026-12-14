import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { GooglePanel, type GoogleSettings } from './GooglePanel';

export function AdminLogin({
  onSuccess,
  connectionError,
}: {
  onSuccess: () => void;
  connectionError: string;
}) {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('recuperar') || '');
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [help, setHelp] = useState(false);
  const [options, setOptions] = useState<{ mail: boolean; google: GoogleSettings | null }>(),
    [sent, setSent] = useState(false);
  const reset = !!token;
  const googleRecovery = help && !options?.mail && !!options?.google;
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    if (reset) return;
    const controller = new AbortController();
    // Delay until after StrictMode's setup/cleanup cycle so nonce cookies do not race.
    const timer = window.setTimeout(() => {
      api<{ mail: boolean; google: GoogleSettings | null }>('/api/auth/options', {
        signal: controller.signal,
      })
        .then((result) => {
          if (!controller.signal.aborted) setOptions(result);
        })
        .catch(() => {});
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [reset]);
  async function send(route: string, values: object) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/' + route, { method: 'POST', body: JSON.stringify(values) });
      if (route === 'request-password-reset') {
        setSent(true);
        return;
      }
      setPassword('');
      setRepeat('');
      window.history.replaceState(null, '', '/admin');
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reset && password !== repeat) {
      setError('As senhas devem ser iguais.');
      return;
    }
    if (reset) return send('reset-password', { email, token, newPassword: password });
    if (help) return send('request-password-reset', { email });
    return send('sign-in/email', { email, password });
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
          <h1>{reset ? 'Defina sua senha' : help ? 'Recuperar acesso' : 'Entrar no painel'}</h1>
          <p className="text-secondary mb-4">
            {reset
              ? 'Use o e-mail do proprietário e uma senha exclusiva para o painel dos dois sites. A senha do Deskcomm permanece igual.'
              : help
                ? options?.mail
                  ? 'Informe o e-mail do proprietário para receber um link válido por 15 minutos.'
                  : googleRecovery
                    ? 'Escolha uma nova senha e confirme sua identidade com a conta Google do proprietário. As outras sessões serão encerradas.'
                    : 'Use o link de ativação recebido do administrador. Se ele expirou, solicite um novo link ao responsável pelos sites.'
                : 'Acompanhe os anúncios, as visitas e os contatos das duas marcas.'}
          </p>
          {sent ? (
            <p role="status">
              Se o e-mail estiver cadastrado, você receberá um link. Confira também a pasta de spam.
            </p>
          ) : (
            (!help || options?.mail) && (
              <form onSubmit={submit} className="panel-credentials">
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
                {!help && (
                  <label>
                    {reset ? 'Nova senha' : 'Senha'}
                    <div className="panel-password">
                      <input
                        type={show ? 'text' : 'password'}
                        autoComplete={reset ? 'new-password' : 'current-password'}
                        required
                        minLength={reset ? 12 : undefined}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={reset ? 'Pelo menos 12 caracteres' : 'Digite sua senha'}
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
                )}
                {reset && (
                  <label>
                    Repita a nova senha
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={repeat}
                      minLength={12}
                      maxLength={128}
                      onChange={(e) => setRepeat(e.target.value)}
                    />
                  </label>
                )}
                <button className="btn btn-primary panel-login-submit" disabled={busy}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <KeyRound size={18} />}
                  {busy
                    ? 'Aguarde…'
                    : reset
                      ? 'Salvar senha e entrar'
                      : help
                        ? 'Enviar link'
                        : 'Entrar no painel'}
                  <ArrowUpRight size={18} />
                </button>
              </form>
            )
          )}
          {(error || connectionError) && (
            <p className="panel-login-error mt-3" role="alert">
              {error || connectionError}
            </p>
          )}
          {googleRecovery && (
            <div className="panel-credentials">
              <label>
                Nova senha
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={password}
                  placeholder="Pelo menos 12 caracteres"
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                Repita a nova senha
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                />
              </label>
              {repeat && repeat !== password && <small>As senhas devem ser iguais.</small>}
              {password.length >= 12 && repeat === password && options?.google && (
                <GooglePanel
                  key="recover"
                  settings={options.google}
                  verify={(credential) => send('google', { credential, newPassword: password })}
                />
              )}
            </div>
          )}
          {!reset && !help && options?.google && (
            <GooglePanel settings={options.google} verify={(credential) => send('google', { credential })} />
          )}
          {reset ? (
            <a href="/admin" className="panel-access-help d-inline-block">
              Voltar ao login
            </a>
          ) : (
            <button
              type="button"
              className="panel-access-help"
              onClick={() => {
                setPassword('');
                setError('');
                setSent(false);
                setRepeat('');
                setShow(false);
                setHelp(!help);
              }}
              aria-expanded={help}
            >
              {help ? 'Voltar ao login' : 'Esqueci minha senha'}
            </button>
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
