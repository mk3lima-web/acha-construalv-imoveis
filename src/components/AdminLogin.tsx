import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { GooglePanel, type GoogleSettings } from './GooglePanel';

export const isRecoveryPage = () => window.location.pathname.replace(/\/$/, '') === '/admin/recuperar';

export function AdminLogin({
  onSuccess,
  connectionError,
}: {
  onSuccess: (reset: boolean) => void;
  connectionError: string;
}) {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('recuperar') || '');
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [verified, setVerified] = useState(false);
  const [options, setOptions] = useState<{ mail: boolean; google: GoogleSettings | null }>(),
    [sent, setSent] = useState(false);
  const reset = !!token || verified;
  const help = isRecoveryPage() && !reset;
  const chooseMethod = help && !sent;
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
        .catch(() => {
          if (!controller.signal.aborted)
            setError('Falha ao carregar as opções de acesso. Recarregue a página.');
        });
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
      const result = await api<{ email?: string }>('/api/auth/' + route, {
        method: 'POST',
        body: JSON.stringify(values),
      });
      if (route === 'google-recovery') {
        if (!result.email) throw new Error('Não foi possível confirmar sua conta. Tente novamente.');
        setEmail(result.email);
        setVerified(true);
        return;
      }
      if (route === 'request-password-reset') {
        setSent(true);
        return;
      }
      setPassword('');
      setRepeat('');
      window.history.replaceState(null, '', '/admin');
      onSuccess(reset);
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
    if (reset)
      return send('reset-password', { email, token, googleRecovery: verified, newPassword: password });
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
          <h1>{reset ? 'Defina sua senha' : help ? 'Criar ou recuperar senha' : 'Entrar no painel'}</h1>
          <p className="text-secondary mb-4">
            {reset
              ? 'Escolha uma senha de 12 a 128 caracteres para o painel. A senha do Google e a do Deskcomm continuam iguais. Suas outras sessões do painel serão encerradas.'
              : !help
                ? 'Acompanhe os anúncios, as visitas e os contatos das duas marcas.'
                : sent
                  ? 'O link de recuperação vale por 15 minutos.'
                  : !options
                    ? error
                      ? ''
                      : 'Carregando opções de acesso…'
                    : options.google
                      ? 'Confirme sua conta Google autorizada. Depois, crie uma senha para o painel sem informar a senha atual.'
                      : options.mail
                        ? 'Informe seu e-mail para receber um link válido por 15 minutos.'
                        : 'Solicite um link de ativação ao administrador dos sites.'}
          </p>
          {chooseMethod && options?.google && (
            <>
              <GooglePanel
                settings={options.google}
                verify={(credential) => send('google-recovery', { credential })}
              />
              <p className="panel-help-text" role="status">
                {busy
                  ? 'Confirmando sua conta…'
                  : options.mail
                    ? 'Ou receba um link por e-mail.'
                    : 'A confirmação acontece aqui, sem envio de e-mail.'}
              </p>
            </>
          )}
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
                    readOnly={verified}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                  />
                </label>
                {verified && <small>Conta confirmada. Salve sua senha em até 15 minutos.</small>}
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
                {reset && !error && repeat && repeat !== password && (
                  <small role="alert">As senhas devem ser iguais.</small>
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
          {!reset && !help && options?.google && (
            <GooglePanel settings={options.google} verify={(credential) => send('google', { credential })} />
          )}
          <div className="d-flex flex-wrap gap-3">
            {(!help || error || sent) && (
              <a href="/admin/recuperar" className="panel-access-help">
                {reset || help ? 'Reiniciar recuperação' : 'Esqueci minha senha'}
              </a>
            )}
            {(reset || help) && (
              <a href="/admin" className="panel-access-help">
                Voltar ao login
              </a>
            )}
          </div>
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
