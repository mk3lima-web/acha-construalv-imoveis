import { scrypt, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { origin } from '../src/seo.js';
import { InputError } from './validation.js';
import {
  cookie,
  cookieValue,
  digest,
  randomCode,
  sessionKey,
  sessionName,
  type SiteCall,
} from './site-db.js';

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (e, v) =>
      e ? reject(e) : resolve(v),
    );
  });
async function hashPassword(password: unknown) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128)
    throw new InputError('Use de 12 a 128 caracteres.');
  const salt = randomCode();
  return salt + ':' + (await derive(password, salt)).toString('hex');
}
async function verify(password: unknown, hash?: string) {
  if (typeof password !== 'string' || password.length > 128) return false;
  const [salt, expected] = (hash || '').split(':');
  const actual = await derive(password, salt || randomCode());
  return !!expected && expected.length === 128 && timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const nonceName = '__Host-imoveis-google';
const recoveryName = '__Host-imoveis-recovery';
export function json(value: unknown, status = 200, headers: HeadersInit = {}) {
  const h = new Headers(headers);
  h.set('cache-control', 'private, no-store');
  h.set('x-content-type-options', 'nosniff');
  return Response.json(value, { status, headers: h });
}
const smtpReady = () =>
  !!(process.env.SITE_SMTP_HOST && process.env.SITE_SMTP_USER && process.env.SITE_SMTP_PASSWORD);
export async function enforceLimit(req: Request, call: SiteCall, type: string, max: number) {
  const addr = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const count = await call('limit', { bucket: digest(type + ':' + addr) });
  if (count > max) throw new InputError('Muitas tentativas. Aguarde dez minutos.', 429);
}
async function sendRecovery(email: string, token: string) {
  const { createTransport } = await import('nodemailer');
  const port = Number(process.env.SITE_SMTP_PORT || 465);
  const mail = createTransport({
    host: process.env.SITE_SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SITE_SMTP_USER, pass: process.env.SITE_SMTP_PASSWORD },
    connectionTimeout: 5000,
    socketTimeout: 8000,
  });
  await mail.sendMail({
    from: process.env.SITE_SMTP_USER,
    to: email,
    subject: 'Recuperar acesso ao painel de imóveis',
    text:
      'Escolha uma nova senha para o painel Acha Seu Imóvel e Construalv em até 15 minutos.\n\n' +
      origin +
      '/admin/recuperar#recuperar=' +
      token +
      '\n\nSe você não pediu a troca, ignore esta mensagem.',
  });
}
export async function access(req: Request, route: string, data: any, call: SiteCall) {
  const session = sessionKey(req);
  if (route === 'auth/sign-out') {
    if (session) await call('logout', { session });
    return json({ ok: true }, 200, { 'set-cookie': cookie(sessionName, '', 0) });
  }
  const clientId = process.env.SITE_GOOGLE_CLIENT_ID;
  if (route === 'auth/options') {
    const nonce = randomCode();
    return json(
      { mail: smtpReady(), google: clientId ? { clientId, nonce: digest(nonce) } : null },
      200,
      clientId ? { 'set-cookie': cookie(nonceName, nonce, 600) } : {},
    );
  }
  const email = typeof data.email === 'string' ? data.email.toLowerCase().trim().slice(0, 254) : '';
  if (route === 'auth/request-password-reset') {
    if (!smtpReady()) throw new InputError('O envio de links por e-mail ainda não está disponível.', 503);
    await enforceLimit(req, call, 'mail', 3);
    const code = randomCode();
    if (await call('request', { email, digest: digest(code) })) await sendRecovery(email, code);
    return json({ ok: true });
  }
  await enforceLimit(req, call, 'auth', 8);
  const raw = randomCode(),
    newSession = digest(raw);
  const denied = () => new InputError('Confira seu e-mail e sua senha e tente novamente.', 401);
  if (route === 'auth/sign-in/email' || route === 'auth/change-password') {
    const change = route === 'auth/change-password';
    if (change && (!session || !(await call('session', { session })).authorized)) throw denied();
    const entry = await call('credentials', change ? { session } : { email });
    if (!(await verify(change ? data.currentPassword : data.password, entry.hash))) throw denied();
    const details = change ? { hash: await hashPassword(data.newPassword), session } : { email };
    if (!(await call(change ? 'change' : 'login', { ...details, newSession, revision: entry.revision })))
      throw denied();
  } else if (route === 'auth/reset-password') {
    const token = data.googleRecovery === true ? cookieValue(req, recoveryName) : data.token;
    if (
      typeof token !== 'string' ||
      !/^([a-f0-9]{64})$/.test(token) ||
      !(await call('activate', {
        email,
        digest: digest(token),
        hash: await hashPassword(data.newPassword),
        newSession,
      }))
    )
      throw new InputError(
        data.googleRecovery === true
          ? 'A confirmação não é mais válida. Reinicie a recuperação e confirme sua conta Google novamente.'
          : 'Confira o e-mail. O link pode ter expirado ou já ter sido usado.',
        400,
      );
  } else if (route === 'auth/google' || route === 'auth/google-recovery') {
    const nonce = cookieValue(req, nonceName);
    const invalid = () =>
      new InputError(
        'Use uma conta Google autorizada no painel. Se a confirmação expirou, recarregue a página.',
        401,
      );
    if (!clientId || !nonce || typeof data.credential !== 'string') throw invalid();
    const { payload } = await jwtVerify(data.credential, jwks, {
      algorithms: ['RS256'],
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
      requiredClaims: ['exp', 'iat', 'sub', 'email', 'nonce'],
      maxTokenAge: '5m',
    }).catch(() => {
      throw invalid();
    });
    if (
      payload.nonce !== digest(nonce) ||
      typeof payload.email !== 'string' ||
      payload.email_verified !== true
    )
      throw invalid();
    const verifiedEmail = payload.email.toLowerCase();
    if (route === 'auth/google-recovery') {
      // Reuse the single-use, account-bound reset flow. No login until the password is saved.
      const code = randomCode();
      if (!(await call('request', { email: verifiedEmail, digest: digest(code) }))) throw invalid();
      const headers = new Headers({ 'set-cookie': cookie(recoveryName, code, 900) });
      headers.append('set-cookie', cookie(nonceName, '', 0));
      return json({ email: verifiedEmail }, 200, headers);
    }
    if (data.newPassword !== undefined)
      throw new InputError('Recarregue a página para usar a nova recuperação de senha.', 409);
    if (!(await call('google', { email: verifiedEmail, newSession }))) throw invalid();
  } else throw new InputError('Rota não encontrada.', 404);
  const headers = new Headers({ 'set-cookie': cookie(sessionName, raw, 8 * 3600) });
  if (route === 'auth/google') headers.append('set-cookie', cookie(nonceName, '', 0));
  if (route === 'auth/reset-password') headers.append('set-cookie', cookie(recoveryName, '', 0));
  return json({ ok: true }, 200, headers);
}
