import { betterAuth } from 'better-auth';
import { createAuthMiddleware, APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../db/auth-schema';
import type { DB } from './app';

export type PanelAuthEnv = { PANEL_AUTH_SECRET?: string; PANEL_ORIGIN?: string; PANEL_OWNER_EMAIL?: string; PANEL_INVITE_TOKEN?: string };
export function panelAuth(db: DB, env: PanelAuthEnv) {
  if (!env.PANEL_AUTH_SECRET || !env.PANEL_ORIGIN || !env.PANEL_OWNER_EMAIL) return null;
  const owner = env.PANEL_OWNER_EMAIL.trim().toLowerCase();
  return betterAuth({
    appName: 'Seu portfólio', baseURL: env.PANEL_ORIGIN, basePath: '/api/auth', secret: env.PANEL_AUTH_SECRET,
    database: drizzleAdapter(drizzle(db as any, { schema }), { provider: 'sqlite', schema, transaction: false }),
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    session: { expiresIn: 60 * 60 * 8, updateAge: 60 * 60 },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 60, max: 3 } } },
    advanced: { cookiePrefix: 'portfolio', useSecureCookies: env.PANEL_ORIGIN.startsWith('https:'), ipAddress: { ipAddressHeaders: ['x-panel-client-ip'] } },
    trustedOrigins: [env.PANEL_ORIGIN],
    hooks: { before: createAuthMiddleware(async ctx => {
      if (ctx.path !== '/sign-up/email') return;
      const supplied = ctx.headers?.get('x-owner-invite') || '';
      if (!env.PANEL_INVITE_TOKEN || supplied.length !== env.PANEL_INVITE_TOKEN.length || supplied !== env.PANEL_INVITE_TOKEN || String(ctx.body?.email || '').trim().toLowerCase() !== owner) {
        throw new APIError('FORBIDDEN', { message: 'Este convite não é válido para o e-mail informado.' });
      }
      const existing = await db.prepare('SELECT id FROM auth_user LIMIT 1').first();
      if (existing) throw new APIError('FORBIDDEN', { message: 'A conta do proprietário já foi ativada. Entre com seu e-mail e senha.' });
    }) },
    databaseHooks: { user: { create: { before: async user => {
      if (user.email.trim().toLowerCase() !== owner) throw new APIError('FORBIDDEN', { message: 'Acesso reservado ao proprietário.' });
      return { data: { ...user, email: owner } };
    } } } },
  });
}
