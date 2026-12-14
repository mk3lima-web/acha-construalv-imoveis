import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handleApi, type Env } from './app';
import { sqliteAdapter } from './sqlite';

function fixture() {
 const sqlite = new DatabaseSync(':memory:');
 for (const name of readdirSync('drizzle').filter(s => s.endsWith('.sql')).sort()) sqlite.exec(readFileSync(`drizzle/${name}`, 'utf8'));
 const env: Env = { DB: sqliteAdapter(sqlite), PANEL_AUTH_SECRET: 'test-secret-long-enough-for-auth-1234567890', PANEL_ORIGIN: 'https://panel.test', PANEL_OWNER_EMAIL: 'owner@example.com', PANEL_INVITE_TOKEN: 'a-test-invitation-credential-123456789' };
 const call = (path: string, method = 'GET', value?: unknown, cookie = '', invite = '') => handleApi(new Request(`https://panel.test${path}`, { method, headers: { origin: 'https://panel.test', 'content-type': 'application/json', cookie, 'x-owner-invite': invite, 'x-panel-client-ip': '198.51.100.11' }, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), env, { waitUntil: p => { p.catch(() => {}); } });
 return { sqlite, env, call };
}
const credentials = { name: 'Proprietário de teste', email: 'owner@example.com', password: 'Test-only strong password 71823!' };
const cookieOf = (response: Response) => response.headers.getSetCookie().map(s => s.split(';')[0]).join('; ');
test('Public panel access uses invite-only Better Auth, persisted owner credentials, sessions and real catalog authorization', async () => {
 const f = fixture();
 assert.equal((await f.call('/api/admin/properties')).status, 401);
 assert.equal((await f.call('/api/auth/sign-up/email', 'POST', credentials)).status, 403);
 assert.equal((await f.call('/api/auth/sign-up/email', 'POST', { ...credentials, email: 'other@example.com' }, '', f.env.PANEL_INVITE_TOKEN)).status, 403);
 const signup = await f.call('/api/auth/sign-up/email', 'POST', credentials, '', f.env.PANEL_INVITE_TOKEN);
 assert.equal(signup.status, 200, await signup.clone().text());
 const cookie = cookieOf(signup); assert.match(cookie, /portfolio\.session_token=/);
 assert.match(signup.headers.get('set-cookie')!, /HttpOnly/i); assert.match(signup.headers.get('set-cookie')!, /Secure/i); assert.match(signup.headers.get('set-cookie')!, /SameSite=Lax/i);
 const stored = f.sqlite.prepare('SELECT password FROM auth_account').get(); assert.ok(stored?.password); assert.notEqual(stored?.password, credentials.password);
 f.sqlite.exec('DELETE FROM auth_rate_limit');
 assert.equal((await f.call('/api/auth/sign-up/email', 'POST', credentials, '', f.env.PANEL_INVITE_TOKEN)).status, 403);
 assert.equal((await f.call('/api/admin/session', 'GET', undefined, cookie)).status, 200);
 assert.equal((await (await f.call('/api/admin/session', 'GET', undefined, cookie)).json()).authorized, true);
 const catalog = await f.call('/api/admin/properties', 'GET', undefined, cookie); assert.equal(catalog.status, 200);
 const property = (await catalog.json())[0];
 assert.equal((await f.call(`/api/admin/properties/${property.id}`, 'PUT', { ...property, priceCents: 99000000, priceVisibility: 'show' }, cookie)).status, 200);
 assert.equal((await (await f.call('/api/catalog?brand=acha')).json()).properties.find((p: any) => p.id === property.id).priceCents, 99000000);
 assert.equal((await (await f.call('/api/catalog?brand=construalv')).json()).properties.find((p: any) => p.id === property.id).priceCents, null);
 assert.equal((await f.call('/api/auth/sign-out', 'POST', {}, cookie)).status, 200);
 assert.equal((await f.call('/api/admin/properties', 'GET', undefined, cookie)).status, 401);
 const login = await f.call('/api/auth/sign-in/email', 'POST', { email: credentials.email, password: credentials.password }); assert.equal(login.status, 200, await login.clone().text());
 const newCookie = cookieOf(login);
 assert.equal((await f.call('/api/auth/change-password', 'POST', { currentPassword: credentials.password, newPassword: 'Replacement strong password 812378!', revokeOtherSessions: true }, newCookie)).status, 200);
 assert.equal((await f.call('/api/auth/sign-in/email', 'POST', { email: credentials.email, password: credentials.password })).status, 401);
 f.sqlite.close();
});
test('Public auth rejects unknown endpoints and missing configuration without opening the catalog', async () => {
 const f = fixture();
 assert.equal((await f.call('/api/auth/delete-user', 'POST', {})).status, 404);
 assert.equal((await f.call('/api/auth/ok')).status, 200);
 assert.equal((await f.call('/api/admin/claim', 'POST', {})).status, 403);
 assert.equal((await f.call('/api/admin/properties', 'GET', undefined, '__Secure-portfolio.session_token=forged')).status, 401);
 const crossOrigin = new Request('https://panel.test/api/auth/sign-in/email', { method: 'POST', headers: { origin: 'https://evil.test', 'content-type': 'application/json' }, body: JSON.stringify(credentials) });
 assert.equal((await handleApi(crossOrigin, f.env, { waitUntil() {} })).status, 403);
 f.sqlite.close();
});

test('Login attempt limits persist in D1 across fresh authentication instances', async () => {
 const f = fixture();
 for (let i = 0; i < 5; i++) assert.equal((await f.call('/api/auth/sign-in/email', 'POST', { email: 'owner@example.com', password: 'a wrong test-only password' })).status, 401);
 assert.equal((await f.call('/api/auth/sign-in/email', 'POST', { email: 'owner@example.com', password: 'a wrong test-only password' })).status, 429);
 f.sqlite.close();
});
